import pg from 'pg';

// A pool keeps a few database connections open and reuses them,
// so every request doesn't have to log in to PostgreSQL again
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

export default pool;
