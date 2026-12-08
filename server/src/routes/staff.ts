import { Router } from 'express';
import pool from '../db.ts';
import { requireStaff } from '../auth.ts';
import { cancelOrder } from '../refunds.ts';
import { sendCancellation, sendReadyForPickup } from '../email.ts';
import { savePhoto, deletePhoto } from '../uploads.ts';
import { logError, readErrors } from '../error-log.ts';
import { readId } from '../ids.ts';

const router = Router();

// Every route in this file is staff only
router.use(requireStaff);

// Checks a date like 2026-12-08 is a real day
function isRealDate(date: string) {
  const parsed = new Date(date + 'T00:00:00Z');
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
}

// GET /api/staff/orders?date=2026-12-11: every paid order picked up that day
router.get('/orders', async (req, res) => {
  const date = String(req.query.date ?? '');
  if (!isRealDate(date)) {
    return res.status(400).json({ error: 'Pick a day.' });
  }

  // Unpaid (pending) orders are left out. They aren't real orders yet.
  const ordersResult = await pool.query(
    `SELECT o.id, o.customer_name, o.email, o.phone, o.status, o.total, o.special_requests,
            to_char(o.pickup_time, 'HH24:MI') AS pickup_time,
            COALESCE(
              (SELECT SUM(p.amount) FROM payments p WHERE p.order_id = o.id AND p.type = 'refund'),
              0
            ) AS refunded
     FROM orders o
     WHERE o.pickup_date = $1 AND o.status <> 'pending'
     ORDER BY o.pickup_time, o.id`,
    [date],
  );

  const orderIds = ordersResult.rows.map((row) => row.id);
  const itemsResult = await pool.query(
    `SELECT order_id, item_name, options, quantity, cake_message
     FROM order_items WHERE order_id = ANY($1) ORDER BY id`,
    [orderIds],
  );

  res.json(
    ordersResult.rows.map((row) => ({
      orderId: row.id,
      customerName: row.customer_name,
      email: row.email,
      phone: row.phone,
      status: row.status,
      total: Number(row.total),
      refunded: Number(row.refunded),
      specialRequests: row.special_requests,
      pickupTime: row.pickup_time,
      items: itemsResult.rows
        .filter((item) => item.order_id === row.id)
        .map((item) => ({
          name: item.item_name,
          options: item.options,
          quantity: item.quantity,
          cakeMessage: item.cake_message,
        })),
    })),
  );
});

// Which status an order can move to, from which statuses
const ALLOWED_MOVES: Record<string, string[]> = {
  ready: ['paid'],
  picked_up: ['paid', 'ready', 'not_picked_up'],
  not_picked_up: ['paid', 'ready'],
};

// PATCH /api/staff/orders/5/status  { status: 'ready' }
router.patch('/orders/:id/status', async (req, res) => {
  const orderId = readId(req.params.id);
  const newStatus = String(req.body?.status ?? '');

  const allowedFrom = ALLOWED_MOVES[newStatus];
  if (!allowedFrom) {
    return res.status(400).json({ error: 'Unknown status.' });
  }

  // Only changes the order if its current status allows the move
  const result = await pool.query(
    'UPDATE orders SET status = $1 WHERE id = $2 AND status = ANY($3) RETURNING id',
    [newStatus, orderId, allowedFrom],
  );
  if (result.rowCount === 0) {
    return res.status(400).json({ error: "This order can't be changed to that status." });
  }

  // Tell the customer their order is ready
  if (newStatus === 'ready') {
    sendReadyForPickup(orderId).catch((error) => {
      logError(error);
    });
  }

  res.json({ ok: true });
});

// POST /api/staff/orders/5/cancel  { refund: true }
// Staff can cancel any time, with or without a refund
router.post('/orders/:id/cancel', async (req, res) => {
  const orderId = readId(req.params.id);
  const refund = req.body?.refund === true;

  let refundAmount = 0;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Lock the order so two clicks can't refund twice
    const found = await client.query('SELECT status FROM orders WHERE id = $1 FOR UPDATE', [
      orderId,
    ]);
    const status = found.rows[0]?.status;

    if (!status || status === 'pending') {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found.' });
    }
    if (status === 'canceled' || status === 'picked_up') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: "This order can't be canceled." });
    }

    refundAmount = await cancelOrder(client, orderId, refund);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  sendCancellation(orderId, refundAmount).catch((error) => {
    logError(error);
  });

  res.json({ refunded: refundAmount });
});

// ---------- Menu ----------

const ALLERGENS = ['wheat', 'dairy', 'eggs', 'soy', 'peanuts', 'nuts'];

// GET /api/staff/menu: every item, including hidden ones, with options
router.get('/menu', async (req, res) => {
  const itemsResult = await pool.query('SELECT * FROM menu_items ORDER BY category, name');
  const optionsResult = await pool.query('SELECT * FROM item_options ORDER BY id');

  res.json(
    itemsResult.rows.map((item) => ({
      ...item,
      options: optionsResult.rows.filter((option) => option.menu_item_id === item.id),
    })),
  );
});

// Checks a menu item sent from the staff form. Returns an error message, or the clean values.
function checkMenuItem(body: any) {
  const { name, description, category, basePrice, allergens, isCustomCake, isSoldOut, isActive } =
    body ?? {};

  if (typeof name !== 'string' || name.trim() === '' || name.length > 100) {
    return { error: 'Please enter a name.' };
  }
  if (typeof description !== 'string' || description.length > 500) {
    return { error: 'Description must be 500 characters or less.' };
  }
  if (typeof category !== 'string' || category.trim() === '' || category.length > 50) {
    return { error: 'Please enter a category.' };
  }
  const price = Number(basePrice);
  if (!Number.isFinite(price) || price < 0 || price > 1000) {
    return { error: 'Please enter a price between $0 and $1,000.' };
  }
  if (!Array.isArray(allergens) || !allergens.every((a) => ALLERGENS.includes(a))) {
    return { error: 'Please check the allergens.' };
  }

  return {
    values: [
      name.trim(),
      description.trim(),
      category.trim(),
      Math.round(price * 100) / 100,
      allergens,
      isCustomCake === true,
      isSoldOut === true,
      isActive !== false,
    ],
  };
}

// POST /api/staff/menu: adds a new item
router.post('/menu', async (req, res) => {
  const checked = checkMenuItem(req.body);
  if (checked.error) {
    return res.status(400).json({ error: checked.error });
  }

  const result = await pool.query(
    `INSERT INTO menu_items
       (name, description, category, base_price, allergens, is_custom_cake, is_sold_out, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    checked.values,
  );
  res.status(201).json({ id: result.rows[0].id });
});

// PUT /api/staff/menu/5: saves changes to an item (also used for sold out and hide/show)
router.put('/menu/:id', async (req, res) => {
  const checked = checkMenuItem(req.body);
  if (checked.error) {
    return res.status(400).json({ error: checked.error });
  }

  const result = await pool.query(
    `UPDATE menu_items
     SET name = $1, description = $2, category = $3, base_price = $4, allergens = $5,
         is_custom_cake = $6, is_sold_out = $7, is_active = $8
     WHERE id = $9`,
    [...(checked.values ?? []), readId(req.params.id)],
  );
  if (result.rowCount === 0) {
    return res.status(404).json({ error: 'Item not found.' });
  }
  res.json({ ok: true });
});

// ---------- Closed days ----------

// GET /api/staff/closed-days: today and later
router.get('/closed-days', async (req, res) => {
  const result = await pool.query(
    `SELECT id, to_char(closed_date, 'YYYY-MM-DD') AS date, reason
     FROM closed_days
     WHERE closed_date >= (NOW() AT TIME ZONE 'America/New_York')::date
     ORDER BY closed_date`,
  );
  res.json(result.rows);
});

// POST /api/staff/closed-days  { date: '2026-12-31', reason: "New Year's Eve" }
router.post('/closed-days', async (req, res) => {
  const date = String(req.body?.date ?? '');
  const reason = String(req.body?.reason ?? '')
    .trim()
    .slice(0, 100);

  if (!isRealDate(date)) {
    return res.status(400).json({ error: 'Please pick a day.' });
  }

  const result = await pool.query(
    `INSERT INTO closed_days (closed_date, reason) VALUES ($1, $2)
     ON CONFLICT (closed_date) DO NOTHING
     RETURNING id`,
    [date, reason || null],
  );
  if (result.rowCount === 0) {
    return res.status(400).json({ error: 'That day is already closed.' });
  }

  // Closing a day doesn't cancel orders, so warn staff about any already booked
  const booked = await pool.query(
    "SELECT COUNT(*) AS count FROM orders WHERE pickup_date = $1 AND status IN ('paid', 'ready')",
    [date],
  );
  res.status(201).json({ id: result.rows[0].id, bookedOrders: Number(booked.rows[0].count) });
});

// DELETE /api/staff/closed-days/5
router.delete('/closed-days/:id', async (req, res) => {
  await pool.query('DELETE FROM closed_days WHERE id = $1', [readId(req.params.id)]);
  res.json({ ok: true });
});

// ---------- Settings ----------

// GET /api/staff/settings
router.get('/settings', async (req, res) => {
  const result = await pool.query('SELECT key, value FROM settings');
  const settings: Record<string, string> = {};
  for (const row of result.rows) {
    settings[row.key] = row.value;
  }

  res.json({
    taxRate: Number(settings.tax_rate),
    cakeLimit: Number(settings.cake_limit),
    cakeNoticeDays: Number(settings.cake_notice_days),
    openDays: settings.open_days.split(',').map(Number),
    openTime: settings.open_time,
    closeTime: settings.close_time,
  });
});

// PUT /api/staff/settings
router.put('/settings', async (req, res) => {
  const { taxRate, cakeLimit, cakeNoticeDays, openDays, openTime, closeTime } = req.body ?? {};

  const tax = Number(taxRate);
  if (!Number.isFinite(tax) || tax < 0 || tax > 20) {
    return res.status(400).json({ error: 'Tax rate must be between 0 and 20.' });
  }
  if (!Number.isInteger(cakeLimit) || cakeLimit < 0 || cakeLimit > 50) {
    return res.status(400).json({ error: 'Cakes per day must be a whole number from 0 to 50.' });
  }
  if (!Number.isInteger(cakeNoticeDays) || cakeNoticeDays < 0 || cakeNoticeDays > 30) {
    return res.status(400).json({ error: 'Cake notice must be a whole number from 0 to 30 days.' });
  }
  if (
    !Array.isArray(openDays) ||
    openDays.length === 0 ||
    !openDays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)
  ) {
    return res.status(400).json({ error: 'Pick at least one open day.' });
  }
  const timePattern = /^\d{2}:\d{2}$/;
  if (
    typeof openTime !== 'string' ||
    typeof closeTime !== 'string' ||
    !timePattern.test(openTime) ||
    !timePattern.test(closeTime) ||
    openTime >= closeTime
  ) {
    return res.status(400).json({ error: 'Opening time must be before closing time.' });
  }

  // Sorted and without repeats, like "2,3,4,5,6"
  const days: number[] = [];
  for (const day of openDays) {
    if (!days.includes(day)) days.push(day);
  }
  days.sort();

  const newValues: Record<string, string> = {
    tax_rate: String(tax),
    cake_limit: String(cakeLimit),
    cake_notice_days: String(cakeNoticeDays),
    open_days: days.join(','),
    open_time: openTime,
    close_time: closeTime,
  };

  // All or nothing, so settings are never half saved
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const key of Object.keys(newValues)) {
      await client.query('UPDATE settings SET value = $1 WHERE key = $2', [newValues[key], key]);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  res.json({ ok: true });
});

// ---------- Gallery photos ----------

const TABS = ['food', 'bakery', 'custom_cakes'];

// POST /api/staff/photos  { tab: 'food', caption: '...', image: 'data:image/jpeg;base64,...' }
router.post('/photos', async (req, res) => {
  const tab = String(req.body?.tab ?? '');
  const caption = String(req.body?.caption ?? '')
    .trim()
    .slice(0, 200);

  if (!TABS.includes(tab)) {
    return res.status(400).json({ error: 'Please pick a gallery tab.' });
  }
  // The description is also the photo's alt text, read out by screen readers
  if (caption === '') {
    return res.status(400).json({ error: 'Please describe the photo.' });
  }

  const saved = await savePhoto(req.body?.image);
  if (saved.error) {
    return res.status(400).json({ error: saved.error });
  }

  const result = await pool.query(
    'INSERT INTO gallery_photos (tab, image_url, caption) VALUES ($1, $2, $3) RETURNING id',
    [tab, saved.url, caption],
  );
  res.status(201).json({ id: result.rows[0].id });
});

// DELETE /api/staff/photos/5: removes the photo and its file
router.delete('/photos/:id', async (req, res) => {
  const result = await pool.query('DELETE FROM gallery_photos WHERE id = $1 RETURNING image_url', [
    readId(req.params.id),
  ]);
  if (result.rows.length > 0) {
    await deletePhoto(result.rows[0].image_url);
  }
  res.json({ ok: true });
});

// ---------- Reports ----------

// GET /api/staff/reports?from=2026-12-01&to=2026-12-31
// Everything is grouped by pickup day. Unpaid and canceled orders are left out of sales.
router.get('/reports', async (req, res) => {
  const from = String(req.query.from ?? '');
  const to = String(req.query.to ?? '');
  if (!isRealDate(from) || !isRealDate(to) || from > to) {
    return res.status(400).json({ error: 'Pick a start day on or before the end day.' });
  }

  // Money actually kept: charges minus refunds
  const moneyResult = await pool.query(
    `SELECT
       COALESCE(SUM(CASE WHEN p.type = 'charge' THEN p.amount ELSE 0 END), 0) AS charged,
       COALESCE(SUM(CASE WHEN p.type = 'refund' THEN p.amount ELSE 0 END), 0) AS refunded
     FROM payments p
     JOIN orders o ON o.id = p.order_id
     WHERE o.pickup_date BETWEEN $1 AND $2`,
    [from, to],
  );

  // Orders that weren't canceled, and the tax on them
  const ordersResult = await pool.query(
    `SELECT COUNT(*) AS orders, COALESCE(SUM(tax), 0) AS tax
     FROM orders
     WHERE pickup_date BETWEEN $1 AND $2
       AND status NOT IN ('pending', 'canceled')`,
    [from, to],
  );

  const byDayResult = await pool.query(
    `SELECT to_char(pickup_date, 'YYYY-MM-DD') AS date, COUNT(*) AS orders, SUM(total) AS sales
     FROM orders
     WHERE pickup_date BETWEEN $1 AND $2
       AND status NOT IN ('pending', 'canceled')
     GROUP BY pickup_date
     ORDER BY pickup_date`,
    [from, to],
  );

  const topItemsResult = await pool.query(
    `SELECT oi.item_name AS name, SUM(oi.quantity) AS quantity,
            SUM(oi.quantity * oi.unit_price) AS sales
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     WHERE o.pickup_date BETWEEN $1 AND $2
       AND o.status NOT IN ('pending', 'canceled')
     GROUP BY oi.item_name
     ORDER BY quantity DESC, sales DESC
     LIMIT 10`,
    [from, to],
  );

  const money = moneyResult.rows[0];
  res.json({
    netSales: Number(money.charged) - Number(money.refunded),
    refunded: Number(money.refunded),
    orders: Number(ordersResult.rows[0].orders),
    tax: Number(ordersResult.rows[0].tax),
    byDay: byDayResult.rows.map((row) => ({
      date: row.date,
      orders: Number(row.orders),
      sales: Number(row.sales),
    })),
    topItems: topItemsResult.rows.map((row) => ({
      name: row.name,
      quantity: Number(row.quantity),
      sales: Number(row.sales),
    })),
  });
});

// ---------- Errors ----------

// GET /api/staff/errors: the 50 newest server errors
router.get('/errors', async (req, res) => {
  res.json(await readErrors(50));
});

export default router;
