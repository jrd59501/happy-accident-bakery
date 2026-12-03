import { Router } from 'express';
import pool from '../db.ts';

const router = Router();

// GET /api/menu: every item that isn't hidden, with its options
router.get('/', async (req, res) => {
  const itemsResult = await pool.query(
    'SELECT * FROM menu_items WHERE is_active = TRUE ORDER BY category, name'
  );
  const optionsResult = await pool.query('SELECT * FROM item_options ORDER BY id');

  // Give each item a list of its own options
  const items = itemsResult.rows.map((item) => {
    return {
      ...item,
      options: optionsResult.rows.filter((option) => option.menu_item_id === item.id),
    };
  });

  res.json(items);
});

export default router;