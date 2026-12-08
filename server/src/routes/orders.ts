import { Router } from 'express';
import pg from 'pg';
import pool from '../db.ts';
import stripe from '../stripe.ts';
import { sendCancellation } from '../email.ts';
import { requireLogin } from '../auth.ts';

const router = Router();

// Finds an order by its cancel token.
// days_ahead = days from today (Eastern time) to pickup.
// has_cake = true if any item in the order is a custom cake.
async function findOrder(db: pg.Pool | pg.PoolClient, token: string, lockRow: boolean) {
  const result = await db.query(
    `SELECT id, customer_name, status, total,
            to_char(pickup_date, 'YYYY-MM-DD') AS pickup_date,
            to_char(pickup_time, 'HH24:MI') AS pickup_time,
            pickup_date - (NOW() AT TIME ZONE 'America/New_York')::date AS days_ahead,
            EXISTS (
              SELECT 1 FROM order_items oi
              JOIN menu_items m ON m.id = oi.menu_item_id
              WHERE oi.order_id = orders.id AND m.is_custom_cake = TRUE
            ) AS has_cake
     FROM orders
     WHERE cancel_token = $1
     ${lockRow ? 'FOR UPDATE' : ''}`,
    [token]
  );
  return result.rows[0];
}

// Returns why an order can't be canceled, or '' if it can
async function whyNotCancel(order: { status: string; days_ahead: number; has_cake: boolean }) {
  if (order.status === 'canceled') {
    return 'This order is already canceled.';
  }
  if (order.status === 'pending') {
    return 'This order was never paid.';
  }
  if (order.status !== 'paid') {
    return "This order can't be canceled anymore.";
  }

  // Cakes: free until cake_notice_days before pickup. Everything else: until the day before.
  if (order.has_cake) {
    const noticeResult = await pool.query(
      "SELECT value FROM settings WHERE key = 'cake_notice_days'"
    );
    const noticeDays = Number(noticeResult.rows[0].value);
    if (order.days_ahead < noticeDays) {
      return `Orders with a custom cake can only be canceled ${noticeDays} or more days before pickup.`;
    }
  } else if (order.days_ahead < 1) {
    return 'Orders can only be canceled up to the day before pickup.';
  }

  return '';
}

// Cancel tokens are 64 letters and numbers (made with crypto.randomBytes(32))
function isValidToken(token: string) {
  return /^[a-f0-9]{64}$/.test(token);
}

// GET /api/orders/mine: the logged-in customer's orders, newest first
router.get('/mine', requireLogin, async (req, res) => {
  const result = await pool.query(
    `SELECT id, status, total, cancel_token,
            to_char(pickup_date, 'YYYY-MM-DD') AS pickup_date,
            to_char(pickup_time, 'HH24:MI') AS pickup_time
     FROM orders
     WHERE user_id = $1 AND status <> 'pending'
     ORDER BY pickup_date DESC, pickup_time DESC`,
    [res.locals.user.id]
  );

  res.json(
    result.rows.map((row) => ({
      orderId: row.id,
      status: row.status,
      total: Number(row.total),
      pickupDate: row.pickup_date,
      pickupTime: row.pickup_time,
      cancelToken: row.cancel_token,
    }))
  );
});

// GET /api/orders/cancel/:token: the order and whether it can be canceled
router.get('/cancel/:token', async (req, res) => {
  const token = req.params.token;
  if (!isValidToken(token)) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  const order = await findOrder(pool, token, false);
  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  const itemsResult = await pool.query(
    'SELECT item_name, options, quantity, cake_message FROM order_items WHERE order_id = $1 ORDER BY id',
    [order.id]
  );
  const reason = await whyNotCancel(order);

  res.json({
    orderId: order.id,
    customerName: order.customer_name,
    status: order.status,
    total: Number(order.total),
    pickupDate: order.pickup_date,
    pickupTime: order.pickup_time,
    items: itemsResult.rows.map((row) => ({
      name: row.item_name,
      options: row.options,
      quantity: row.quantity,
      cakeMessage: row.cake_message,
    })),
    canCancel: reason === '',
    reason: reason,
  });
});

// POST /api/orders/cancel/:token: cancels the order and refunds the card
router.post('/cancel/:token', async (req, res) => {
  const token = req.params.token;
  if (!isValidToken(token)) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  let orderId = 0;
  let refundAmount = 0;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // FOR UPDATE locks this order, so clicking Cancel twice can't refund twice
    const order = await findOrder(client, token, true);
    if (!order) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found.' });
    }

    const reason = await whyNotCancel(order);
    if (reason) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: reason });
    }

    const paymentResult = await client.query(
      "SELECT stripe_id FROM payments WHERE order_id = $1 AND type = 'charge'",
      [order.id]
    );
    if (paymentResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'No payment found for this order.' });
    }

    // Full refund back to the card
    const refund = await stripe.refunds.create({
      payment_intent: paymentResult.rows[0].stripe_id,
    });
    refundAmount = refund.amount / 100;

    await client.query(
      "INSERT INTO payments (order_id, type, amount, stripe_id) VALUES ($1, 'refund', $2, $3)",
      [order.id, refundAmount, refund.id]
    );
    await client.query("UPDATE orders SET status = 'canceled' WHERE id = $1", [order.id]);

    await client.query('COMMIT');
    orderId = order.id;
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
