// Renders tiles in Web Workers and keeps the results in a small cache.

const POOL = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
const workers = [];
const idle = [];
const queue = [];              // jobs waiting for a worker: { key, x, y, size, resolve[] }
const jobs = new Map();        // key -> job (queued or running)
const cache = new Map();       // key -> canvas (insertion order = age)
// Bound RGBA storage as well as tile count. Full portraits are much larger
// than map previews, especially during long sessions.
const MAX_PIXELS = 32 * 1024 * 1024;
let pixels = 0;
let nextId = 0;
const running = new Map();     // id -> job
const listeners = new Set();

for (let i = 0; i < POOL; i++) {
  const w = new Worker('/worker.js', { type: 'module' });
  w.onmessage = (e) => {
    const job = running.get(e.data.id);
    running.delete(e.data.id);
    jobs.delete(job.key);
    const c = document.createElement('canvas');
    c.width = c.height = job.size;
    c.getContext('2d').putImageData(new ImageData(e.data.data, job.size, job.size), 0, 0);
    cache.set(job.key, c);
    pixels += job.size * job.size;
    while (pixels > MAX_PIXELS) {
      const [key, oldest] = cache.entries().next().value;
      pixels -= oldest.width * oldest.height;
      cache.delete(key);
    }
    job.resolve.forEach((r) => r(c));
    listeners.forEach((f) => f(job));
    idle.push(w);
    pump();
  };
  workers.push(w);
  idle.push(w);
}

function pump() {
  while (idle.length && queue.length) {
    const job = queue.shift();
    const w = idle.pop();
    const id = nextId++;
    running.set(id, job);
    w.postMessage({ id, x: job.x, y: job.y, size: job.size, zoom: job.zoom, margin: job.margin });
  }
}

const keyOf = (x, y, size, zoom = '') => `${zoom}:${x},${y},${size}`;

/** Cached canvas or null; starts rendering if needed. Listeners hear when it is ready. */
export function peek(x, y, size) {
  const key = keyOf(x, y, size);
  const c = cache.get(key);
  if (c) {
    cache.delete(key);
    cache.set(key, c);
    return c;
  }
  if (!jobs.has(key)) {
    const job = { key, x, y, size, resolve: [] };
    jobs.set(key, job);
    queue.push(job);
    pump();
  }
  // Keep the previous detail level visible while zooming or focusing.
  for (const px of [768, 384, 192, 96]) {
    const fallback = cache.get(keyOf(x, y, px));
    if (fallback) return fallback;
  }
  return null;
}

/** Promise of a rendered tile, ahead of everything queued. */
export function tile(x, y, size, zoom = '', margin = 0) {
  const key = keyOf(x, y, size, margin ? margin + ':' + zoom : zoom);
  const c = cache.get(key);
  if (c) return Promise.resolve(c);
  return new Promise((resolve) => {
    let job = jobs.get(key);
    if (!job) {
      job = { key, x, y, size, zoom, margin, resolve: [] };
      jobs.set(key, job);
    } else {
      const i = queue.indexOf(job);
      if (i >= 0) queue.splice(i, 1);
    }
    job.resolve.push(resolve);
    if (![...running.values()].includes(job)) queue.unshift(job);
    pump();
  });
}

/** Drops queued jobs nobody waits for, unless keep(job) says otherwise. */
export function prune(keep) {
  for (let i = queue.length - 1; i >= 0; i--) {
    const job = queue[i];
    if (!job.resolve.length && !keep(job)) { queue.splice(i, 1); jobs.delete(job.key); }
  }
}

export function onReady(f) { listeners.add(f); return () => listeners.delete(f); }
