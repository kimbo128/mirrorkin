// Recursive height-field refinement. MK1 supplies the coarsest signal.
// The grid is shared at cell boundaries. Only compute the ancestor samples
// needed by the selected window (roughly 1/25 as much work at each level).
import { render, tileInfo } from './mk1.js';
import { focus, validZoom } from './depth.js';

const N = 640;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
function lattice(x, y, seed) {
  let n = Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495) ^ seed;
  n = Math.imul(n ^ n >>> 16, 0x7feb352d);
  n = Math.imul(n ^ n >>> 15, 0x846ca68b);
  return ((n ^ n >>> 16) >>> 0) / 4294967296 - .5;
}

function noise(x, y, seed) {
  const i = Math.floor(x), j = Math.floor(y);
  const u = smooth(x - i), v = smooth(y - j);
  return mix(mix(lattice(i, j, seed), lattice(i+1, j, seed), u),
    mix(lattice(i, j+1, seed), lattice(i+1, j+1, seed), u), v);
}

function folds(x, y, seed) {
  let amount = 0, gain = .56;
  for (let k = 0; k < 5; k++) {
    amount += gain * noise(x, y, seed + k);
    x *= 2; y *= 2;
    gain *= .54;
  }
  return amount;
}

let base;
function root(x, y) {
  if (base?.x === x && base.y === y) return base;
  const data = render(x, y, N);
  const values = new Float64Array(N * N);
  for (let k = 0; k < values.length; k++) {
    const p = k * 4;
    values[k] = (data[p] + data[p+1] + data[p+2]) / 765;
  }
  base = { x, y, values, left: 0, top: 0, width: N, height: N };
  return base;
}

function sample(grid, u, v) {
  const x = Math.min(grid.width-1, Math.max(0, u - grid.left));
  const y = Math.min(grid.height-1, Math.max(0, v - grid.top));
  const i = Math.floor(x), j = Math.floor(y);
  const a = j * grid.width + i, b = i+1 < grid.width ? a+1 : a;
  const dy = j+1 < grid.height ? grid.width : 0;
  const f = grid.values;
  return mix(mix(f[a], f[b], x-i), mix(f[a+dy], f[b+dy], x-i), y-j);
}

// Bounds in the parent grid including the bilinear interpolation footprint.
function parentRange(start, length, cell) {
  const lo = Math.floor((cell*N + start) / 5);
  const hi = Math.ceil((cell*N + start + length-1) / 5);
  return [lo, hi-lo+1];
}

export function surface(x, y, path, margin = 0) {
  if (!validZoom(path)) throw new Error('Invalid zoom address');
  const layers = [];
  let left = -margin, top = -margin, width = N+1+2*margin, height = width;
  for (let k = path.length-1; k >= 0; k--) {
    const {i, j} = focus(path[k]);
    layers.push({ left, top, width, height, i, j });
    [left, width] = parentRange(left, width, i);
    [top, height] = parentRange(top, height, j);
  }
  const info = tileInfo(x, y);
  let grid = root(x, y), ox = 0, oy = 0, side = 0;
  for (let d = 0; d < path.length; d++) {
    const next = layers.pop();
    const {left, top, width, height, i, j} = next;
    // Lattice offsets are integers modulo 2^32. Small fractional positions
    // stay local, even after thousands of base-five subdivisions.
    ox = (Math.imul(ox, 5) + i-2) | 0;
    oy = (Math.imul(oy, 5) + j-2) | 0;
    if (!side && i !== 2) side = i < 2 ? -1 : 1;
    const seed = info.seed ^ Math.imul(d+1, 0x9e3779b9);
    const values = next.values = new Float64Array(width * height);
    for (let row = 0; row < height; row++) {
      const v = top + row;
      for (let col = 0; col < width; col++) {
        const u = left + col;
        const inherited = sample(grid, (i*N + u)/5 - (d ? 0 : .5), (j*N + v)/5 - (d ? 0 : .5));
        const px = (side ? side * (ox + u/N - .5) : Math.abs(u/N - .5)) * 4;
        const py = (oy + v/N - .5) * 4;
        const a = folds(px, py, seed);
        const b = folds(px+8.1, py-3.7, seed ^ 0x426ad);
        const fine = folds(px + a*1.6 + inherited*.54, py + b*1.6 + inherited*.85, seed ^ 0x7f4a1);
        values[row*width + col] = .31 + (inherited - .31)*.78 + fine*.93 + a*.22;
      }
    }
    grid = next;
  }
  return grid;
}

const palettes = [
  [[2,5,20],[12,36,82],[8,109,152],[29,223,205],[220,255,235]],
  [[16,10,15],[69,36,30],[159,88,46],[237,174,87],[255,245,194]],
  [[11,4,24],[64,11,56],[172,23,67],[255,96,41],[255,240,166]],
  [[10,11,20],[33,34,54],[100,104,125],[198,188,177],[255,248,223]]
];

export function picture(x, y, size, zoom = '', margin = 0) {
  if (!zoom) return render(x, y, size);
  const grid = surface(x, y, zoom, margin);
  const span = N + 2*margin;
  const palette = palettes[tileInfo(x, y).realm];
  const rgba = new Uint8ClampedArray(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = (i+.5)*span/size - margin, v = (j+.5)*span/size - margin;
      const t = sample(grid, u, v);
      const slope = (sample(grid, u, v-1) - sample(grid, u, v+1)) * 5;
      const ridge = Math.abs(t*7 - Math.floor(t*7) - .5);
      const line = Math.max(0, 1-ridge*12);
      // Fold extreme heights back into the palette instead of clipping
      // entire deep windows to a single flat shadow or highlight.
      const tone = (t-.31)*.8 + .2;
      const core = .04 + 1.6*Math.abs(tone - Math.floor(tone + .5));
      const edge = Math.abs(slope) / (.22 + Math.abs(slope));
      const light = core + .25*line*line + .2*slope/(.22+Math.abs(slope)) + .12*edge;
      const k = Math.max(0, Math.min(4, light*4));
      const band = Math.min(3, Math.floor(k));
      const p = (j*size+i)*4;
      for (let c = 0; c < 3; c++) rgba[p+c] = mix(palette[band][c], palette[band+1][c], k-band);
      rgba[p+3] = 255;
    }
  }
  return rgba;
}
