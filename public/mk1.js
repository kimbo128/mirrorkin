// Mirrorkin generator MK1.
//
// The world is an endless grid of tiles. Tile (x, y) is a mirrored image computed
// from nothing but its coordinates, so every address always shows the same picture.
//
// Pre-launch revision. Once launched, new worlds get a new generator (MK2, ...).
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

// A shared exposure for all resolutions of this address. A fixed sampling grid
// keeps even a small thumbnail faithful to the full-size plate.
function exposure(seed, scale, warp) {
  let sum = 0, squares = 0;
  for (let j = -4; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      const v = field((i + .5) * scale / 4, (j + .5) * scale / 4, seed, warp);
      sum += v;
      squares += v * v;
    }
  }
  const mean = sum / 32;
  return { mean, gain: 2.7 / (.65 + 25 * (squares / 32 - mean * mean)) };
}

// From shadow through body colour to the brightest edges.
const pigments = [
  [[2, 6, 19], [10, 35, 77], [8, 111, 145], [29, 218, 203], [212, 255, 230]],
  [[15, 11, 13], [64, 38, 27], [157, 89, 46], [231, 170, 87], [255, 240, 183]],
  [[10, 4, 22], [58, 13, 57], [167, 28, 66], [253, 91, 42], [255, 228, 147]],
  [[10, 11, 17], [27, 33, 44], [96, 103, 111], [192, 185, 168], [255, 245, 214]],
];

function ridge(t) {
  return 1 - 2 * Math.abs(t - Math.floor(t) - .5);
}

export function render(x, y, size) {
  const { seed, realm, tint, warp, scale } = tileInfo(x, y);
  const { mean, gain } = exposure(seed, scale, warp);
  const half = size >> 1;
  const f = new Float64Array(half * size);
  const data = new Uint8ClampedArray(size * size * 4);
  const pal = pigments[realm];
  const variation = seed / U32;
  const frequency = 5 + variation * 5;

  for (let j = 0; j < size; j++) {
    const v = (2 * j + 1) / size - 1;
    for (let i = 0; i < half; i++) {
      const u = 1 - (2 * i + 1) / size;
      const value = field(u * scale, v * scale, seed, warp);
      f[j * half + i] = .5 + (value - mean) * gain;
    }
  }

  for (let j = 0; j < size; j++) {
    const v = (2 * j + 1) / size - 1;
    for (let i = 0; i < half; i++) {
      const u = 1 - (2 * i + 1) / size;
      const p = j * half + i;
      const t = f[p];
      const radius = u * u + v * v;
      const falloff = 1 - smooth(.32, 1.36, radius);
      const grain = lat(i, j, seed ^ 0x99) - .5;
      const line = ridge(t * frequency);
      const rim = smooth(.79, 1, line);
      const gx = (f[i ? p - 1 : p] - t) * size;
      const gy = (f[j ? p - half : p] - t) * size;
      const slope = (gy - .45 * gx) / (9 + Math.abs(gx) + Math.abs(gy));
      let light;

      if (realm === 0) {
        // Translucent membranes with bioluminescent threads.
        const veil = smooth(.48, .04, Math.abs(t - .49));
        light = .05 + veil * (.33 + line * .18 + rim * .25 + slope * .22);
        light += .29 * smooth(.1, 0, Math.abs(t - .55));
      } else if (realm === 1) {
        // Strata cut across lit relief, with narrow veins of gold.
        const stone = smooth(.02, .91, t);
        light = .09 + stone * (.52 + slope * .62) + .08 * line;
        light += rim * (.14 + .25 * stone) + .18 * smooth(.36, .82, slope);
      } else if (realm === 2) {
        // Dark dust against a hot cloud, illuminated along the folds.
        const gas = smooth(.12, 1.05, t);
        light = .05 + gas * .76 + smooth(.18, .01, Math.abs(t - .68)) * .22;
        light += (.15 * line + .14 * rim + slope * .22) * smooth(.15, .55, t);
      } else {
        // Dry ink, broken hatching and pools of pale pigment.
        const wash = smooth(.29, .76, t);
        const hatch = ridge((v + u * .45 + t * .14) * 86);
        light = .04 + .78 * wash + .16 * rim + .08 * slope;
        light += (hatch - .5) * .27 * wash + .36 * smooth(.04, 0, Math.abs(t - .48));
      }

      light = light * (.12 + .88 * falloff) + grain * .054;
      const k = clamp01(light) * 4;
      const band = Math.min(3, Math.floor(k));
      const lo = pal[band], hi = pal[band + 1];
      const a = (j * size + i) * 4, b = (j * size + size - 1 - i) * 4;
      const shift = (tint + variation - 1) * light * (1 - clamp01(light));
      data[a] = data[b] = lerp(lo[0], hi[0], k - band) + shift * 90;
      data[a + 1] = data[b + 1] = lerp(lo[1], hi[1], k - band) - shift * 52;
      data[a + 2] = data[b + 2] = lerp(lo[2], hi[2], k - band) + shift * 155;
      data[a + 3] = data[b + 3] = 255;
    }
  }
  return data;
}
