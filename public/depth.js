// Each letter is one base-five digit per axis. Keep the digits rather than
// rounding the viewport to one floating-point offset at extreme magnification.
export function validZoom(path) {
  return typeof path === 'string' && /^[A-Y]*$/.test(path);
}

export function deeper(path, u = .5, v = .5) {
  const cell = n => Math.max(0, Math.min(4, Math.floor(n * 5)));
  return path + String.fromCharCode(65 + cell(u) + cell(v) * 5);
}

export function focus(letter) {
  const digit = letter.charCodeAt(0) - 65;
  return { i: digit % 5, j: Math.floor(digit / 5) };
}

export function tilePath(x, y, zoom = '') {
  return '/t/' + x + '/' + y + (zoom ? '?d=' + zoom : '');
}

// Map a mark in a sub-window back onto its atlas tile.
export function onAtlas(c) {
  let { cx, cy, r } = c;
  for (let k = (c.zoom || '').length - 1; k >= 0; k--) {
    const { i, j } = focus(c.zoom[k]);
    cx = (cx + i) / 5;
    cy = (cy + j) / 5;
    r /= 5;
  }
  return { ...c, cx, cy, r };
}
