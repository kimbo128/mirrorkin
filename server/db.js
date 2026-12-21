import pg from 'pg';

// BIGINT (tile coordinates) as JS numbers. Coordinates are checked to be safe integers before they are stored.
pg.types.setTypeParser(20, (v) => Number(v));

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export const q = (text, params) => pool.query(text, params);

export async function migrate() {
  await q(`
    CREATE TABLE IF NOT EXISTS explorers (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      key_hash TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS explorers_name_ci ON explorers (lower(name));

    CREATE TABLE IF NOT EXISTS tiles (
      x BIGINT NOT NULL,
      y BIGINT NOT NULL,
      first_by INT REFERENCES explorers(id),
      first_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (x, y)
    );

    CREATE TABLE IF NOT EXISTS creatures (
      id SERIAL PRIMARY KEY,
      gen TEXT NOT NULL DEFAULT 'MK1',
      x BIGINT NOT NULL,
      y BIGINT NOT NULL,
      cx DOUBLE PRECISION NOT NULL,
      cy DOUBLE PRECISION NOT NULL,
      r DOUBLE PRECISION NOT NULL,
      name TEXT NOT NULL,
      explorer_id INT NOT NULL REFERENCES explorers(id),
      elo DOUBLE PRECISION NOT NULL DEFAULT 1500,
      battles INT NOT NULL DEFAULT 0,
      wins INT NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS creatures_xy ON creatures (x, y);

    CREATE TABLE IF NOT EXISTS battles (
      id SERIAL PRIMARY KEY,
      a INT NOT NULL REFERENCES creatures(id) ON DELETE CASCADE,
      b INT NOT NULL REFERENCES creatures(id) ON DELETE CASCADE,
      winner INT NOT NULL,
      voter_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (voter_hash, a, b)
    );
  `);
}

export async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const value = await fn(client);
    await client.query('COMMIT');
    return value;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
