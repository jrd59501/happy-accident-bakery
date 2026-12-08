import { Router } from 'express';
import pool from '../db.ts';

const router = Router();

// GET /api/gallery: every photo, in the order staff set
router.get('/', async (req, res) => {
  const result = await pool.query(
    'SELECT id, tab, image_url, caption FROM gallery_photos ORDER BY sort_order, id DESC',
  );
  res.json(
    result.rows.map((row) => ({
      id: row.id,
      tab: row.tab,
      imageUrl: row.image_url,
      caption: row.caption,
    })),
  );
});

export default router;
