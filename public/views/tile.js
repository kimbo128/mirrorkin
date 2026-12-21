import { validZoom } from '../depth.js';
import { quest } from '../quest.js';
import { matches, accession } from '../observation.js';
import { proofButton } from '../proof.js';
import { dive } from '../dive.js';
import { h, api, address, date, toast, ensureExplorer, go, cropOf, creatureCanvas, atlasLink, arrive } from '../app.js';
import { tile } from '../painter.js';
import { tileInfo, validCoord } from '../mk1.js';

const SIZE = 1024;
const clamp = (v) => Math.max(0, Math.min(1, v));

export default function tileView(view, [xs, ys], home = false) {
  const x = Number(xs), y = Number(ys);
  let path = new URLSearchParams(location.search).get('d') || '';
  if (!validZoom(path) || !validCoord(x) || !validCoord(y)) {
    view.append(h('div', { class: 'wrap' }, h('h1', {}, 'Beyond the edge of the atlas')));
    return;
  }
  const info = tileInfo(x, y);
  const mirrored = () => /^[CHMRW]*$/.test(path);
  document.title = info.realmName + ' – Mirrorkin';
  let creatures = [], nearby = [], mark = null, drag = null, alive = true, busy = false;
  const image = h('canvas', { width: SIZE, height: SIZE, 'aria-hidden': true });
  const ink = h('canvas', { class: 'ink', width: SIZE, height: SIZE, tabindex: 0,
    'aria-label': 'Mark a creature. Tap or press Enter to start, arrows to move, plus or minus to resize, Escape to cancel.' });
  const loading = h('div', { class: 'loading' }, 'Rendering field…');
  const stage = h('div', { class: 'stage' }, image, ink,
    h('div', { class: 'seam' }), h('div', { class: 'veil' }, 'This half is a reflection.'), loading);
  const mirror = h('button', { class: 'btn ghost', 'aria-pressed': 'false', onclick: () => {
    mirror.setAttribute('aria-pressed', String(stage.classList.toggle('open')));
  } }, 'Mirror axis');
  const preview = h('canvas', { width: 320, height: 320, 'aria-label': 'Portrait preview' });
  const radius = h('input', { type: 'range', min: 2, max: 50, step: .5, 'aria-label': 'Circle size',
    oninput: () => { if (mark) { mark.r = +radius.value / 100; paint(); } } });
  const name = h('input', { id: 'cName', maxlength: 40, autocomplete: 'off', placeholder: 'Give it a name', required: true });
  const err = h('p', { class: 'err', role: 'alert' });
  const save = h('button', { class: 'btn primary', type: 'submit' }, 'Register once');
  const sizeLabel = h('output', { 'aria-label': 'Circle size' });
  const adjust = (amount, label) => h('button', { class: 'btn', type: 'button', 'aria-label': label,
    onclick: () => { if (!busy) { resize(mark.r + amount); paint(); } } }, amount < 0 ? '−' : '+');
  const editor = h('form', { class: 'editor', hidden: true, onsubmit: submit },
    h('div', { class: 'adjust' }, preview, h('div', {},
      h('div', { class: 'size-label' }, 'Circle size', sizeLabel),
      h('div', { class: 'size-controls' }, adjust(-.01, 'Shrink circle'), radius, adjust(.01, 'Enlarge circle')),
      h('small', { class: 'mu' }, 'Drag the centre to move. Pull the rim to resize.'))),
    h('label', { for: 'cName' }, 'Creature name'), name, err,
    h('div', { class: 'row' }, save, h('button', { class: 'btn ghost', type: 'button', onclick: cancel }, 'Cancel')));
  const status = h('div', { class: 'match', role:'status' });
  editor.prepend(status);
  const intro = h('div', { class: 'invitation' },
    h('div', { class: 'kicker' }, 'Field observation'),
    h('h1', {}, info.realmName),
    h('p', {}, 'Drag a circle around a form to register it. Each find gets one permanent number and first-observer credit.'),
    h('p', {class:'mu'}, 'Scroll or pinch over a detail to magnify it 5×. Select a ring to open its record.'));
  const list = h('div');
  const explored = h('p', { class: 'mu small below' });
  const lens = h('canvas', { class: 'lens', width: 320, height: 320, 'aria-hidden': true, hidden: true });
  stage.append(lens);
  let inspecting = false;
  const inspect = h('button', { class: 'btn ghost', 'aria-pressed': 'false', onclick: () => {
    if (zoom.moving()) return;
    hunt.card.disabled = !inspecting;
    inspecting = !inspecting;
    for (const btn of [forward, auto]) btn.disabled = inspecting;
    if (inspecting) back.disabled = true;
    else zoom.pause();
    inspect.setAttribute('aria-pressed', String(inspecting));
    inspect.textContent = inspecting ? 'Close lens' : 'Lens';
    lens.hidden = !inspecting;
    if (inspecting) magnify(.5, .5);
  } }, 'Lens');
  function magnify(u, v) {
    const span = SIZE * .20;
    const sx = Math.min(SIZE - span, Math.max(0, u * SIZE - span / 2));
    const sy = Math.min(SIZE - span, Math.max(0, v * SIZE - span / 2));
    lens.style.left = (sx + span / 2) / SIZE * 100 + '%';
    lens.style.top = (sy + span / 2) / SIZE * 100 + '%';
    lens.getContext('2d').drawImage(image, sx, sy, span, span, 0, 0, 320, 320);
  }
  const back = h('button', { class: 'btn', 'aria-label': 'Zoom back', title: 'Zoom back' }, '↶');
  const forward = h('button', { class: 'btn primary' }, 'Magnify 5×');
  const auto = h('button', { class: 'btn' });
  const depth = h('span', { class: 'depth' });
  const tools = h('div', { class: 'dive-tools' }, back, forward, auto);
  const coords = h('span', { class: 'mono' }, address(x, y, path));
  const addressRow = h('div', { class: 'address-row' }, coords, proofButton(() => ({ x, y, zoom: path })));
  const locationBar = h('div', { class: 'realm' }, atlasLink(x, y), h('strong', {}, info.realmName), depth);
  const game = h('div', { class: 'game' }, intro,
    h('div', { class: 'board' }, locationBar, stage, tools),
    h('section', { class: 'notes' }, editor,
      h('div', { class: 'modes' }, inspect, mirror,
        h('button', { class: 'btn', onclick: () => { if (!zoom.moving()) start(.5, .5); } }, 'Mark centre')),
      addressRow, list, explored));
  view.append(game);
  const hunt = quest({ image, ink, stage, game, mirror, realm: info.realm,
    seed: () => info.seed, mirrored,
    jump: (a, b) => zoom.manual(1, a, b),
    onClose: () => { paint(); settle(false); }
  });
  const questLink = history.state?.quest || new URLSearchParams(location.search).has('quest');
  const zoom = dive({ initial: { x, y, path }, exit: () => locationBar.firstChild.click(), image, ink, back, forward, auto, depth,
    locked: () => !!mark || !!drag || inspecting || loading.isConnected,
    onMotion: moving => {
      game.classList.toggle('moving', moving);
      if (moving) stage.classList.remove('open');
      if (moving) mirror.setAttribute('aria-pressed', 'false');
      hunt.card.disabled = moving;
    },
    change(nextPath, src, continuing, margin) {
      path = nextPath;
      coords.textContent = address(x, y, path);
      creatures = []; nearby = [];
      list.replaceChildren();
      explored.textContent = '';
      show(src, margin);
      if (hunt.active()) hunt.prepare();
      else if (!continuing) settle(true);
    }
  });
  const controls = [hunt.card, ...tools.children, ...view.querySelectorAll('.modes button')];
  controls.forEach(btn => { btn.disabled = true; });
  if (!path) arrive(stage, image, x, y);
  let revision = 0;
  function show(src, margin = 0) {
    const side = src.width - 2 * margin;
    if (!mirrored()) {
      stage.classList.remove('open');
      mirror.setAttribute('aria-pressed', 'false');
    }
    image.getContext('2d').drawImage(src, margin, margin, side, side, 0, 0, SIZE, SIZE);
    if (loading.isConnected) {
      loading.remove();
      controls.forEach(btn => { btn.disabled = false; });
      zoom.pause();
      if (questLink) hunt.start();
    }
    mirror.disabled = !mirrored();
    if (inspecting) magnify(.5, .5);
    paint();
  }
  function settle(visit) {
    const id = ++revision;
    const current = () => alive && revision === id && !zoom.moving();
    if (loading.isConnected && !path) tile(x, y, 384).then(src => {
      if (current() && loading.isConnected) show(src);
    });
    tile(x, y, SIZE, path).then(src => { if (current()) show(src); });
    const base = '/tiles/' + x + '/' + y;
    const query = path ? '?d=' + path : '';
    const ready = visit && !path ? api(base + '/visit', { method: 'POST' }).catch(() => {}) : Promise.resolve();
    ready.then(() => current() && load(base + query, current)).catch(() => {
      if (current()) list.textContent = 'Could not load sightings.';
    });
  }
  settle(!home && !questLink);

  function paint() {
    const g = ink.getContext('2d');
    g.clearRect(0, 0, SIZE, SIZE);
    if (hunt.active()) return;
    g.save();
    g.scale(SIZE, SIZE);
    const unit = 1 / (ink.clientWidth || SIZE);
    for (const c of mark ? [mark] : creatures) {
      g.beginPath();
      g.arc(c.cx, c.cy, c.r, 0, Math.PI * 2);
      if (mark) {
        g.rect(0, 0, 1, 1);
        g.fillStyle = '#050205a6';
        g.fill('evenodd');
        g.beginPath();
        g.arc(c.cx, c.cy, c.r, 0, Math.PI * 2);
      }
      g.lineWidth = 3 * unit;
      g.strokeStyle = '#090509aa';
      g.stroke();
      g.lineWidth = 1.5 * unit;
      g.strokeStyle = '#fff0d9';
      g.stroke();
      g.fillStyle = '#ffbf70';
      for (const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        g.beginPath();
        g.arc(c.cx + a * c.r, c.cy + b * c.r, (mark ? 5 : 3) * unit, 0, Math.PI * 2);
        g.fill(); g.stroke();
      }
    }
    if (mark) {
      // A second broken ring makes the draggable seal visible on pale and dark noise.
      g.lineWidth = 1.5 * unit;
      g.strokeStyle = '#ffbf70';
      g.setLineDash([unit * 2, unit * 5]);
      g.beginPath();
      g.arc(mark.cx, mark.cy, mark.r + unit * 9, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
    if (!mark) return;
    const twin = nearby.find(c => matches(c,{x,y,zoom:path,...mark}));
    if (!busy) save.disabled = !!twin;
    if (status.dataset.id !== String(twin?.id)) {
      status.dataset.id = String(twin?.id);
      status.replaceChildren(...(twin ? ['Already recorded · ', h('a',{href:'/c/'+twin.id,'data-nav':true},accession(twin.id)+' ↗')] :
        ['One record per find · credited to the first observer']));
    }
    radius.value = mark.r * 100;
    sizeLabel.value = Number((mark.r * 100).toFixed(1)) + '%';
    const [left, top, side] = cropOf(mark);
    preview.getContext('2d').drawImage(image, left * SIZE, top * SIZE, side * SIZE, side * SIZE, 0, 0, 320, 320);
  }

  function start(cx, cy) {
    if (zoom.moving() || loading.isConnected || hunt.active()) return;
    if (inspecting) inspect.click();
    hunt.card.disabled = true;
    mark = { cx, cy, r: .13 };
    editor.hidden = false;
    tools.hidden = true;
    stage.classList.add('marking');
    addressRow.hidden = list.hidden = explored.hidden = true;
    stage.classList.remove('open');
    mirror.setAttribute('aria-pressed', 'false');
    err.textContent = '';
    paint();
  }
  function cancel() {
    if (busy) return;
    mark = drag = null;
    hunt.card.disabled = false;
    editor.hidden = true;
    tools.hidden = false;
    stage.classList.remove('marking');
    addressRow.hidden = list.hidden = explored.hidden = false;
    name.value = '';
    paint();
  }
  const pos = e => {
    const r = ink.getBoundingClientRect();
    return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
  };
  const resize = r => { mark.r = Math.min(.5, Math.max(.02, r)); };
  const fingers = new Map();
  let pinch = 0;
  ink.addEventListener('pointerdown', e => {
    if (busy || loading.isConnected) return;
    if (zoom.moving()) { zoom.pause(); return; }
    if (hunt.active()) return;
    if (e.pointerType === 'touch') {
      fingers.set(e.pointerId, pos(e));
      ink.setPointerCapture(e.pointerId);
      if (fingers.size === 2 && (!mark || drag?.mode === 'create')) {
        cancel();
        const [a, b] = fingers.values();
        pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
        return;
      }
    }
    if (!e.isPrimary || e.button !== 0 || busy) return;
    const [u, v] = pos(e);
    ink.focus({ preventScroll: true });
    ink.setPointerCapture(e.pointerId);
    if (inspecting) { magnify(u, v); return; }
    if (!mark) {
      const hit = creatures.find(c => Math.hypot(c.cx - u, c.cy - v) <= c.r);
      if (hit) { drag = { hit, u, v }; return; }
      start(u, v);
      drag = { mode: 'create', u, v };
    } else {
      const d = Math.hypot(u - mark.cx, v - mark.cy);
      const edge = Math.min(mark.r * .4, 18 / ink.clientWidth);
      if (d > mark.r + edge) { mark.cx = u; mark.cy = v; }
      drag = { mode: Math.abs(d - mark.r) <= edge ? 'resize' : 'move', u: u - mark.cx, v: v - mark.cy };
      paint();
    }
  });
  for (const type of ['pointerup', 'pointercancel']) ink.addEventListener(type, e => {
    fingers.delete(e.pointerId);
    pinch = 0;
  });
  ink.addEventListener('pointermove', e => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, pos(e));
    if (pinch) {
      const [a, b] = fingers.values();
      const delta = Math.hypot(a[0] - b[0], a[1] - b[1]) - pinch;
      if (Math.abs(delta) > .07) {
        zoom.manual(Math.sign(delta), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        pinch = 0;
      }
      return;
    }
    if (inspecting && e.isPrimary) { magnify(...pos(e)); return; }
    if (!drag || !e.isPrimary || busy) return;
    const [u, v] = pos(e);
    if (drag.hit) {
      if (Math.hypot(u - drag.u, v - drag.v) < .025) return;
      start(drag.u, drag.v);
      drag.mode = 'create';
      delete drag.hit;
    }
    if (drag.mode === 'move') {
      mark.cx = clamp(u - drag.u); mark.cy = clamp(v - drag.v);
    } else {
      const d = Math.hypot(u - mark.cx, v - mark.cy);
      if (drag.mode === 'resize' || d > .025) resize(d);
    }
    paint();
  });
  ink.addEventListener('click', e => {
    if (hunt.active() && !zoom.moving()) hunt.guess(...pos(e));
  });
  ink.addEventListener('pointerup', e => {
    if (!e.isPrimary) return;
    if (drag?.hit) go('/c/' + drag.hit.id);
    drag = null;
  });
  ink.addEventListener('pointercancel', () => { drag = null; });
  ink.addEventListener('keydown', e => {
    if (busy || zoom.moving() || hunt.active()) return;
    if (inspecting && e.key === 'Escape') { e.preventDefault(); inspect.click(); return; }
    const d = e.shiftKey ? .05 : .01;
    if (e.key === 'Enter') { if (mark) name.focus(); else start(.5, .5); }
    else if (!mark) return;
    else if (e.key === 'Escape') cancel();
    else if (e.key === 'ArrowLeft') mark.cx = clamp(mark.cx - d);
    else if (e.key === 'ArrowRight') mark.cx = clamp(mark.cx + d);
    else if (e.key === 'ArrowUp') mark.cy = clamp(mark.cy - d);
    else if (e.key === 'ArrowDown') mark.cy = clamp(mark.cy + d);
    else if (e.key === '+' || e.key === '=') resize(mark.r + d);
    else if (e.key === '-') resize(mark.r - d);
    else return;
    e.preventDefault();
    paint();
  });

  async function submit(e) {
    e.preventDefault();
    if (!mark || busy || save.disabled) return;
    if (!name.value.trim()) { err.textContent = 'Give this creature a name first.'; return; }
    busy = save.disabled = radius.disabled = name.disabled = true;
    err.textContent = '';
    try {
      if (!(await ensureExplorer()) || !alive) return;
      const r = await api('/creatures', { method: 'POST', body: { x, y, zoom: path, ...mark, name: name.value } });
      if (alive) { go('/c/' + r.id); toast('Registered · ' + accession(r.id)); }
    } catch (ex) {
      err.replaceChildren(ex.message);
      if (ex.data?.id) err.append(' ', h('a', { href: '/c/' + ex.data.id, 'data-nav': true }, 'View creature'));
    } finally {
      busy = save.disabled = radius.disabled = name.disabled = false;
    }
  }

  async function load(url, current) {
    const r = await api(url);
    if (!current()) return;
    creatures = r.creatures; nearby = r.nearby || creatures;
    paint();
    if (!path && r.explored) explored.textContent = 'First explored ' +
      (r.explored.first_by ? 'by ' + r.explored.first_by + ' ' : '') + 'on ' + date(r.explored.first_at);
    list.replaceChildren(h('h2', {}, 'Records in this view', h('small', {}, ' / ' + creatures.length)),
      creatures.length ? h('ul', { class: 'found' }, creatures.map(c => h('li', {},
        h('a', { href: '/c/' + c.id, 'data-nav': true }, creatureCanvas(c, 120),
          h('span', {}, c.name, h('small', {}, accession(c.id) + ' · ' + c.explorer)), '↗'))))
        : h('p', { class: 'mu' }, 'No forms registered at this depth.'));
  }
  function escape(e) {
    if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]') || hunt.active()) return;
    if (mark) cancel();
    else if (inspecting) inspect.click();
    else if (zoom.moving()) zoom.pause();
    else locationBar.firstChild.click();
  }
  addEventListener('keydown', escape);
  return () => { removeEventListener('keydown', escape); alive = false; zoom.destroy(); };
}
