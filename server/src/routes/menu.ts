import { Router } from 'express';
import pool from '../db.ts';
import { readId } from '../ids.ts';

const router = Router();

// GET /api/menu: every item that isn't hidden, with its options
router.get('/', async (req, res) => {
  const itemsResult = await pool.query(
    'SELECT * FROM menu_items WHERE is_active = TRUE ORDER BY category, name',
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
// GET /api/menu/5: one item with its options
router.get('/:id', async (req, res) => {
  const id = readId(req.params.id);

  // $1 is a placeholder, so the id is never pasted into the SQL (stops SQL injection)
  const itemResult = await pool.query(
    'SELECT * FROM menu_items WHERE id = $1 AND is_active = TRUE',
    [id],
  );

  if (itemResult.rows.length === 0) {
    return res.status(404).json({ error: 'Item not found' });
  }

  const optionsResult = await pool.query(
    'SELECT * FROM item_options WHERE menu_item_id = $1 ORDER BY id',
    [id],
  );

  res.json({ ...itemResult.rows[0], options: optionsResult.rows });
});
export default router;
