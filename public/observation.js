import { focus, onAtlas } from './depth.js';

export const accession = id => 'MK-' + String(id).padStart(6, '0');

// Compare in the shallower window's units. Subtract digits before scaling
// so even neighbouring windows thousands of steps down remain distinct.
export function matches(a, b) {
  if (a.x !== b.x || a.y !== b.y) return false;
  const p = a.zoom || '', q = b.zoom || '';
  if (p.length > q.length) return matches(b, a);
  if (q.length - p.length > 2) return false; // radius range .02–.5
  const local = onAtlas({ ...b, zoom: q.slice(p.length) });
  const tolerance = .6 * Math.max(a.r, local.r);
  if (Math.abs(a.r - local.r) >= tolerance) return false;
  for (const reflect of [false, true]) {
    let dx = 0, dy = 0;
    for (let k = 0; k < p.length; k++) {
      const u = focus(p[k]), v = focus(q[k]);
      dx = dx * 5 + u.i - (reflect ? 4 - v.i : v.i);
      dy = dy * 5 + u.j - v.j;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) break;
    }
    if (Math.hypot(dx + a.cx - (reflect ? 1 - local.cx : local.cx), dy + a.cy - local.cy) < tolerance) return true;
  }
  return false;
}

export function projection(c) {
  const { cx, cy, r } = onAtlas(c);
  return { accession: accession(c.id), depth: (c.zoom || '').length, rootU: cx, rootV: cy, rootRadius: r };
}
