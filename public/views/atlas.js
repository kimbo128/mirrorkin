import { onAtlas, tilePath, validZoom } from '../depth.js';
import { chase, sprite } from '../chase.js';
import { h, api, fmt, address, go, enterTile, creatureCanvas, realmCoords } from '../app.js';
import { peek, prune, onReady, tile } from '../painter.js';
import { tileInfo, validCoord, LIMIT } from '../mk1.js';

const ZOOMS = [24, 38, 62, 100, 166, 266, 392, 560];
const COLORS = ['#44dece', '#f0bc70', '#ff7551', '#c7c1ef'];
const clamp = (n) => Math.max(-LIMIT, Math.min(n, LIMIT));
const tau = 2 * Math.PI;

// Keep the centre as integer coordinates plus small offsets. Adding half a
// tile directly to a large address would lose precision near the world limit.
export default function atlas(view) {
  const qs = new URLSearchParams(location.search);
  const coord = (key) => validCoord(+qs.get(key)) ? +qs.get(key) : 0;
  let x = coord('x'), y = coord('y'), dx = 0, dy = 0;
  if (!qs.has('x') && !qs.has('y')) [x, y] = realmCoords[0];
  const homeZoom = () => innerWidth < 620 ? 3.9 : 4.8;
  let z = homeZoom();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const atZoom = level => {
    const lo = Math.floor(level);
    return ZOOMS[lo] + (ZOOMS[Math.ceil(level)] - ZOOMS[lo]) * (level - lo);
  };
  const fraction = Number(qs.get('z'));
  if (qs.has('z') && fraction >= 0 && fraction <= ZOOMS.length - 1) z = fraction;
  let scale = atZoom(z), W = 0, H = 0, alive = true, queued = false;
  let anchor = [0, 0], driftX = 0, driftY = 0;
  let hover = null, nodes = [], explored = new Set(), creatures = new Map();

  const canvas = h('canvas', { tabindex: 0, 'aria-label': 'Atlas. Drag or use arrow keys to travel. Zoom with + and −. Enter opens the central tile.' });
  const g = canvas.getContext('2d');
  const title = h('strong');
  const coords = h('span', { class: 'addr' });
  const enter = h('a', { class: 'btn primary', 'data-nav': true }, 'Hunt here ↗');
  const sightings = h('div', { class: 'sightings' });
  const paths = h('dialog', { 'aria-label': 'Travel' });
  const scaleLabel = h('output', { 'aria-label': 'Map scale' });
  const stats = h('div', { class: 'counts' });
  const input = h('input', { placeholder: 'x, y', 'aria-label': 'Tile coordinates', required: true });
  input.oninput = () => input.setCustomValidity('');
  const button = (label, onclick, text = label) => h('button', { class: 'btn', onclick, title: label, 'aria-label': label }, text);
  const recents = h('div', { class: 'recent' });
  const tabs = h('div', { class: 'switcher' });
  const realms = h('div', { class: 'portals' });
  const browse = (showFinds) => {
    realms.hidden = showFinds;
    recents.hidden = !showFinds;
    Array.from(tabs.children).forEach((el, i) => el.setAttribute('aria-pressed', String(i === Number(showFinds))));
  };
  tabs.append(button('Realms', () => browse(false)), button('Recent finds', () => browse(true)));
  paths.className = 'directory';
  paths.append(h('div', { class: 'dialog-head' }, h('h2', {}, 'Travel'), button('Close', () => paths.close(), '×')), tabs, realms, recents, button('Origin', () => { paths.close(); jump(0, 0); }));
  async function showDirectory() {
    browse(false);
    paths.showModal();
    if (!realms.children.length) {
      for (const [tx, ty] of realmCoords) {
        const link = button(tileInfo(tx, ty).realmName, () => { paths.close(); jump(tx, ty); });
        realms.append(link);
        tile(tx, ty, 192).then(img => {
          const preview = img.cloneNode();
          preview.getContext('2d').drawImage(img, 0, 0);
          link.prepend(preview);
        });
      }
    }
    recents.textContent = 'Loading sightings…';
    try {
      const { fresh } = await api('/top');
      if (!fresh.length) { recents.textContent = 'The first creature is still out there.'; return; }
      recents.replaceChildren(...fresh.slice(0, 8).map(c => h('div', { class: 'sighting' },
        h('a', { href: '/c/' + c.id, 'data-nav': true }, creatureCanvas(c, 120),
          h('span', {}, c.name, h('small', {}, tileInfo(c.x, c.y).realmName))),
        button('Locate ' + c.name, () => { paths.close(); jump(c.x, c.y); }, 'Locate'))));
    } catch { recents.textContent = 'Could not load sightings. Reopen to retry.'; }
  }
  const search = h('dialog', { 'aria-label': 'Find a tile' },
    h('h2', {}, 'Find a tile'),
    h('form', { onsubmit: goTo }, h('label', {}, 'Coordinates', input),
      h('div', { class: 'row below' }, h('button', { class: 'btn primary' }, 'Go to tile'),
        h('button', { type: 'button', class: 'btn', onclick: () => search.close() }, 'Cancel'))));
  const guide = h('dialog', { 'aria-label': 'Atlas guide' },
    h('h2', {}, 'Reading the atlas'),
    h('p', {}, 'Choose Catch to follow a stray. Watch the glowing portals and repeat the jumps by tapping them or pressing 1–4. Collect one stray per realm in your journal.'),
    h('p', {}, 'Drag to travel. Scroll or pinch to zoom. Select a picture to enter its tile and mark a creature.'),
    h('p', {}, 'Use the arrow keys to travel, + and − to zoom, and Enter to open the central tile.'),
    h('p', {}, 'Only pictures from the centre realm are shown. Coloured dots lead to other realms. A fine halo marks a visit. Tap a red ring to open a creature directly.'),
    stats, button('Close', () => guide.close()));
  const minus = button('Zoom out', () => zoom(-1), '−');
  const plus = button('Zoom in', () => zoom(1), '+');
  const random = button('Random expedition', expedition, 'Random');
  random.classList.add('dice');
  const atlas = h('section', { class: 'atlas' });
  const game = chase(atlas, () => ({ x, y }), jump);
  const stray = h('button', { class: 'stray', onclick: () => game.launch.click() });
  view.append(atlas);
  atlas.append(
    canvas, stray, guide, search, paths,
    h('div', { class: 'chart-head' },
      game.launch, button('Atlas guide', () => guide.showModal(), '?'),
      h('div', { class: 'travel' },
        button('Travel', showDirectory, 'Travel'), button('Find coordinates', () => search.showModal(), '⌖'),
        random)),
    h('div', { class: 'magnify' }, plus, scaleLabel, minus),
    h('div', { class: 'location' }, h('div', {}, title, coords, sightings), enter),
    h('div', { class: 'instructions' }, 'Drag to travel · ', matchMedia('(pointer: coarse)').matches ? 'Pinch' : 'Scroll', ' to zoom'));

  enter.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openNode(nodes.find(n => n.info.x === x && n.info.y === y));
  });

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
    const r = n.r < 10 ? n.r + 7 : n.r * .94;
    g.save();
    g.translate(n.sx, n.sy);
    g.strokeStyle = '#d6ff54';
    g.shadowColor = '#bbff58';
    g.shadowBlur = 9;
    g.lineWidth = 2;
    circle(0, 0, r);
    g.stroke();
    if (r > 28) {
      g.shadowBlur = 0;
      g.strokeStyle = '#d6ff5499';
      g.lineWidth = 1;
      g.setLineDash([2, 6]);
      circle(0, 0, r + 7);
      g.stroke();
      g.fillStyle = '#ddff70';
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(0, r - 5); g.lineTo(5, r + 6); g.lineTo(0, r + 16); g.lineTo(-5, r + 6);
        g.fill();
        g.rotate(tau / 4);
      }
    }
    g.restore();
  }

  // Feather each worker image once. Soft edges share the same dark
  // background, so the individual square boundaries disappear during travel.
  const mist = new WeakMap();
  const brightness = new Map();
  function feather(img) {
    if (mist.has(img)) return mist.get(img);
    const size = img.width, r = size / 2;
    const layer = h('canvas', { width: size, height: size });
    const ctx = layer.getContext('2d');
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createRadialGradient(r, r, 0, r, r, r);
    mask.addColorStop(0, '#fff');
    mask.addColorStop(.74, '#fff');
    mask.addColorStop(.91, '#ffffffe0');
    mask.addColorStop(1, '#ffffff00');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, size, size);
    mist.set(img, layer);
    return layer;
  }

  function specimen(n, overview, focus) {
    const { sx, sy, r, info, key } = n;
    const color = COLORS[info.realm];
    const visited = explored.has(key);
    const px = focus ? (scale > 300 ? 768 : 384) : scale > 315 ? 384 : scale > 115 ? 192 : 96;
    const img = overview ? null : peek(info.x, info.y, px);
    n.image = img;
    if (img) {
      g.globalCompositeOperation = 'source-over';
      const target = focus ? 1 : visited ? .94 : .83;
      const current = brightness.get(key) ?? target;
      const alpha = reduced.matches || Math.abs(current - target) < .015 ? target : current + (target - current) * .22;
      if (alpha !== target) draw();
      brightness.set(key, alpha);
      g.globalAlpha = alpha;
      g.drawImage(feather(img), sx - r, sy - r, 2 * r, 2 * r);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      circle(sx, sy, r * .94);
      g.strokeStyle = color + (focus ? 'dd' : '80');
      g.lineWidth = focus ? 2 : 1;
      g.stroke();
    } else {
      circle(sx, sy, overview ? r : 3);
      g.fillStyle = color;
      g.fill();
    }
    if (visited) {
      g.strokeStyle = '#ead6bcaa';
      g.lineWidth = 1;
      circle(sx, sy, overview ? r + 3 : r * .60);
      g.stroke();
    }
  }

  function drawRings(n) {
    const list = creatures.get(n.key);
    if (!list) return;
    g.lineWidth = 2;
    for (const c of list) {
      const r = Math.max(6, c.r * 2 * n.r);
      circle(n.sx + (c.cx * 2 - 1) * n.r, n.sy + (c.cy * 2 - 1) * n.r, r);
      g.strokeStyle = '#160509';
      g.lineWidth = 4; g.stroke();
      g.strokeStyle = '#ff5661';
      g.lineWidth = 2; g.stroke();
    }
  }

  function openNode(n, pos) {
    history.replaceState(null, '', `/atlas?x=${x}&y=${y}&z=${z}`);
    if (pos) {
      for (const node of nodes) {
        for (const c of creatures.get(node.key) || []) {
          const ax = node.sx + (c.cx * 2 - 1) * node.r;
          const ay = node.sy + (c.cy * 2 - 1) * node.r;
          if (Math.hypot(pos[0] - ax, pos[1] - ay) < Math.max(15, c.r * 2 * node.r)) {
            return go('/c/' + c.id);
          }
        }
      }
    }
    if (n?.foreign && pos) return jump(n.info.x, n.info.y);
    if (n) enterTile(n, canvas);
  }

  function nearest(mx, my) {
    let best = null, distance = Infinity;
    for (const n of nodes) {
      const d = Math.hypot(n.sx - mx, n.sy - my);
      if (n.gate && Math.abs(my - n.sy - 36) < 15 && Math.abs(mx - n.sx) < 56) return n;
      if (d < distance && d <= Math.max(n.foreign ? 24 : 18, n.r)) {
        best = n;
        distance = d;
      }
    }
    return best;
  }

  const metadata = new Map();
  let lastFrame = 0;
  function paint(time) {
    const elapsed = Math.min(50, time - lastFrame);
    lastFrame = time;
    const easeIn = ms => reduced.matches ? 1 : 1 - Math.exp(-elapsed / ms);
    queued = false;
    if (!alive || !W || !H) return;
    if (atlas.querySelector('.chase[open]')) driftX = driftY = 0;
    if (driftX || driftY) {
      const ease = reduced.matches || Math.abs(driftX) + Math.abs(driftY) < .005 ? 1 : easeIn(64);
      pan(driftX * ease, driftY * ease);
      driftX *= 1 - ease; driftY *= 1 - ease;
    }
    const remaining = atZoom(z) - scale;
    if (Math.abs(remaining) > .01) {
      const previous = scale;
      scale += Math.abs(remaining) < 2 || reduced.matches ? remaining : remaining * easeIn(52);
      const delta = 1 / previous - 1 / scale;
      pan(anchor[0] * delta, anchor[1] * delta);
    }
    else scale = atZoom(z);
    const cols = Math.ceil(W / (2 * scale) + .5), rows = Math.ceil(H / (2 * scale) + .5);
    // Fade between the star chart and the noise without exceeding the tile cache.
    const threshold = Math.max(44, Math.sqrt(W * H / 540));
    const detail = Math.min(1, Math.max(0, (scale - threshold) / 40));
    const overview = !detail || (2 * cols + 1) * (2 * rows + 1) > 800;
    const glow = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * .63);
    glow.addColorStop(0, COLORS[tileInfo(x, y).realm] + '38');
    glow.addColorStop(.7, '#28164c55');
    glow.addColorStop(1, '#0c0917');
    g.fillStyle = '#110e23';
    g.fillRect(0, 0, W, H);
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    g.save();
    g.translate(-((x % 256) + dx) * 4 % 512, -((y % 256) + dy) * 4 % 512);
    g.fillStyle = dust;
    g.fillRect(-512, -512, W + 1024, H + 1024);
    g.restore();
    nodes = [];
    const realm = tileInfo(x, y).realm;
    let center;
    g.beginPath();
    for (let j = -rows; j <= rows; j++) {
      let previous;
      for (let i = -cols; i <= cols; i++) {
        if (!validCoord(x + i) || !validCoord(y + j)) continue;
        const key = (x + i) + ',' + (y + j);
        let info = metadata.get(key);
        if (!info) {
          info = tileInfo(x + i, y + j);
          metadata.set(key, info);
        }
        const seed = info.seed;
        const sx = W / 2 + (i - dx + ((seed & 255) - 128) / 1810) * scale;
        const sy = H / 2 + (j - dy + (((seed >> 8) & 255) - 128) / 1810) * scale;
        const star = 1.6 + (seed % 4) * .65;
        const r = overview ? star : star + (scale * .418 - star) * detail;
        const foreign = !overview && info.realm !== realm;
        const n = { sx, sy, r: foreign ? 4 : r, info, key, foreign };
        if (!i && !j) center = n;
        if (previous && previous.info.realm === info.realm) {
          g.moveTo(previous.sx, previous.sy);
          g.lineTo(sx, sy);
        }
        const above = nodes[nodes.length - (2 * cols + 1)];
        if (above && above.info.x === info.x && above.info.realm === info.realm && seed % 3) {
          g.moveTo(above.sx, above.sy);
          g.lineTo(sx, sy);
        }
        previous = n;
        nodes.push(n);
      }
    }
    if (metadata.size > Math.max(500, nodes.length * 3)) metadata.clear();
    g.strokeStyle = overview ? '#9586c143' : COLORS[realm] + '66';
    if (!overview) g.setLineDash([2, 7]);
    g.lineWidth = overview ? 1 : 2;
    g.stroke();
    g.setLineDash([]);
    const pointed = hover && nearest(...hover);
    const active = pointed || center;

    canvas.classList.toggle('point', !!pointed);
    if (!overview) {
      const distance = n => Math.abs(n.sx - W / 2) + Math.abs(n.sy - H / 2);
      nodes.sort((a, b) => distance(a) - distance(b));
    }
    const visible = new Set(), gates = new Set();
    for (const n of nodes) {
      if (n.sx + n.r < 0 || n.sx - n.r > W || n.sy + n.r < 0 || n.sy - n.r > H) continue;
      visible.add(n.key);
      if (n.foreign) {
        const id = n.info.realm;
        if (scale > 130 && !gates.has(id) && n.sx > 60 && n.sx < W - 65 && n.sy > 100 && n.sy < H - 105) {
          gates.add(id);
          circle(n.sx, n.sy, 21);
          g.fillStyle = '#1a102b';
          g.fill();
          g.lineWidth = 2;
          g.strokeStyle = COLORS[id];
          g.stroke();
          g.fillStyle = COLORS[id];
          g.textAlign = 'center';
          g.font = '22px Nunito, sans-serif';
          g.fillText('↗', n.sx, n.sy + 7);
          g.font = '16px Lilita, sans-serif';
          g.fillText(n.info.realmName, n.sx, n.sy + 43);
          n.gate = true;
          continue;
        }
        circle(n.sx, n.sy, 10);
        g.strokeStyle = COLORS[n.info.realm] + '66';
        g.lineWidth = 1;
        g.stroke();
        circle(n.sx, n.sy, 4);
        g.fillStyle = COLORS[n.info.realm];
        g.fill();
      } else specimen(n, overview, n === active);
    }
    for (const key of brightness.keys()) if (!visible.has(key)) brightness.delete(key);
    prune(job => !overview && visible.has(job.x + ',' + job.y));
    marker(center);
    for (const n of nodes) drawRings(n);
    if (pointed && pointed !== center && !pointed.gate) {
      g.fillStyle = '#fff4dc';
      g.textAlign = 'center';
      g.font = '14px Consolas, monospace';
      g.shadowColor = '#000';
      g.shadowBlur = 4;
      const label = pointed.info.realmName + '  ·  ' + pointed.info.x + ', ' + pointed.info.y;
      const width = Math.min(g.measureText(label).width + 28, W - 20);
      const left = Math.max(10, Math.min(W - width - 10, pointed.sx - width / 2));
      const top = Math.min(H - 52, pointed.sy + pointed.r * .5);
      g.fillStyle = '#0a0809ee';
      g.beginPath(); g.roundRect(left, top, width, 36, 6); g.fill();
      g.fillStyle = '#f1e8d9';
      g.fillText(label, left + width / 2, top + 23, width - 18);
      g.shadowBlur = 0;
    }
    if (title.dataset.key !== center.key) {
      if (title.dataset.realm !== String(realm)) {
        title.dataset.realm = realm;
        atlas.style.setProperty('--sea', COLORS[realm]);
        game.update(realm);
        stray.replaceChildren(sprite(realm));
        stray.setAttribute('aria-label', 'Play the memory chase');
        stray.title = 'Follow me!';
      }
      title.dataset.key = center.key;
      title.textContent = center.info.realmName;
      coords.textContent = address(center.info.x, center.info.y);
    }
    stray.hidden = center.r < 42;
    if (!stray.hidden) {
      const size = Math.min(98, Math.max(54, center.r * .87));
      stray.style.width = size + 'px';
      stray.style.transform = 'translate(' + (center.sx + center.r * .72 - size / 2) + 'px,' +
        (center.sy - center.r * .71 - size / 2) + 'px)';
    }
    const list = creatures.get(center.key) || [];
    const ids = list.map(c => c.id).join(',');
    if (sightings.dataset.ids !== ids) {
      sightings.dataset.ids = ids;
      sightings.replaceChildren(...list.map(c => h('a', { href: '/c/' + c.id, 'data-nav': true }, c.name + (c.zoom ? ' · Depth ' + c.zoom.length : '') + ' ↗')));
    }
    // The button always opens the central tile, even when moving off a preview.
    if (enter.dataset.key !== center.key) {
      enter.dataset.key = center.key;
      enter.href = '/t/' + x + '/' + y;
    }
    const percent = Math.round(scale / ZOOMS[5] * 100) + '%';
    if (scaleLabel.value !== percent) scaleLabel.value = percent;
    minus.disabled = z === 0;
    plus.title = z === ZOOMS.length - 1 ? 'Dive into tile' : 'Zoom in';
    if (!driftX && !driftY && scale === atZoom(z)) settle(cols, rows);
  }

  let timer, lastPosition;
  function settle(cols, rows) {
    const position = [x, y, z, cols, rows].join(',');
    if (lastPosition === position) return;
    lastPosition = position;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (!location.pathname.startsWith('/atlas')) return;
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
              entries.get(key).push(onAtlas(c));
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
    if (step > 0 && z === ZOOMS.length - 1 && scale === atZoom(z)) return openNode(nearest(mx, my) || nodes.find(n => n.info.x === x && n.info.y === y));
    z = Math.max(0, Math.min(ZOOMS.length - 1, z + step));
    z = Math.round(z * 1000) / 1000;
    anchor = [mx - W / 2, my - H / 2];
    draw();
  }

  function jump(tx, ty) {
    z = homeZoom();
    if (!reduced.matches) {
      canvas.animate([{ opacity: .3, transform: 'scale(1.24)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 480, easing: 'ease-out' });
    }
    driftX = driftY = 0;
    scale = atZoom(z);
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
    const deep = /^mk2/i.test(input.value.trim());
    const values = input.value.trim().replace(/^mk[12]/i, '').replace(/[−–]/g, '-')
      .replace(/[\u2009']/g, '').split(/[ ,·]+/).filter(Boolean);
    const zoom = deep ? values.pop()?.toUpperCase() : '';
    if (values.length !== 2 || (deep && !zoom) || !validZoom(zoom) || values.some(v => !/^-?\d+$/.test(v) || !validCoord(+v))) {
      input.setCustomValidity('Enter two whole numbers, like 12, -40');
      input.reportValidity();
      return;
    }
    search.close();
    if (zoom) return go(tilePath(+values[0], +values[1], zoom));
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
      if (d && pinch) {
        const [a, b] = points.values();
        zoom(Math.log(d / pinch) * 2.3, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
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
      openNode(n, position(e));
    }
    drag = null;
  });
  canvas.addEventListener('pointercancel', (e) => { points.delete(e.pointerId); drag = null; canvas.classList.remove('drag'); });
  canvas.addEventListener('pointerleave', () => { hover = null; draw(); });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode ? 30 : e.ctrlKey ? 4 : 1);
    zoom(Math.max(-1, Math.min(1, -delta / 110)), ...position(e));
  }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') driftX--;
    else if (e.key === 'ArrowRight') driftX++;
    else if (e.key === 'ArrowUp') driftY--;
    else if (e.key === 'ArrowDown') driftY++;
    else if (e.key === '+' || e.key === '=') zoom(1);
    else if (e.key === '-') zoom(-1);
    else if (e.key === 'Enter') enter.click();
    else return;
    draw();
    e.preventDefault();
  });
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const off = onReady(draw);
  return () => { alive = false; game.destroy(); ro.disconnect(); off(); clearTimeout(timer); prune(() => false); };
}
