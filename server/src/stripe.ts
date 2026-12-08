import Stripe from 'stripe';

// One Stripe connection for the whole server.
// The secret key lives in .env and never goes to the browser.
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);

export default stripe;
