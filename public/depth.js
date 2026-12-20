import { tileInfo } from './mk1.js';

// Each of 25 focal points opens a repeatable path through one realm.
// Keep this separate from MK1 so existing portraits never change.
export function deeper(x, y, u = .5, v = .5) {
  const cell = f => Math.min(4, Math.max(0, Math.floor(f * 5)));
  const i = cell(u), j = cell(v);
  const { seed, realm } = tileInfo(x, y);
  let state = seed ^ Math.imul(i + 5 * j + 1, 0x9e3779b9);
  let other = y ^ Math.imul(x, 0x85ebca6b);
  function next() {
    state = Math.imul(state, 1664525) + 1013904223 | 0;
    return state;
  }
  for (;;) {
    other = Math.imul(other ^ other >>> 16, 0x7feb352d) + 1 | 0;
    const a = next(), b = next() ^ other;
    if ((a !== x || b !== y) && tileInfo(a, b).realm === realm)
      return { x: a, y: b, u: (i + .5) / 5, v: (j + .5) / 5 };
  }
}
