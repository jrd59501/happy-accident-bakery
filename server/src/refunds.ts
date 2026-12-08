import pg from 'pg';
import stripe from './stripe.ts';

// Cancels an order, and refunds the full charge if `refund` is true.
// Call this inside a transaction, after locking the order with FOR UPDATE.
// Returns how much was refunded.
export async function cancelOrder(client: pg.PoolClient, orderId: number, refund: boolean) {
  let refundAmount = 0;

  if (refund) {
    const paymentResult = await client.query(
      "SELECT stripe_id FROM payments WHERE order_id = $1 AND type = 'charge'",
      [orderId],
    );

    if (paymentResult.rows.length > 0) {
      const stripeRefund = await stripe.refunds.create({
        payment_intent: paymentResult.rows[0].stripe_id,
      });
      refundAmount = stripeRefund.amount / 100;

      await client.query(
        "INSERT INTO payments (order_id, type, amount, stripe_id) VALUES ($1, 'refund', $2, $3)",
        [orderId, refundAmount, stripeRefund.id],
      );
    }
  }

  await client.query("UPDATE orders SET status = 'canceled' WHERE id = $1", [orderId]);
  return refundAmount;
}
