import { Router } from 'express';
import crypto from 'node:crypto';
import pool from '../db.ts';

const router = Router();

// The bakery is in Accident, MD, so all dates and times use Eastern time
const TIME_ZONE = 'America/New_York';

// What one cart line looks like when Angular sends it
interface OrderLine {
  menuItemId: number;
  optionIds: number[];
  quantity: number;
  cakeMessage: string;
}

// Today's date as text, like 2026-12-04
function todayString() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date());
}

// The time right now as text, like 09:05
function nowTimeString() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
}

// Checks a date like 2026-12-04 is a real day (2026-02-30 is not)
function isRealDate(date: string) {
  const parsed = new Date(date + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

// How many days from one date to another
function daysBetween(from: string, to: string) {
  const fromTime = new Date(from + 'T00:00:00Z').getTime();
  const toTime = new Date(to + 'T00:00:00Z').getTime();
  return Math.round((toTime - fromTime) / 86400000);
}

// Turns "12.50" into 1250, so money math has no rounding mistakes
function toCents(price: string | number) {
  return Math.round(Number(price) * 100);
}

// Reads the settings table into an easy object
async function getSettings() {
  const result = await pool.query('SELECT key, value FROM settings');
  const settings: Record<string, string> = {};
  for (const row of result.rows) {
    settings[row.key] = row.value;
  }

  return {
    taxRate: Number(settings.tax_rate),
    cakeLimit: Number(settings.cake_limit),
    cakeNoticeDays: Number(settings.cake_notice_days),
    openDays: settings.open_days.split(',').map(Number),
    openTime: settings.open_time,
    closeTime: settings.close_time,
  };
}

// GET /api/checkout/info: hours, closed days, and tax for the checkout page
router.get('/info', async (req, res) => {
  const settings = await getSettings();

  // to_char keeps the date as text, so it doesn't shift time zones
  const closedResult = await pool.query(
    "SELECT to_char(closed_date, 'YYYY-MM-DD') AS date FROM closed_days WHERE closed_date >= CURRENT_DATE ORDER BY closed_date"
  );

  res.json({
    ...settings,
    today: todayString(),
    closedDays: closedResult.rows.map((row) => row.date),
  });
});

// POST /api/checkout: checks everything, then saves the order
router.post('/', async (req, res) => {
  const fail = (message: string) => res.status(400).json({ error: message });

  const { customerName, email, phone, pickupDate, pickupTime, specialRequests, items } =
    req.body ?? {};

  // Customer info
  if (typeof customerName !== 'string' || customerName.trim() === '' || customerName.length > 100) {
    return fail('Please enter your name.');
  }
  if (typeof email !== 'string' || !email.includes('@') || email.length > 200) {
    return fail('Please enter a valid email.');
  }
  if (typeof phone !== 'string' || phone.trim().length < 7 || phone.length > 30) {
    return fail('Please enter a phone number.');
  }
  if (typeof specialRequests !== 'string' || specialRequests.length > 500) {
    return fail('Special requests must be 500 characters or less.');
  }
  if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
    return fail('Your cart is empty.');
  }

  // Pickup day
  if (typeof pickupDate !== 'string' || !isRealDate(pickupDate)) {
    return fail('Please pick a pickup day.');
  }

  const settings = await getSettings();
  const today = todayString();
  const daysAhead = daysBetween(today, pickupDate);

  if (daysAhead < 0) {
    return fail("Pickup day can't be in the past.");
  }

  const weekday = new Date(pickupDate + 'T00:00:00Z').getUTCDay();
  if (!settings.openDays.includes(weekday)) {
    return fail("We're not open that day.");
  }

  const closedResult = await pool.query('SELECT id FROM closed_days WHERE closed_date = $1', [
    pickupDate,
  ]);
  if (closedResult.rows.length > 0) {
    return fail("We're closed that day.");
  }

  // Pickup time (text like 09:30 compares correctly as text)
  if (typeof pickupTime !== 'string' || !/^\d{2}:\d{2}$/.test(pickupTime)) {
    return fail('Please pick a pickup time.');
  }
  if (pickupTime < settings.openTime || pickupTime >= settings.closeTime) {
    return fail('Please pick a time while we are open.');
  }
  if (daysAhead === 0 && pickupTime <= nowTimeString()) {
    return fail('That time has already passed today.');
  }

  // Look up the real items and options. Prices from the browser are never trusted.
  const lines: OrderLine[] = items;
  const menuItemIds = lines.map((line) => Number(line.menuItemId));

  const menuResult = await pool.query(
    'SELECT * FROM menu_items WHERE id = ANY($1) AND is_active = TRUE',
    [menuItemIds]
  );
  const optionsResult = await pool.query('SELECT * FROM item_options WHERE menu_item_id = ANY($1)', [
    menuItemIds,
  ]);

  const orderLines = [];
  let subtotalCents = 0;
  let cakeCount = 0;

  for (const line of lines) {
    const menuItem = menuResult.rows.find((row) => row.id === Number(line.menuItemId));
    if (!menuItem) {
      return fail('An item in your cart is no longer on the menu.');
    }
    if (menuItem.is_sold_out) {
      return fail(`${menuItem.name} is sold out.`);
    }

    const quantity = Number(line.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      return fail(`Please check the quantity for ${menuItem.name}.`);
    }

    // The options they picked must belong to this item
    const itemOptions = optionsResult.rows.filter((option) => option.menu_item_id === menuItem.id);
    const optionIds = Array.isArray(line.optionIds) ? line.optionIds.map(Number) : [];
    const picked = itemOptions.filter((option) => optionIds.includes(option.id));
    if (picked.length !== optionIds.length) {
      return fail(`Please check the options for ${menuItem.name}.`);
    }

    // Exactly one pick in each group, like one Size and one Flavor
    const groups: string[] = [];
    for (const option of itemOptions) {
      if (!groups.includes(option.group_name)) {
        groups.push(option.group_name);
      }
    }
    for (const group of groups) {
      const pickedInGroup = picked.filter((option) => option.group_name === group);
      if (pickedInGroup.length !== 1) {
        return fail(`Please pick a ${group} for ${menuItem.name}.`);
      }
    }

    // Real price = base price + picked options
    let unitCents = toCents(menuItem.base_price);
    for (const option of picked) {
      unitCents += toCents(option.price_change);
    }

    // Only cakes get a message
    let cakeMessage = null;
    if (menuItem.is_custom_cake) {
      cakeMessage = typeof line.cakeMessage === 'string' ? line.cakeMessage.slice(0, 60) : '';
      cakeCount += quantity;
    }

    subtotalCents += unitCents * quantity;

    orderLines.push({
      menuItemId: menuItem.id,
      name: menuItem.name,
      options: picked.map((option) => ({ group: option.group_name, name: option.name })),
      quantity: quantity,
      unitPrice: unitCents / 100,
      cakeMessage: cakeMessage,
    });
  }

  // Cake notice
  if (cakeCount > 0 && daysAhead < settings.cakeNoticeDays) {
    return fail(`Custom cakes need ${settings.cakeNoticeDays} days notice.`);
  }

  const taxCents = Math.round((subtotalCents * settings.taxRate) / 100);
  const totalCents = subtotalCents + taxCents;

  // The cake count and the save happen together in one transaction
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Only one checkout at a time gets past this line, so two people
    // can't grab the last cake spot at the same moment
    await client.query('SELECT pg_advisory_xact_lock(1)');

    if (cakeCount > 0) {
      const countResult = await client.query(
        `SELECT COALESCE(SUM(oi.quantity), 0) AS cakes
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         JOIN menu_items m ON m.id = oi.menu_item_id
         WHERE m.is_custom_cake = TRUE
           AND o.pickup_date = $1
           AND o.status <> 'canceled'`,
        [pickupDate]
      );
      const booked = Number(countResult.rows[0].cakes);

      if (booked + cakeCount > settings.cakeLimit) {
        await client.query('ROLLBACK');
        const spotsLeft = Math.max(settings.cakeLimit - booked, 0);
        return fail(`Only ${spotsLeft} cake spots are left that day. Please pick another day.`);
      }
    }

    // Long random code for the guest cancel link
    const cancelToken = crypto.randomBytes(32).toString('hex');

    const orderResult = await client.query(
      `INSERT INTO orders
         (customer_name, email, phone, pickup_date, pickup_time, special_requests,
          subtotal, tax, total, cancel_token)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        customerName.trim(),
        email.trim(),
        phone.trim(),
        pickupDate,
        pickupTime,
        specialRequests.trim(),
        subtotalCents / 100,
        taxCents / 100,
        totalCents / 100,
        cancelToken,
      ]
    );
    const orderId = orderResult.rows[0].id;

    for (const line of orderLines) {
      await client.query(
        `INSERT INTO order_items
           (order_id, menu_item_id, item_name, options, quantity, unit_price, cake_message)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          orderId,
          line.menuItemId,
          line.name,
          JSON.stringify(line.options),
          line.quantity,
          line.unitPrice,
          line.cakeMessage,
        ]
      );
    }

    await client.query('COMMIT');

    res.status(201).json({
      orderId: orderId,
      subtotal: subtotalCents / 100,
      tax: taxCents / 100,
      total: totalCents / 100,
    });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

export default router;
