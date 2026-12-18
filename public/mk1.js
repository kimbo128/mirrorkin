// Mirrorkin generator MK1.
//
// The world is an endless grid of tiles. Tile (x, y) is a mirrored image computed
// from nothing but its coordinates, so every address always shows the same picture.
//
// MK1 is frozen: never change its output. New worlds get a new generator (MK2, ...).
//
// To stay identical in every browser and in Node, this file uses only
// + - * /, comparisons, Math.floor, Math.abs, Math.min/max, Math.imul and bit operations.
// (Math.sin, Math.exp, Math.pow, Math.sqrt and ** may differ between engines.)

export const GEN = 'MK1';
export const LIMIT = Number.MAX_SAFE_INTEGER; // |x|, |y| <= 2^53 - 1

export const REALMS = [
  { key: 'abyss', name: 'Abyssal Drift' },
  { key: 'stone', name: 'Stone Reach' },
  { key: 'ember', name: 'Ember Nebula' },
  { key: 'ink', name: 'Ink Marsh' },
];

export function validCoord(n) {
  return Number.isSafeInteger(n);
}

// ---------- hashing ----------

const U32 = 4294967296;

function mix(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

// Hash of two safe integers (any sign, up to 2^53).
function hashXY(x, y, salt) {
  const xh = Math.floor(x / U32), yh = Math.floor(y / U32);
  const xl = x - xh * U32, yl = y - yh * U32;
  let h = mix(salt ^ 0x9e3779b9);
  h = mix(h ^ (xl >>> 0));
  h = mix(h ^ (xh | 0));
  h = mix(h ^ (yl >>> 0));
  h = mix(h ^ (yh | 0));
  return h;
}

// Hash of two small lattice integers, as a number in [0, 1).
function lat(i, j, seed) {
  const h = mix(mix(seed ^ Math.imul(i | 0, 0x27d4eb2d)) ^ Math.imul(j | 0, 0x165667b1));
  return h / U32;
}

// ---------- noise ----------

function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
function lerp(a, b, t) { return a + (b - a) * t; }
function clamp01(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }
function smooth(a, b, t) { t = clamp01((t - a) / (b - a)); return t * t * (3 - 2 * t); }

function noise(px, py, seed) {
  const ix = Math.floor(px), iy = Math.floor(py);
  const ux = fade(px - ix), uy = fade(py - iy);
  return lerp(
    lerp(lat(ix, iy, seed), lat(ix + 1, iy, seed), ux),
    lerp(lat(ix, iy + 1, seed), lat(ix + 1, iy + 1, seed), ux),
    uy);
}

function fbm(px, py, seed) {
  let v = 0, a = 0.5;
  for (let o = 0; o < 5; o++) {
    v += a * noise(px, py, seed);
    const nx = 0.8 * px + 0.6 * py, ny = -0.6 * px + 0.8 * py;
    px = nx * 2.03 + 11.7;
    py = ny * 2.03 + 11.7;
    a *= 0.5;
  }
  return v / 0.96875;
}

// Domain-warped fbm: the shapes the creatures hide in.
function field(px, py, seed, warp) {
  const qx = fbm(px, py, seed), qy = fbm(px + 5.2, py + 1.3, seed);
  const rx = fbm(px + warp * qx + 1.7, py + warp * qy + 9.2, seed);
  const ry = fbm(px + warp * qx + 8.3, py + warp * qy + 2.8, seed);
  return fbm(px + warp * rx, py + warp * ry, seed);
}

// Smooth noise over the tile grid, so neighbouring tiles share a realm.
function regionNoise(x, y, cell, salt) {
  const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
  const fx = fade((x - cx * cell + 0.5) / cell), fy = fade((y - cy * cell + 0.5) / cell);
  const v = (i, j) => hashXY(cx + i, cy + j, salt) / U32;
  return lerp(lerp(v(0, 0), v(1, 0), fx), lerp(v(0, 1), v(1, 1), fx), fy);
}

// ---------- tiles ----------

export function tileInfo(x, y) {
  const r = 0.7 * regionNoise(x, y, 9, 11) + 0.3 * regionNoise(x, y, 3, 12);
  const realm = r < 0.385 ? 0 : r < 0.5 ? 1 : r < 0.615 ? 2 : 3;
  return {
    gen: GEN,
    x, y,
    seed: hashXY(x, y, 1),
    realm,
    realmName: REALMS[realm].name,
    tint: regionNoise(x, y, 5, 13),
    warp: 2.0 + 1.2 * regionNoise(x, y, 7, 14),
    scale: 1.1 + 0.5 * (hashXY(x, y, 15) / U32),
  };
}

// Palettes: [stop, r, g, b] with channels 0..1. Two per realm, mixed by the tile's tint.
const PAL = [
  [[[0, .00, .02, .07], [.45, .02, .18, .30], [.8, .05, .42, .52], [1, .55, .95, .90]],
   [[0, .02, .00, .06], [.45, .12, .05, .30], [.8, .20, .30, .60], [1, .70, .85, 1.0]]],
  [[[0, .10, .07, .06], [.35, .38, .27, .20], [.7, .72, .60, .46], [1, .96, .90, .78]],
   [[0, .05, .07, .09], [.35, .22, .30, .33], [.7, .55, .62, .60], [1, .90, .93, .88]]],
  [[[0, .02, .01, .05], [.35, .25, .05, .25], [.7, .85, .35, .25], [1, 1.0, .85, .55]],
   [[0, .01, .02, .06], [.35, .08, .15, .40], [.7, .55, .35, .75], [1, .95, .80, 1.0]]],
  [[[0, .94, .92, .87], [1, .06, .05, .08]],
   [[0, .95, .90, .80], [1, .20, .06, .06]]],
];

function palette(stops, t, out) {
  t = clamp01(t);
  let i = 0;
  while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
  const a = stops[i], b = stops[i + 1];
  const k = (t - a[0]) / (b[0] - a[0]);
  out[0] = lerp(a[1], b[1], k); out[1] = lerp(a[2], b[2], k); out[2] = lerp(a[3], b[3], k);
}

function tri(t) { t -= Math.floor(t); return t < 0.5 ? 4 * t - 1 : 3 - 4 * t; }

// Renders tile (x, y) as size x size RGBA pixels. Same address, same pixels, at any size.
export function render(x, y, size) {
  const info = tileInfo(x, y);
  const { seed, realm, tint, warp, scale } = info;
  const half = size >> 1;            // size is even; columns 0..half-1 are computed
  const W = half + 1;                // one extra column for the gradient at the seam
  const f = new Float64Array(W * size);
  const inv = 1 / size;

  // 1. the field for the left half (mirror coordinate px = 0 at the seam, 1 at the edge)
  for (let j = 0; j < size; j++) {
    const py = ((j + 0.5) * inv - 0.5) * 2 * scale;
    for (let i = 0; i < W; i++) {
      const px = (0.5 - (i + 0.5) * inv) * 2;
      f[j * W + i] = field(Math.abs(px) * scale, py, seed, warp);
    }
  }

  // 2. shading
  const pal = PAL[realm], c0 = [0, 0, 0], c1 = [0, 0, 0];
  const data = new Uint8ClampedArray(size * size * 4);
  const d = size / 2; // gradient scale: field change per unit of mirror coordinate
  for (let j = 0; j < size; j++) {
    const v = (j + 0.5) * inv;
    for (let i = 0; i < half; i++) {
      const u = (i + 0.5) * inv;
      const fv = f[j * W + i];
      let r, g, b;

      if (realm === 1) { // Stone Reach: lit relief
        const il = i > 0 ? i - 1 : i;
        const gx = (f[j * W + i + 1] - f[j * W + il]) * d / (i + 1 - il);
        const jl = j > 0 ? j - 1 : j, jh = j < size - 1 ? j + 1 : j;
        const gy = (f[jh * W + i] - f[jl * W + i]) * d / (jh - jl);
        let light = clamp01(0.62 + 0.09 * (gx * 0.6 - gy * 0.8));
        let spec = light - 0.82; spec = spec > 0 ? spec * 5 : 0; spec *= spec; spec *= spec;
        const band = 0.82 + 0.18 * tri(fv * 7.3);
        palette(pal[0], fv * 1.25 - 0.1, c0); palette(pal[1], fv * 1.25 - 0.1, c1);
        const k = (0.55 + 0.9 * light) * band;
        r = lerp(c0[0], c1[0], tint) * k + spec * 0.5;
        g = lerp(c0[1], c1[1], tint) * k + spec * 0.5;
        b = lerp(c0[2], c1[2], tint) * k + spec * 0.5;
      } else if (realm === 2) { // Ember Nebula: glowing gas and stars
        const t = fv * 1.15;
        palette(pal[0], t, c0); palette(pal[1], t, c1);
        const k = smooth(0.2, 0.78, fv);
        let core = 1 - Math.abs(u - 0.5) * 4.5; core = core > 0 ? core * core * (0.4 + 0.6 * fv) : 0;
        r = lerp(c0[0], c1[0], tint) * k + core * 0.55;
        g = lerp(c0[1], c1[1], tint) * k + core * 0.44;
        b = lerp(c0[2], c1[2], tint) * k + core * 0.28;
        const gx = Math.abs(u - 0.5) * 140, gy = v * 140;
        const sx = Math.floor(gx), sy = Math.floor(gy);
        if (lat(sx, sy, seed ^ 0x51) > 0.994) {
          const dx = gx - sx - 0.5, dy = gy - sy - 0.5;
          const s = clamp01(1 - (dx * dx + dy * dy) * 8);
          r += s * 0.9; g += s * 0.95; b += s;
        }
      } else if (realm === 3) { // Ink Marsh: ink blots on paper
        const px = Math.abs(0.5 - u) * 2, py = (v - 0.5) * 2;
        const t = smooth(0.47, 0.52, fv + 0.05 * (noise(px * 24, py * 24, seed ^ 0x77) - 0.5));
        palette(tint < 0.5 ? pal[0] : pal[1], t, c0);
        const grain = 0.04 * lat(Math.floor(px * 300), Math.floor(py * 300), seed ^ 0x99);
        r = c0[0] - grain; g = c0[1] - grain; b = c0[2] - grain;
      } else { // Abyssal Drift: ridges of light, drifting lights
        let ridge = 1 - Math.abs(2 * fv - 1);
        ridge *= ridge; ridge *= ridge; ridge *= ridge;
        palette(pal[0], smooth(0.2, 0.8, fv), c0); palette(pal[1], smooth(0.2, 0.8, fv), c1);
        r = lerp(c0[0], c1[0], tint) * 0.6 + 0.15 * ridge;
        g = lerp(c0[1], c1[1], tint) * 0.6 + 0.95 * ridge;
        b = lerp(c0[2], c1[2], tint) * 0.6 + 0.9 * ridge;
        const gx = Math.abs(u - 0.5) * 14, gy = v * 14;
        const cx = Math.floor(gx), cy = Math.floor(gy), hh = lat(cx, cy, seed ^ 0x33);
        if (hh > 0.55) {
          const ox = lat(cx, cy, seed ^ 0x34) - 0.5, oy = lat(cx, cy, seed ^ 0x35) - 0.5;
          const dx = gx - cx - 0.5 - ox * 0.5, dy = gy - cy - 0.5 - oy * 0.5;
          const s = smooth(0.012 + 0.006 * hh, 0.0016, dx * dx + dy * dy) * 0.5;
          r += s * lerp(0.9, 0.3, hh); g += s * lerp(0.6, 0.9, hh); b += s * lerp(0.2, 1.0, hh);
        }
      }

      // vignette
      const du = u - 0.5, dv = v - 0.5;
      const vig = 1 - 0.7 * (du * du + dv * dv);
      const o1 = (j * size + i) * 4, o2 = (j * size + (size - 1 - i)) * 4;
      data[o1] = data[o2] = r * vig * 255;
      data[o1 + 1] = data[o2 + 1] = g * vig * 255;
      data[o1 + 2] = data[o2 + 2] = b * vig * 255;
      data[o1 + 3] = data[o2 + 3] = 255;
    }
  }
  return data;
}
