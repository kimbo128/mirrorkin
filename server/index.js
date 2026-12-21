import { matches, projection, accession } from '../public/observation.js';
import { validZoom } from '../public/depth.js';
import express from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { q, pool, migrate, transaction } from './db.js';
import { validCoord, GEN, tileInfo } from '../public/mk1.js';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const SALT = process.env.IP_SALT || 'dev';
const sha = (s) => createHash('sha256').update(s).digest('hex');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '4kb' }));
app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; worker-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  next();
});

// ---------- helpers ----------

class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}
const fail = (status, message, extra) => { throw new HttpError(status, message, extra); };

// Simple in-memory rate limit: at most `max` hits per `ms` for one key.
const hits = new Map();
function limit(key, max, ms) {
  const now = Date.now();
  let h = hits.get(key);
  if (!h || h.reset < now) { h = { n: 0, reset: now + ms }; hits.set(key, h); }
  if (++h.n > max) fail(429, 'Too many requests. Please slow down a little.');
}
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (h.reset < now) hits.delete(k); }, 60_000).unref();

const ipHash = (req) => sha(SALT + '|' + req.ip);

function coord(v) {
  const n = typeof v === 'string' && /^-?\d+$/.test(v) ? Number(v) : v;
  if (!validCoord(n)) fail(400, 'Coordinates must be whole numbers within ±9007199254740991.');
  return n;
}

function cleanText(v, min, max, what) {
  const s = typeof v === 'string' ? v.replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim() : '';
  if (s.length < min || s.length > max) fail(400, `${what} must be ${min} to ${max} characters.`);
  return s;
}

async function explorer(req, required) {
  const key = req.get('x-explorer-key');
  if (!key) { if (required) fail(401, 'Pick an explorer name first.'); return null; }
  const { rows } = await q('SELECT id, name FROM explorers WHERE key_hash = $1', [sha(key)]);
  if (!rows[0] && required) fail(401, 'This explorer key is unknown.');
  return rows[0] || null;
}

// The existing text column stores the version and the exact sub-window.
// All MK1 rows keep their original generator value and tile addresses.
function generator(path = '') {
  if (!validZoom(path)) fail(400, 'Invalid zoom path.');
  return path ? 'MK2:' + path : GEN;
}

const CREATURE = `
  SELECT c.id, split_part(c.gen, ':', 1) AS gen, split_part(c.gen, ':', 2) AS zoom, c.x, c.y, c.cx, c.cy, c.r, c.name, c.elo, c.battles, c.wins, c.created_at,
         e.name AS explorer
  FROM creatures c JOIN explorers e ON e.id = c.explorer_id`;

// ---------- API ----------

app.get('/api/stats', async (req, res) => {
  const { rows } = await q(`SELECT
    (SELECT count(*) FROM tiles)::int AS tiles,
    (SELECT count(*) FROM creatures)::int AS creatures,
    (SELECT count(*) FROM explorers)::int AS explorers,
    (SELECT count(*) FROM battles)::int AS battles`);
  res.json(rows[0]);
});

// Explored tiles and creatures in a rectangle of the map.
app.get('/api/area', async (req, res) => {
  const x0 = coord(req.query.x0), x1 = coord(req.query.x1), y0 = coord(req.query.y0), y1 = coord(req.query.y1);
  if (x1 < x0 || y1 < y0 || x1 - x0 > 100 || y1 - y0 > 100) fail(400, 'Area too large.');
  const [tiles, creatures] = await Promise.all([
    q('SELECT x, y FROM tiles WHERE x BETWEEN $1 AND $2 AND y BETWEEN $3 AND $4', [x0, x1, y0, y1]),
    q("SELECT c.id, c.x, c.y, c.cx, c.cy, c.r, c.name, c.created_at, e.name AS explorer, split_part(c.gen, ':', 2) AS zoom FROM creatures c JOIN explorers e ON e.id=c.explorer_id WHERE c.x BETWEEN $1 AND $2 AND c.y BETWEEN $3 AND $4 ORDER BY c.id DESC LIMIT 2001", [x0, x1, y0, y1]),
  ]);
  res.json({ tiles: tiles.rows.map((t) => [t.x, t.y]), creatures: creatures.rows.slice(0, 2000), truncated: creatures.rows.length > 2000 });
});

app.get('/api/tiles/:x/:y', async (req, res) => {
  const x = coord(req.params.x), y = coord(req.params.y);
  const gen = generator(req.query.d);
  const [tile, creatures] = await Promise.all([
    q(`SELECT t.first_at, e.name AS first_by FROM tiles t LEFT JOIN explorers e ON e.id = t.first_by
       WHERE t.x = $1 AND t.y = $2`, [x, y]),
    q(`${CREATURE} WHERE c.x = $1 AND c.y = $2 ORDER BY c.id`, [x, y]),
  ]);
  res.json({ x, y, explored: tile.rows[0] || null, creatures: creatures.rows.filter(c => (c.zoom ? 'MK2:' + c.zoom : GEN) === gen),
    nearby: creatures.rows.map(({ id, x, y, cx, cy, r, zoom }) => ({ id, x, y, cx, cy, r, zoom })) });
});

// Opening a tile explores it. The first named explorer is credited.
app.post('/api/tiles/:x/:y/visit', async (req, res) => {
  const x = coord(req.params.x), y = coord(req.params.y);
  limit('visit:' + ipHash(req), 120, 60_000);
  const me = await explorer(req, false);
  const { rowCount } = await q(
    'INSERT INTO tiles (x, y, first_by) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [x, y, me?.id ?? null]);
  res.json({ first: rowCount === 1 });
});

const WORDS_A = ['Quiet', 'Amber', 'Hollow', 'Velvet', 'Silver', 'Drifting', 'Lantern', 'Mossy', 'Saffron', 'Wandering', 'Cobalt', 'Gentle', 'Starlit', 'Ashen', 'Brave', 'Curious'];
const WORDS_B = ['Heron', 'Moth', 'Fox', 'Lynx', 'Wren', 'Otter', 'Raven', 'Badger', 'Finch', 'Hare', 'Owl', 'Newt', 'Marten', 'Ibis', 'Gecko', 'Crane'];
app.get('/api/explorers/suggest', (req, res) => {
  const pick = (a) => a[randomBytes(1)[0] % a.length];
  res.json({ name: `${pick(WORDS_A)} ${pick(WORDS_B)} ${10 + (randomBytes(1)[0] % 90)}` });
});

// No account, no email: a name and a secret key that carries it to other devices.
app.post('/api/explorers', async (req, res) => {
  limit('explorer:' + ipHash(req), 5, 3_600_000);
  const name = cleanText(req.body?.name, 2, 32, 'Your name');
  if (!/^[\p{L}\p{N} ._'-]+$/u.test(name)) fail(400, 'Use letters, numbers, spaces and . _ \' - only.');
  const key = randomBytes(24).toString('base64url');
  try {
    const { rows } = await q('INSERT INTO explorers (name, key_hash) VALUES ($1, $2) RETURNING id, name', [name, sha(key)]);
    res.status(201).json({ ...rows[0], key });
  } catch (e) {
    if (e.code === '23505') fail(409, 'That name is taken. Try another one.');
    throw e;
  }
});

app.get('/api/me', async (req, res) => {
  const me = await explorer(req, true);
  const { rows } = await q(`SELECT
    (SELECT count(*) FROM creatures WHERE explorer_id = $1)::int AS creatures,
    (SELECT count(*) FROM tiles WHERE first_by = $1)::int AS tiles`, [me.id]);
  res.json({ ...me, ...rows[0] });
});

app.post('/api/creatures', async (req, res) => {
  const me = await explorer(req, true);
  limit('creature:' + me.id, 30, 3_600_000);
  const b = req.body || {};
  const x = coord(b.x), y = coord(b.y);
  const gen = generator(b.zoom);
  const num = (v, lo, hi) => (typeof v === 'number' && v >= lo && v <= hi ? v : fail(400, 'Invalid circle.'));
  const cx = num(b.cx, 0, 1), cy = num(b.cy, 0, 1), r = num(b.r, 0.02, 0.5);
  const name = cleanText(b.name, 1, 40, 'The name');

  const id = await transaction(async client => {
    // Serialize claims on the same tile, including its reflected subwindows.
    await client.query('INSERT INTO tiles (x, y, first_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [x, y, me.id]);
    await client.query('SELECT 1 FROM tiles WHERE x=$1 AND y=$2 FOR UPDATE', [x, y]);
    const { rows } = await client.query(CREATURE + ' WHERE c.x=$1 AND c.y=$2 ORDER BY c.id', [x, y]);
    const twin = rows.find(c => matches(c, { x, y, cx, cy, r, zoom: b.zoom }));
    if (twin) fail(409, 'Already registered as ' + accession(twin.id), { id: twin.id });
    const inserted = await client.query(
      'INSERT INTO creatures (gen, x, y, cx, cy, r, name, explorer_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
      [gen, x, y, cx, cy, r, name, me.id]);
    return inserted.rows[0].id;
  });
  res.status(201).json({ id });
});

app.get('/api/creatures/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id)) fail(404, 'No such creature.');
  const { rows } = await q(`${CREATURE} WHERE c.id = $1`, [id]);
  if (!rows[0]) fail(404, 'No such creature.');
  const { rows: rank } = await q('SELECT count(*)::int + 1 AS rank FROM creatures WHERE battles >= 5 AND elo > $1', [rows[0].elo]);
  res.json({ ...rows[0], rank: rows[0].battles >= 5 ? rank[0].rank : null });
});

// Battle: two creatures side by side, pick one, both move by the Elo rule.
app.get('/api/battle', async (req, res) => {
  const { rows: [a] } = await q(`${CREATURE} ORDER BY c.battles + random() * 4 LIMIT 1`);
  if (!a) return res.json(null);
  const { rows: [b] } = await q(`${CREATURE} WHERE c.id <> $1 ORDER BY random() LIMIT 1`, [a.id]);
  if (!b) return res.json(null);
  res.json(randomBytes(1)[0] & 1 ? [a, b] : [b, a]);
});

app.post('/api/battle', async (req, res) => {
  const ip = ipHash(req);
  limit('battle:' + ip, 240, 3_600_000);
  const { a, b, winner, voter } = req.body || {};
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a === b || (winner !== a && winner !== b)) fail(400, 'Invalid battle.');
  if (typeof voter !== 'string' || voter.length < 8 || voter.length > 64) fail(400, 'Invalid voter.');
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ins = await client.query(
      'INSERT INTO battles (a, b, winner, voter_hash) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING',
      [lo, hi, winner, sha(SALT + '|' + ip + '|' + voter)]);
    if (ins.rowCount === 0) { await client.query('ROLLBACK'); return res.json({ counted: false }); }
    const { rows } = await client.query('SELECT id, elo FROM creatures WHERE id = ANY($1) FOR UPDATE', [[lo, hi]]);
    if (rows.length !== 2) fail(404, 'No such creature.');
    const w = rows.find((r) => r.id === winner), l = rows.find((r) => r.id !== winner);
    const expected = 1 / (1 + 10 ** ((l.elo - w.elo) / 400));
    const delta = 32 * (1 - expected);
    await client.query('UPDATE creatures SET elo = elo + $2, battles = battles + 1, wins = wins + 1 WHERE id = $1', [w.id, delta]);
    await client.query('UPDATE creatures SET elo = elo - $2, battles = battles + 1 WHERE id = $1', [l.id, delta]);
    await client.query('COMMIT');
    res.json({ counted: true, delta });
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
});

app.get('/api/top', async (req, res) => {
  const [ranked, fresh, explorers] = await Promise.all([
    q(`${CREATURE} WHERE c.battles >= 5 ORDER BY c.elo DESC LIMIT 50`),
    q(`${CREATURE} ORDER BY c.id DESC LIMIT 12`),
    q(`SELECT e.name,
         (SELECT count(*) FROM creatures c WHERE c.explorer_id = e.id)::int AS creatures,
         (SELECT count(*) FROM tiles t WHERE t.first_by = e.id)::int AS tiles
       FROM explorers e ORDER BY creatures DESC, tiles DESC, e.id LIMIT 50`),
  ]);
  res.json({ ranked: ranked.rows, fresh: fresh.rows, explorers: explorers.rows.filter((e) => e.creatures || e.tiles) });
});

// The whole bestiary as open data (CC BY 4.0).
app.get('/api/export.json', async (req, res) => {
  const { rows } = await q(`${CREATURE} ORDER BY c.id`);
  res.json({ license: 'CC BY 4.0', source: 'https://mirrorkin.org', coordinates: 'Integer tile centres, x right, y down. rootU/V relative to top left. Use zoom and cx/cy/r for exact local positions.',
    creatures: rows.map(c => ({ ...c, ...projection(c), region: tileInfo(c.x,c.y).realmName })) });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// ---------- pages ----------

// Explorer keys are origin-specific. Keep browser visits on one hostname.
app.use((req, res, next) => {
  if (req.hostname === 'www.mirrorkin.org' && req.originalUrl.startsWith('/')) {
    return res.redirect(308, 'https://mirrorkin.org' + req.originalUrl);
  }
  next();
});

app.use(express.static(PUBLIC, { index: 'index.html' }));
app.get(/^\/(t\/-?\d+\/-?\d+|c\/\d+|atlas|battle|top|about|you)\/?$/, (req, res) => res.sendFile('index.html', { root: PUBLIC }));
app.use((req, res) => res.status(404).sendFile('index.html', { root: PUBLIC }));

app.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...err.extra });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong.' });
});

await migrate();
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Mirrorkin on http://localhost:${port}`));
