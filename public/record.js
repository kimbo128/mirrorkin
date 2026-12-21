import { tileInfo } from './mk1.js';

export function cropOf(c) {
  const s = Math.min(0.5, Math.max(0.14, c.r * 1.8));
  return [Math.min(1 - 2*s, Math.max(0, c.cx - s)), Math.min(1 - 2*s, Math.max(0, c.cy - s)), 2*s];
}

export async function imageRecord(c, pixels) {
  const { x, y, gen, seed, realmName } = tileInfo(c.x, c.y);
  const size = c.id ? 1536 : 1024;
  if (pixels.byteLength !== size * size * 4) throw new Error('Unexpected resolution');
  const hash = await crypto.subtle.digest('SHA-256', pixels);
  const sha256 = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
  const record = { gen, x, y, seed, realmName, size, format: 'RGBA8, row-major from top left', sha256 };
  if (c.zoom) { record.gen = 'MK2'; record.zoom = c.zoom; }
  if (c.id) {
    const [left, top, side] = cropOf(c);
    record.creature = { id: c.id, name: c.name, cx: c.cx, cy: c.cy, r: c.r };
    record.crop = { left, top, side, units: 'fraction of tile from top left' };
  }
  return record;
}
