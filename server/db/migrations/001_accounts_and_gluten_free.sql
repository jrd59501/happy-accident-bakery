-- Run once on an existing database:
-- psql "$(grep DATABASE_URL .env | cut -d '=' -f2-)" -f db/migrations/001_accounts_and_gluten_free.sql

-- Logged-in sessions for staff and customer accounts
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,          -- sha256 of the cookie, never the cookie itself
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

-- Gluten-free items (only added if they aren't there yet)
INSERT INTO menu_items (name, description, category, base_price, allergens, is_custom_cake)
SELECT 'Gluten-Free Almond Cookies', 'Chewy almond flour cookies, made without wheat.', 'Cookies', 16.00, '{eggs,nuts}', FALSE
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE name = 'Gluten-Free Almond Cookies');

INSERT INTO menu_items (name, description, category, base_price, allergens, is_custom_cake)
SELECT 'Gluten-Free Banana Bread', 'Moist banana loaf made with oat and rice flour.', 'Bread', 9.00, '{eggs,dairy}', FALSE
WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE name = 'Gluten-Free Banana Bread');

-- Same half dozen / dozen choice as the other cookies
INSERT INTO item_options (menu_item_id, group_name, name, price_change)
SELECT id, 'Amount', 'Half dozen', 0 FROM menu_items
WHERE name = 'Gluten-Free Almond Cookies'
  AND NOT EXISTS (SELECT 1 FROM item_options o WHERE o.menu_item_id = menu_items.id);

INSERT INTO item_options (menu_item_id, group_name, name, price_change)
SELECT id, 'Amount', 'Dozen', 14.00 FROM menu_items
WHERE name = 'Gluten-Free Almond Cookies'
  AND (SELECT COUNT(*) FROM item_options o WHERE o.menu_item_id = menu_items.id) = 1;
