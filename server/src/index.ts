import express from 'express';
import pool from './db.ts';
import menuRouter from './routes/menu.ts';
import checkoutRouter from './routes/checkout.ts';
import ordersRouter from './routes/orders.ts';
import authRouter from './routes/auth.ts';
import staffRouter from './routes/staff.ts';

const app = express();
const port = process.env.PORT || 3000;

// Lets the server read JSON sent from Angular
app.use(express.json());

// Test route: asks the database for the time to prove they're connected
app.get('/api/health', async (req, res) => {
  const result = await pool.query('SELECT NOW()');
  res.json({ status: 'ok', databaseTime: result.rows[0].now });
});

// Menu pages
app.use('/api/menu', menuRouter);

// Checkout: hours info and placing orders
app.use('/api/checkout', checkoutRouter);

// Orders: guest cancel link and "my orders"
app.use('/api/orders', ordersRouter);

// Logins: staff and customer accounts
app.use('/api/auth', authRouter);

// Staff pages (every route checks for a staff login)
app.use('/api/staff', staffRouter);

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
