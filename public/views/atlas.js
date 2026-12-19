import { h, api, fmt, address, go } from '../app.js';
import { peek, prune, onReady } from '../painter.js';
import { tileInfo, validCoord, LIMIT } from '../mk1.js';

const ZOOMS = [20, 32, 48, 72, 104, 150, 210];
const SIZES = [64, 128, 256];
const COLORS = ['#59d2da', '#c5aa86', '#f0858b', '#eee5cf'];

export default function atlas(view) {
  const qs = new URLSearchParams(location.search);
  const qx = Number(qs.get('x')), qy = Number(qs.get('y')), qz = Number(qs.get('z'));
  let cx = validCoord(qx) && qs.has('x') ? qx + 0.5 : 0.5;
  let cy = validCoord(qy) && qs.has('y') ? qy + 0.5 : 0.5;
  let z = qs.has('z') && Number.isInteger(qz) && qz >= 0 && qz < ZOOMS.length ? qz : 5;
  let alive = true;

  const explored = new Set();
  const creatures = new Map(); // "x,y" -> [creature]
  const canvas = h('canvas', { tabindex: 0, 'aria-label': 'Map of the Mirrorkin world. Drag to travel, use + and − to zoom, Enter opens the tile in the middle.' });
  const statsEl = h('div', { class: 'stats glass' });
  const whereEl = h('span', { class: 'addr' });
  const goInput = h('input', { placeholder: 'x, y', 'aria-label': 'Go to tile x, y', inputmode: 'text' });
  goInput.addEventListener('input', () => goInput.setCustomValidity(''));
  const touch = matchMedia('(pointer: coarse)').matches;
  const hint = h('div', { class: 'hint glass' }, `Drag to travel. ${touch ? 'Pinch to zoom.' : 'Scroll to zoom.'} Tap a tile to explore.`);
  if (localStorage.getItem('mk-hint')) hint.hidden = true;

  const legend = h('div', { class: 'legend glass' });
  view.append(h('section', { class: 'atlas' },
    canvas,
    h('div', { class: 'hud top' }, statsEl, hint),
    h('div', { class: 'hud bottom' },
      legend,
      h('div', { class: 'where glass' },
        whereEl,
        h('button', { class: 'btn', 'aria-label': 'Zoom out', onclick: () => zoom(-1) }, '−'),
        h('button', { class: 'btn', 'aria-label': 'Zoom in', onclick: () => zoom(1) }, '+'),
        h('button', { class: 'btn', onclick: () => jump(0, 0) }, 'Origin'),
        h('button', { class: 'btn primary', onclick: expedition }, 'Random'),
        h('form', { onsubmit: goTo }, goInput, h('button', { class: 'btn' }, 'Go'))))));

  api('/stats').then((s) => statsEl.replaceChildren(
    h('div', {}, h('b', {}, fmt(s.tiles)), h('span', {}, 'tiles explored')),
    h('div', {}, h('b', {}, fmt(s.creatures)), h('span', {}, 'creatures')),
    h('div', {}, h('b', {}, fmt(s.explorers)), h('span', {}, 'explorers')),
    h('div', {}, h('b', {}, fmt(s.battles)), h('span', {}, 'battles')),
  )).catch(() => statsEl.remove());

  // ---------- drawing ----------
  const g = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, queued = false, hover = null;

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    draw();
  }

  function range() {
    const ts = ZOOMS[z];
    return [Math.floor(cx - W / 2 / ts), Math.floor(cx + W / 2 / ts), Math.floor(cy - H / 2 / ts), Math.floor(cy + H / 2 / ts)];
  }

  function draw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(paint);
  }

  function paint() {
    queued = false;
    if (!alive) return;
    cx = Math.max(-LIMIT, Math.min(cx, LIMIT));
    cy = Math.max(-LIMIT, Math.min(cy, LIMIT));
    const ts = ZOOMS[z];
    const px = SIZES.find((s) => s >= ts * dpr) || SIZES[SIZES.length - 1];
    const [xa, xb, ya, yb] = range();
    // Stay within the painter's cache even on large displays.
    const overview = ts < 48 || (xb - xa + 1) * (yb - ya + 1) > 900;
    const description = overview ? 'Large dots mark explored tiles. Rings mark creatures.' : 'Dim tiles are unexplored. Rings mark creatures.';
    if (legend.textContent !== description) legend.textContent = description;
    const gap = overview ? 0 : 4;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#101110';
    g.fillRect(0, 0, W, H);
    for (let y = Math.max(ya, -LIMIT); y <= Math.min(yb, LIMIT); y++) {
      for (let x = Math.max(xa, -LIMIT); x <= Math.min(xb, LIMIT); x++) {
        const sx = W / 2 + (x - cx) * ts, sy = H / 2 + (y - cy) * ts, s = ts - gap;
        const key = x + ',' + y;
        const visited = explored.has(key);
        if (overview) {
          const info = tileInfo(x, y);
          g.fillStyle = COLORS[info.realm];
          g.globalAlpha = visited ? 1 : .28 + info.tint * .42;
          g.beginPath();
          g.arc(sx + s / 2, sy + s / 2, visited ? 6 : 1 + info.seed % 3, 0, Math.PI * 2);
          g.fill();
          g.globalAlpha = 1;
        } else {
          const img = peek(x, y, px);
          if (img) g.drawImage(img, sx, sy, s, s);
          else { g.fillStyle = '#222320'; g.fillRect(sx, sy, s, s); }
          if (!visited) { g.fillStyle = 'rgba(16,17,16,.42)'; g.fillRect(sx, sy, s, s); }
        }
        const list = creatures.get(key);
        if (list) {
          g.strokeStyle = '#ff804b';
          g.lineWidth = ts >= 72 ? 2 : 1.5;
          for (const c of list) {
            g.beginPath();
            g.arc(sx + c.cx * s, sy + c.cy * s, Math.max(2.5, c.r * s), 0, Math.PI * 2);
            g.stroke();
          }
        }
        if (hover && hover[0] === x && hover[1] === y) {
          g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.strokeRect(sx + 1, sy + 1, s - 2, s - 2);
        }
      }
    }
    prune((job) => !overview && job.size === px && job.x >= xa && job.x <= xb && job.y >= ya && job.y <= yb);
    const mx = Math.floor(cx), my = Math.floor(cy);
    whereEl.textContent = `${address(mx, my)} · ${tileInfo(mx, my).realmName}`;
    settle();
  }

  // ---------- data + URL, once the view stops moving ----------
  let settleTimer = 0, lastPosition = '';
  function settle() {
    const position = [Math.floor(cx), Math.floor(cy), z, ...range()].join(',');
    if (position === lastPosition) return;
    lastPosition = position;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(async () => {
      history.replaceState(null, '', `/atlas?x=${Math.floor(cx)}&y=${Math.floor(cy)}&z=${z}`);
      const [xa, xb, ya, yb] = range();
      if (xb - xa > 100 || yb - ya > 100) return;
      try {
        const r = await api(`/area?x0=${xa}&x1=${xb}&y0=${ya}&y1=${yb}`);
        if (!alive) return;
        for (const [x, y] of r.tiles) explored.add(x + ',' + y);
        const seen = new Set();
        for (const c of r.creatures) {
          const key = c.x + ',' + c.y;
          if (!seen.has(key)) { seen.add(key); creatures.set(key, []); }
          creatures.get(key).push(c);
        }
        draw();
      } catch { /* the map still works without data */ }
    }, 250);
  }

  // ---------- moving around ----------
  function zoom(d, mx = W / 2, my = H / 2) {
    const nz = Math.max(0, Math.min(ZOOMS.length - 1, z + d));
    if (nz === z) return;
    const wx = cx + (mx - W / 2) / ZOOMS[z], wy = cy + (my - H / 2) / ZOOMS[z];
    z = nz;
    cx = wx - (mx - W / 2) / ZOOMS[z];
    cy = wy - (my - H / 2) / ZOOMS[z];
    draw();
  }

  function jump(x, y) { cx = x + 0.5; cy = y + 0.5; draw(); }

  function expedition() {
    const far = () => Math.round((Math.random() * 2 - 1) * 10 ** (2 + Math.random() * 10));
    jump(far(), far());
  }

  function goTo(e) {
    e.preventDefault();
    const n = goInput.value.replace(/mk1/i, '').replace(/[−–]/g, '-').replace(/[\u2009',]/g, ' ').match(/-?\d+/g);
    const x = n && Number(n[0]), y = n && Number(n[1]);
    if (!n || n.length < 2 || !validCoord(x) || !validCoord(y)) { goInput.setCustomValidity('Enter two whole numbers, like 12, -40'); goInput.reportValidity(); return; }
    goInput.setCustomValidity('');
    jump(x, y);
  }

  const tileAt = (mx, my) => [Math.floor(cx + (mx - W / 2) / ZOOMS[z]), Math.floor(cy + (my - H / 2) / ZOOMS[z])];

  const points = new Map();
  function distance() {
    const [a, b] = points.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }
  let drag = null, pinch = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (points.size >= 2) return;
    points.set(e.pointerId, e);
    canvas.setPointerCapture(e.pointerId);
    if (points.size === 2) {
      pinch = distance();
      drag = null;
      return;
    }
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    if (points.has(e.pointerId)) points.set(e.pointerId, e);
    if (points.size === 2) {
      const d = distance();
      if (d > pinch * 1.3 || d < pinch / 1.3) {
        const [a, b] = points.values();
        zoom(d > pinch ? 1 : -1, (a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top);
        pinch = d;
      }
      return;
    }
    if (!drag) {
      if (e.pointerType === 'mouse') { hover = tileAt(e.clientX - r.left, e.clientY - r.top); draw(); }
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved > 5) canvas.classList.add('drag');
    cx -= dx / ZOOMS[z]; cy -= dy / ZOOMS[z];
    hover = null;
    draw();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!points.delete(e.pointerId)) return;
    canvas.classList.remove('drag');
    if (!drag) return;
    if (drag.moved <= 5) {
      const r = canvas.getBoundingClientRect();
      const [x, y] = tileAt(e.clientX - r.left, e.clientY - r.top);
      go(`/t/${x}/${y}`);
    } else if (!hint.hidden) {
      hint.hidden = true;
      localStorage.setItem('mk-hint', '1');
    }
    drag = null;
  });
  canvas.addEventListener('pointercancel', (e) => { points.delete(e.pointerId); drag = null; canvas.classList.remove('drag'); });
  canvas.addEventListener('pointerleave', () => { if (hover) { hover = null; draw(); } });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    zoom(e.deltaY < 0 ? 1 : -1, e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const step = 1;
    if (e.key === 'ArrowLeft') cx -= step; else if (e.key === 'ArrowRight') cx += step;
    else if (e.key === 'ArrowUp') cy -= step; else if (e.key === 'ArrowDown') cy += step;
    else if (e.key === '+' || e.key === '=') return zoom(1);
    else if (e.key === '-') return zoom(-1);
    else if (e.key === 'Enter') return go(`/t/${Math.floor(cx)}/${Math.floor(cy)}`);
    else return;
    e.preventDefault();
    draw();
  });

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const off = onReady(draw);
  return () => { alive = false; ro.disconnect(); off(); clearTimeout(settleTimer); };
}
