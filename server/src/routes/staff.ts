import { Router } from 'express';
import pool from '../db.ts';
import { requireStaff } from '../auth.ts';
import { cancelOrder } from '../refunds.ts';
import { sendCancellation, sendReadyForPickup } from '../email.ts';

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
    [date]
  );

  const orderIds = ordersResult.rows.map((row) => row.id);
  const itemsResult = await pool.query(
    `SELECT order_id, item_name, options, quantity, cake_message
     FROM order_items WHERE order_id = ANY($1) ORDER BY id`,
    [orderIds]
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
    }))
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
  const orderId = Number(req.params.id);
  const newStatus = String(req.body?.status ?? '');

  const allowedFrom = ALLOWED_MOVES[newStatus];
  if (!allowedFrom) {
    return res.status(400).json({ error: 'Unknown status.' });
  }

  // Only changes the order if its current status allows the move
  const result = await pool.query(
    'UPDATE orders SET status = $1 WHERE id = $2 AND status = ANY($3) RETURNING id',
    [newStatus, orderId, allowedFrom]
  );
  if (result.rowCount === 0) {
    return res.status(400).json({ error: "This order can't be changed to that status." });
  }

  // Tell the customer their order is ready
  if (newStatus === 'ready') {
    sendReadyForPickup(orderId).catch((error) => {
      console.error('Ready email failed:', error);
    });
  }

  res.json({ ok: true });
});

// POST /api/staff/orders/5/cancel  { refund: true }
// Staff can cancel any time, with or without a refund
router.post('/orders/:id/cancel', async (req, res) => {
  const orderId = Number(req.params.id);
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
    console.error('Cancellation email failed:', error);
  });

  res.json({ refunded: refundAmount });
});

export default router;
