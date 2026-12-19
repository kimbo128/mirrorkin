import { h, api, fmt, address, go } from '../app.js';
import { peek, prune, onReady } from '../painter.js';
import { tileInfo, validCoord, LIMIT } from '../mk1.js';

const ZOOMS = [24, 38, 62, 96, 152, 238, 360, 512];
const COLORS = ['#44dece', '#f0bc70', '#ff7551', '#c7c1ef'];
const clamp = (n) => Math.max(-LIMIT, Math.min(n, LIMIT));
const tau = 2 * Math.PI;

// Keep the centre as integer coordinates plus small offsets. Adding half a
// tile directly to a large address would lose precision near the world limit.
export default function atlas(view) {
  const qs = new URLSearchParams(location.search);
  const coord = (key) => validCoord(+qs.get(key)) ? +qs.get(key) : 0;
  let x = coord('x'), y = coord('y'), dx = 0, dy = 0;
  let z = qs.has('z') && ZOOMS[coord('z')] ? coord('z') : 5;
  if (!qs.has('x') && !qs.has('y')) { x = 3; y = -5; }
  let scale = ZOOMS[z], W = 0, H = 0, alive = true, queued = false;
  let anchor = [0, 0];
  let hover = null, nodes = [], explored = new Set(), creatures = new Map();

  const canvas = h('canvas', { tabindex: 0, 'aria-label': 'Atlas. Drag or use arrow keys to travel. Zoom with + and −. Enter opens the central tile.' });
  const g = canvas.getContext('2d');
  const title = h('strong');
  const coords = h('span', { class: 'addr' });
  const enter = h('a', { class: 'btn primary', 'data-nav': true }, 'Open tile ↗');
  const stats = h('div', { class: 'counts' });
  const input = h('input', { placeholder: 'x, y', 'aria-label': 'Tile coordinates', required: true });
  input.oninput = () => input.setCustomValidity('');
  const button = (label, onclick, text = label) => h('button', { class: 'btn', onclick, title: label, 'aria-label': label }, text);
  const search = h('dialog', { 'aria-label': 'Find a tile' },
    h('h2', {}, 'Find a tile'),
    h('form', { onsubmit: goTo }, h('label', {}, 'Coordinates', input),
      h('div', { class: 'row below' }, h('button', { class: 'btn primary' }, 'Go to tile'),
        h('button', { type: 'button', class: 'btn', onclick: () => search.close() }, 'Cancel'))));
  const guide = h('dialog', { 'aria-label': 'Atlas guide' },
    h('h2', {}, 'Reading the atlas'),
    h('p', {}, 'Drag to travel. Scroll or pinch to zoom. Select a picture to enter its tile and mark a creature.'),
    h('p', {}, 'Use the arrow keys to travel, + and − to zoom, and Enter to open the central tile.'),
    h('p', {}, 'Each colour marks a realm. A fine halo marks a visit. Orange rings show creatures.'),
    stats, button('Close', () => guide.close()));
  const minus = button('Zoom out', () => zoom(-1), '−');
  const plus = button('Zoom in', () => zoom(1), '+');
  const random = button('Random expedition', expedition, 'Random');
  random.classList.add('dice');
  view.append(h('section', { class: 'atlas' },
    canvas, guide, search,
    h('div', { class: 'chart-head' },
      h('h1', {}, 'The Atlas'), button('Atlas guide', () => guide.showModal(), '?'),
      h('div', { class: 'travel' },
        button('Find coordinates', () => search.showModal(), '⌖'),
        button('Origin', () => jump(0, 0)), random)),
    h('div', { class: 'magnify' }, plus, minus),
    h('div', { class: 'location' }, h('div', {}, title, coords), enter),
    h('div', { class: 'instructions' }, 'Drag to move · ', matchMedia('(pointer: coarse)').matches ? 'Pinch' : 'Scroll', ' to zoom')));

  api('/stats').then((s) => stats.append(
    ...['tiles', 'creatures', 'explorers', 'battles'].map(key => h('span', {}, fmt(s[key]), ' ', key))
  )).catch(() => stats.remove());

  function draw() {
    if (queued || !alive) return;
    queued = true;
    requestAnimationFrame(paint);
  }

  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function circle(cx, cy, r) {
    g.beginPath();
    g.arc(cx, cy, r, 0, tau);
  }

  // A faint fixed star field, behind the navigable constellation.
  const stars = document.createElement('canvas');
  stars.width = stars.height = 512;
  const sky = stars.getContext('2d');
  for (let i = 0; i < 530; i++) {
    const v = Math.random();
    sky.fillStyle = 'rgba(214,210,185,' + (.09 + v * .43) + ')';
    sky.fillRect(Math.random() * 512, Math.random() * 512, v + .5, v + .5);
  }
  const dust = g.createPattern(stars, 'repeat');

  function marker(n) {
    const r = n.r + 7;
    g.save();
    g.translate(n.sx, n.sy);
    g.strokeStyle = '#fe9b62';
    g.lineWidth = 1.3;
    circle(0, 0, r);
    g.stroke();
    if (r > 40) {
      g.strokeStyle = '#ffb88080';
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i < 96; i++) {
        g.moveTo(0, r + 3);
        g.lineTo(0, r + (i % 8 ? 5 : 10));
        g.rotate(tau / 96);
      }
      g.stroke();
      g.fillStyle = '#ff995f';
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(0, r - 3); g.lineTo(4, r + 5); g.lineTo(0, r + 14); g.lineTo(-4, r + 5);
        g.fill();
        g.rotate(tau / 4);
      }
    }
    g.restore();
  }

  function specimen(n, overview, focus) {
    const { sx, sy, r, info, key } = n;
    const color = COLORS[info.realm];
    const visited = explored.has(key);
    const img = overview ? null : peek(info.x, info.y, focus ? 384 : scale > 130 ? 192 : 96);
    const halo = g.createRadialGradient(sx, sy, 0, sx, sy, r * (overview ? 4 : 1.55));
    halo.addColorStop(0, color + (focus ? '66' : '38'));
    halo.addColorStop(1, color + '00');
    g.fillStyle = halo;
    const extent = r * (overview ? 4 : 1.55);
    g.fillRect(sx - extent, sy - extent, extent * 2, extent * 2);
    circle(sx, sy, r);
    if (img) {
      g.save();
      g.clip();
      g.globalAlpha = focus || visited ? 1 : .86;
      g.drawImage(img, sx - r, sy - r, 2 * r, 2 * r);
      g.restore();
    } else {
      g.fillStyle = color + (overview ? 'ef' : '22');
      g.fill();
    }
    if (!overview || visited) {
      g.strokeStyle = color + (visited ? 'de' : '59');
      g.lineWidth = visited ? 1.6 : 1;
      circle(sx, sy, r + (visited ? 3 : 0));
      g.stroke();
    }
    if (focus) marker(n);
    const list = creatures.get(key);
    if (!list) return;
    g.lineWidth = 2;
    g.strokeStyle = '#ff8647';
    for (const c of list) {
      circle(sx + (c.cx * 2 - 1) * r, sy + (c.cy * 2 - 1) * r, Math.max(4, c.r * 2 * r));
      g.stroke();
    }
  }

  function nearest(mx, my) {
    let best = null, distance = Infinity;
    for (const n of nodes) {
      const d = Math.hypot(n.sx - mx, n.sy - my);
      if (d < distance && d <= Math.max(n.r + 12, scale * .42)) {
        best = n;
        distance = d;
      }
    }
    return best;
  }

  function paint() {
    queued = false;
    if (!alive || !W || !H) return;
    const remaining = ZOOMS[z] - scale;
    if (remaining) {
      const previous = scale;
      scale += Math.abs(remaining) < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches ? remaining : remaining * .33;
      const delta = 1 / previous - 1 / scale;
      pan(anchor[0] * delta, anchor[1] * delta);
    }
    const cols = Math.ceil(W / (2 * scale) + .5), rows = Math.ceil(H / (2 * scale) + .5);
    const overview = scale < 70 || (2 * cols + 1) * (2 * rows + 1) > 700;
    g.fillStyle = '#080c10';
    g.fillRect(0, 0, W, H);
    g.fillStyle = dust;
    g.fillRect(0, 0, W, H);
    nodes = [];
    let center;
    g.beginPath();
    for (let j = -rows; j <= rows; j++) {
      let previous;
      for (let i = -cols; i <= cols; i++) {
        if (!validCoord(x + i) || !validCoord(y + j)) continue;
        const info = tileInfo(x + i, y + j);
        const seed = info.seed;
        const sx = W / 2 + (i - dx + ((seed & 255) - 128) / 1024) * scale;
        const sy = H / 2 + (j - dy + (((seed >> 8) & 255) - 128) / 1024) * scale;
        const r = overview ? 1.6 + (seed % 4) * .65 : scale * (.22 + (seed >>> 24) / 2200);
        const n = { sx, sy, r, info, key: info.x + ',' + info.y };
        if (!i && !j) center = n;
        if (previous && previous.info.realm === info.realm) {
          g.moveTo(previous.sx, previous.sy);
          g.lineTo(sx, sy);
        }
        const above = nodes[nodes.length - (2 * cols + 1)];
        if (above && above.info.x === info.x && (seed % 3 || previous?.info.realm !== info.realm)) {
          g.moveTo(above.sx, above.sy);
          g.lineTo(sx, sy);
        }
        previous = n;
        nodes.push(n);
      }
    }
    g.strokeStyle = '#c8bb9638';
    g.lineWidth = 1;
    g.stroke();
    const pointed = hover && nearest(...hover);
    const active = pointed || center;
    if (!overview) active.r = Math.min(scale * .44, Math.min(W, H) * .30);
    canvas.classList.toggle('point', !!pointed);
    if (!overview) {
      const distance = n => Math.abs(n.sx - W / 2) + Math.abs(n.sy - H / 2);
      nodes.sort((a, b) => distance(a) - distance(b));
    }
    const visible = new Set();
    for (const n of nodes) {
      if (n.sx + n.r < 0 || n.sx - n.r > W || n.sy + n.r < 0 || n.sy - n.r > H) continue;
      visible.add(n.key);
      specimen(n, overview, n === active);
    }
    prune(job => !overview && visible.has(job.x + ',' + job.y));
    if (pointed && pointed !== center) {
      g.fillStyle = '#fff4dc';
      g.textAlign = 'center';
      g.font = '14px Consolas, monospace';
      g.shadowColor = '#000';
      g.shadowBlur = 4;
      g.fillText(address(pointed.info.x, pointed.info.y), pointed.sx, pointed.sy + pointed.r + 36);
      g.shadowBlur = 0;
    }
    if (title.dataset.key !== center.key) {
      title.dataset.key = center.key;
      title.textContent = center.info.realmName;
      coords.textContent = address(center.info.x, center.info.y);
    }
    // The button always opens the central tile, even when moving off a preview.
    enter.href = '/t/' + x + '/' + y;
    minus.disabled = z === 0;
    plus.disabled = z === ZOOMS.length - 1;
    if (scale === ZOOMS[z]) settle(cols, rows);
  }

  let timer, lastPosition;
  function settle(cols, rows) {
    const position = [x, y, z, cols, rows].join(',');
    if (lastPosition === position) return;
    lastPosition = position;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      history.replaceState(null, '', `/atlas?x=${x}&y=${y}&z=${z}`);
      const found = new Set(), entries = new Map();
      try {
        for (let a = -cols; a <= cols; a += 101) {
          for (let b = -rows; b <= rows; b += 101) {
            const x0 = clamp(x + a), x1 = clamp(x + Math.min(a + 100, cols));
            const y0 = clamp(y + b), y1 = clamp(y + Math.min(b + 100, rows));
            const area = await api(`/area?x0=${x0}&x1=${x1}&y0=${y0}&y1=${y1}`);
            if (!alive || lastPosition !== position) return;
            for (const [tx, ty] of area.tiles) found.add(tx + ',' + ty);
            for (const c of area.creatures) {
              const key = c.x + ',' + c.y;
              if (!entries.has(key)) entries.set(key, []);
              entries.get(key).push(c);
            }
          }
        }
        explored = found;
        creatures = entries;
        draw();
      } catch { /* Generated imagery remains navigable offline. */ }
    }, 220);
  }

  function pan(ax, ay) {
    dx += ax; dy += ay;
    const ix = Math.round(dx), iy = Math.round(dy);
    x = clamp(x + ix); y = clamp(y + iy);
    dx -= ix; dy -= iy;
    hover = null;
    draw();
  }

  function zoom(step, mx = W / 2, my = H / 2) {
    z = Math.max(0, Math.min(ZOOMS.length - 1, z + step));
    anchor = [mx - W / 2, my - H / 2];
    draw();
  }

  function jump(tx, ty) {
    scale = ZOOMS[z];
    x = tx; y = ty; dx = dy = 0;
    hover = null;
    draw();
  }

  function expedition() {
    const far = () => Math.round((Math.random() * 2 - 1) * 10 ** (2 + Math.random() * 10));
    jump(far(), far());
  }

  function goTo(e) {
    e.preventDefault();
    const values = input.value.trim().replace(/^mk1/i, '').replace(/[−–]/g, '-')
      .replace(/[\u2009']/g, '').split(/[ ,·]+/).filter(Boolean);
    if (values.length !== 2 || values.some(v => !/^-?\d+$/.test(v) || !validCoord(+v))) {
      input.setCustomValidity('Enter two whole numbers, like 12, -40');
      input.reportValidity();
      return;
    }
    search.close();
    jump(+values[0], +values[1]);
    canvas.focus();
  }

  const points = new Map();
  let drag, pinch;
  const position = (e) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  function distance() {
    const [a, b] = points.values();
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (points.size >= 2) return;
    canvas.setPointerCapture(e.pointerId);
    const pos = position(e);
    points.set(e.pointerId, pos);
    if (points.size === 2) {
      pinch = distance();
      drag = null;
    } else drag = { pos, moved: 0 };
  });
  canvas.addEventListener('pointermove', (e) => {
    const pos = position(e);
    if (!points.has(e.pointerId)) {
      if (e.pointerType === 'mouse') { hover = pos; draw(); }
      return;
    }
    points.set(e.pointerId, pos);
    if (points.size === 2) {
      const d = distance();
      if (d > pinch * 1.3 || d < pinch / 1.3) {
        const [a, b] = points.values();
        zoom(d > pinch ? 1 : -1, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        pinch = d;
      }
    } else if (drag) {
      const ax = drag.pos[0] - pos[0], ay = drag.pos[1] - pos[1];
      drag.moved += Math.hypot(ax, ay);
      drag.pos = pos;
      if (drag.moved > 5) {
        canvas.classList.add('drag');
        pan(ax / scale, ay / scale);
      }
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!points.delete(e.pointerId)) return;
    canvas.classList.remove('drag');
    if (drag && drag.moved <= 5) {
      const n = nearest(...position(e));
      if (n) go(`/t/${n.info.x}/${n.info.y}`);
    }
    drag = null;
  });
  canvas.addEventListener('pointercancel', (e) => { points.delete(e.pointerId); drag = null; canvas.classList.remove('drag'); });
  canvas.addEventListener('pointerleave', () => { hover = null; draw(); });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoom(e.deltaY < 0 ? 1 : -1, ...position(e));
  }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') pan(-1, 0);
    else if (e.key === 'ArrowRight') pan(1, 0);
    else if (e.key === 'ArrowUp') pan(0, -1);
    else if (e.key === 'ArrowDown') pan(0, 1);
    else if (e.key === '+' || e.key === '=') zoom(1);
    else if (e.key === '-') zoom(-1);
    else if (e.key === 'Enter') go(enter.getAttribute('href'));
    else return;
    e.preventDefault();
  });
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const off = onReady(draw);
  return () => { alive = false; ro.disconnect(); off(); clearTimeout(timer); prune(() => false); };
}
