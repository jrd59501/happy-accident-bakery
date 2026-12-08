import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import pool from './db.ts';

// For this project, emails are written to emails.log instead of really sent.
// On Azure, LOG_DIR points to storage that survives redeploys. Locally it's server/logs.
const LOG_FOLDER = process.env.LOG_DIR || path.join(import.meta.dirname, '..', 'logs');
const LOG_FILE = path.join(LOG_FOLDER, 'emails.log');

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:4200';

// Writes one email to the log file
async function sendEmail(to: string, subject: string, body: string) {
  await mkdir(LOG_FOLDER, { recursive: true });

  const entry = [
    '========================================',
    `Date: ${new Date().toISOString()}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    '',
    body,
    '',
  ].join('\n');

  await appendFile(LOG_FILE, entry + '\n');
  console.log(`Email logged: "${subject}" to ${to}`);
}

// Gets an order and its items, with the date and time already written out nicely
async function getOrder(orderId: number) {
  // FMDay = "Friday", FMMonth = "December", FMDD = "11" (FM drops extra spaces)
  const orderResult = await pool.query(
    `SELECT id, customer_name, email, total, cancel_token,
            to_char(pickup_date, 'FMDay, FMMonth FMDD') AS pickup_day,
            to_char(pickup_time, 'FMHH12:MI AM') AS pickup_at
     FROM orders WHERE id = $1`,
    [orderId],
  );
  const itemsResult = await pool.query(
    'SELECT item_name, options, quantity, cake_message FROM order_items WHERE order_id = $1 ORDER BY id',
    [orderId],
  );

  // One line per item, like "1 x Custom Celebration Cake (9 inch, Red Velvet)"
  const itemLines = itemsResult.rows.map((item) => {
    const optionNames = item.options.map((option: { name: string }) => option.name).join(', ');
    let line = `${item.quantity} x ${item.item_name}`;
    if (optionNames) {
      line += ` (${optionNames})`;
    }
    if (item.cake_message) {
      line += `\n    Message: "${item.cake_message}"`;
    }
    return line;
  });

  return { order: orderResult.rows[0], itemLines: itemLines };
}

// Sent when an order is paid
export async function sendOrderConfirmation(orderId: number) {
  const { order, itemLines } = await getOrder(orderId);

  const noticeResult = await pool.query(
    "SELECT value FROM settings WHERE key = 'cake_notice_days'",
  );
  const cakeNoticeDays = noticeResult.rows[0].value;

  const body = [
    `Hi ${order.customer_name},`,
    '',
    `Thanks for your order! Here's what we're making for you.`,
    '',
    `Order #${order.id}`,
    ...itemLines,
    `Total paid: $${Number(order.total).toFixed(2)}`,
    '',
    `Pickup: ${order.pickup_day} at ${order.pickup_at}`,
    'Happy Accident Bakery, Accident, MD',
    '',
    'Need to cancel? Everyday items are free to cancel until the day before pickup.',
    `Custom cakes are free to cancel until ${cakeNoticeDays} days before pickup.`,
    `Cancel here: ${CLIENT_URL}/cancel/${order.cancel_token}`,
  ].join('\n');

  await sendEmail(order.email, `Order #${order.id} confirmed`, body);
}

// Sent when staff marks an order ready (used once the staff orders page exists)
export async function sendReadyForPickup(orderId: number) {
  const { order, itemLines } = await getOrder(orderId);

  const body = [
    `Hi ${order.customer_name},`,
    '',
    `Your order #${order.id} is ready to pick up.`,
    '',
    ...itemLines,
    '',
    `Pickup: ${order.pickup_day} at ${order.pickup_at}`,
    "If you can't make it, we'll hold it until closing time the next day we're open.",
    '',
    'Happy Accident Bakery, Accident, MD',
  ].join('\n');

  await sendEmail(order.email, `Order #${order.id} is ready for pickup`, body);
}

// Sent when an order is canceled (by the customer or by staff)
export async function sendCancellation(orderId: number, refundAmount: number) {
  const { order, itemLines } = await getOrder(orderId);

  const body = [
    `Hi ${order.customer_name},`,
    '',
    `Your order #${order.id} has been canceled.`,
    '',
    ...itemLines,
    '',
    refundAmount > 0
      ? `We refunded $${refundAmount.toFixed(2)} to your card. It can take 5 to 10 business days to show up.`
      : 'No refund was issued for this order.',
    '',
    'Happy Accident Bakery, Accident, MD',
  ].join('\n');

  await sendEmail(order.email, `Order #${order.id} canceled`, body);
}
