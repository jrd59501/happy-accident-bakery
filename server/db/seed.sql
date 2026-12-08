-- Sample data for Happy Accident Bakery
-- Run this after schema.sql

-- Menu items
INSERT INTO menu_items (name, description, category, base_price, allergens, is_custom_cake) VALUES
  ('Country Sourdough', 'Crusty loaf made with our 10-year-old starter.', 'Bread', 8.00, '{wheat}', FALSE),
  ('Honey Oat Loaf', 'Soft sandwich bread with local honey and rolled oats.', 'Bread', 7.00, '{wheat,dairy}', FALSE),
  ('Butter Croissant', 'Flaky, all-butter, baked fresh every morning.', 'Pastries', 3.75, '{wheat,dairy,eggs}', FALSE),
  ('Apple Cider Donut', 'Cake donut rolled in cinnamon sugar.', 'Pastries', 2.50, '{wheat,dairy,eggs}', FALSE),
  ('Cinnamon Roll', 'Big, gooey, and topped with cream cheese frosting.', 'Pastries', 4.50, '{wheat,dairy,eggs}', FALSE),
  ('Chocolate Chip Cookies', 'Chewy in the middle, crispy on the edges.', 'Cookies', 14.00, '{wheat,dairy,eggs,soy}', FALSE),
  ('Peanut Butter Cookies', 'Classic fork-pressed peanut butter cookies.', 'Cookies', 14.00, '{wheat,dairy,eggs,peanuts}', FALSE),
  ('Apple Pie', 'Western Maryland apples in a flaky lattice crust.', 'Pies', 22.00, '{wheat,dairy}', FALSE),
  ('Pecan Pie', 'Toasted pecans and brown sugar filling.', 'Pies', 26.00, '{wheat,dairy,eggs,nuts}', FALSE),
  ('Custom Celebration Cake', 'Made to order with your message. Needs 3 days notice.', 'Cakes', 40.00, '{wheat,dairy,eggs}', TRUE),
  ('Gluten-Free Almond Cookies', 'Chewy almond flour cookies, made without wheat.', 'Cookies', 16.00, '{eggs,nuts}', FALSE),
  ('Gluten-Free Banana Bread', 'Moist banana loaf made with oat and rice flour.', 'Bread', 9.00, '{eggs,dairy}', FALSE);

-- Cookie amounts
INSERT INTO item_options (menu_item_id, group_name, name, price_change) VALUES
  ((SELECT id FROM menu_items WHERE name = 'Chocolate Chip Cookies'), 'Amount', 'Half dozen', 0),
  ((SELECT id FROM menu_items WHERE name = 'Chocolate Chip Cookies'), 'Amount', 'Dozen', 12.00),
  ((SELECT id FROM menu_items WHERE name = 'Peanut Butter Cookies'), 'Amount', 'Half dozen', 0),
  ((SELECT id FROM menu_items WHERE name = 'Peanut Butter Cookies'), 'Amount', 'Dozen', 12.00),
  ((SELECT id FROM menu_items WHERE name = 'Gluten-Free Almond Cookies'), 'Amount', 'Half dozen', 0),
  ((SELECT id FROM menu_items WHERE name = 'Gluten-Free Almond Cookies'), 'Amount', 'Dozen', 14.00);

-- Cake sizes and flavors
INSERT INTO item_options (menu_item_id, group_name, name, price_change) VALUES
  ((SELECT id FROM menu_items WHERE name = 'Custom Celebration Cake'), 'Size', '6 inch', 0),
  ((SELECT id FROM menu_items WHERE name = 'Custom Celebration Cake'), 'Size', '9 inch', 20.00),
  ((SELECT id FROM menu_items WHERE name = 'Custom Celebration Cake'), 'Flavor', 'Vanilla', 0),
  ((SELECT id FROM menu_items WHERE name = 'Custom Celebration Cake'), 'Flavor', 'Chocolate', 0),
  ((SELECT id FROM menu_items WHERE name = 'Custom Celebration Cake'), 'Flavor', 'Red Velvet', 5.00);

-- Settings staff can change later
INSERT INTO settings (key, value) VALUES
  ('tax_rate', '6'),
  ('cake_limit', '4'),
  ('cake_notice_days', '3'),
  ('open_days', '2,3,4,5,6'),     -- Tuesday to Saturday (Sunday is 0)
  ('open_time', '07:00'),
  ('close_time', '14:00');

-- Example closed day
INSERT INTO closed_days (closed_date, reason) VALUES
  ('2026-12-25', 'Christmas');