-- Happy Accident Bakery database tables
-- Running this file wipes the tables and builds them fresh,
-- so only run it on test data

DROP TABLE IF EXISTS sessions, settings, closed_days, gallery_photos, payments,
  order_items, orders, item_options, menu_items, users CASCADE;

-- Customers and staff
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,          -- never the real password, only the hashed version
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'staff')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Logged-in sessions for staff and customer accounts
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,          -- sha256 of the cookie, never the cookie itself
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

-- Everything on the menu
CREATE TABLE menu_items (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,               -- like Bread, Pastries, Cookies, Pies, Cakes
  base_price NUMERIC(8, 2) NOT NULL CHECK (base_price >= 0),
  photo_url TEXT,
  allergens TEXT[] NOT NULL DEFAULT '{}',   -- a list, like {nuts,dairy,wheat}
  is_custom_cake BOOLEAN NOT NULL DEFAULT FALSE,
  is_sold_out BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,  -- hidden instead of deleted
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Choices that change the price, like Size: 9 inch (+10.00)
CREATE TABLE item_options (
  id SERIAL PRIMARY KEY,
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  group_name TEXT NOT NULL,             -- like Size or Flavor
  name TEXT NOT NULL,                   -- like 9 inch or Chocolate
  price_change NUMERIC(8, 2) NOT NULL DEFAULT 0
);

-- One row per order
CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,  -- empty for guest checkout
  customer_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  pickup_date DATE NOT NULL,
  pickup_time TIME NOT NULL,
  special_requests TEXT,
  subtotal NUMERIC(8, 2) NOT NULL,
  tax NUMERIC(8, 2) NOT NULL,
  total NUMERIC(8, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'ready', 'picked_up', 'canceled', 'not_picked_up')),
  cancel_token TEXT NOT NULL UNIQUE,    -- long random code for the guest cancel link
  stripe_session_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Speeds up "how many cakes are on this day" checks
CREATE INDEX orders_pickup_date_idx ON orders (pickup_date);

-- What's in each order
CREATE TABLE order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id) ON DELETE RESTRICT,
  item_name TEXT NOT NULL,              -- copied so old orders don't change if the menu does
  options JSONB NOT NULL DEFAULT '[]',  -- the options they picked, saved as a list
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(8, 2) NOT NULL,    -- price at the time of the order
  cake_message TEXT
);

-- Charges and refunds. RESTRICT means an order with payments can't be deleted
CREATE TABLE payments (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  type TEXT NOT NULL CHECK (type IN ('charge', 'refund')),
  amount NUMERIC(8, 2) NOT NULL,
  stripe_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Gallery photos
CREATE TABLE gallery_photos (
  id SERIAL PRIMARY KEY,
  tab TEXT NOT NULL CHECK (tab IN ('food', 'bakery', 'custom_cakes')),
  image_url TEXT NOT NULL,
  caption TEXT,
  menu_item_id INTEGER REFERENCES menu_items(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- Days the bakery is closed
CREATE TABLE closed_days (
  id SERIAL PRIMARY KEY,
  closed_date DATE NOT NULL UNIQUE,
  reason TEXT
);

-- Settings staff can change, like tax_rate or cake_limit
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);