import { h, api, address, date, toast, ensureExplorer, go, cropOf, creatureCanvas, atlasLink, arrive } from '../app.js';
import { tile } from '../painter.js';
import { tileInfo, validCoord } from '../mk1.js';

const SIZE = 768;
const clamp = (v) => Math.max(0, Math.min(1, v));

export default function tileView(view, [xs, ys]) {
  const x = Number(xs), y = Number(ys);
  if (!validCoord(x) || !validCoord(y)) {
    view.append(h('div', { class: 'wrap' }, h('h1', {}, 'Beyond the edge of the atlas')));
    return;
  }
  const info = tileInfo(x, y);
  document.title = info.realmName + ' – Mirrorkin';
  let creatures = [], mark = null, drag = null, alive = true, busy = false;
  const image = h('canvas', { width: SIZE, height: SIZE, 'aria-hidden': true });
  const ink = h('canvas', { class: 'ink', width: SIZE, height: SIZE, tabindex: 0,
    'aria-label': 'Mark a demon. Tap or press Enter to start, arrows to move, plus or minus to resize, Escape to cancel.' });
  const loading = h('div', { class: 'loading' }, 'Looking into the dark…');
  const stage = h('div', { class: 'stage' }, image, ink,
    h('div', { class: 'seam' }), h('div', { class: 'veil' }, 'This half is a reflection.'), loading);
  const mirror = h('button', { class: 'btn ghost', 'aria-pressed': 'false', onclick: () => {
    mirror.setAttribute('aria-pressed', String(stage.classList.toggle('open')));
  } }, 'Mirror axis');
  const preview = h('canvas', { width: 180, height: 180, 'aria-label': 'Portrait preview' });
  const radius = h('input', { type: 'range', min: 2, max: 50, step: .5, 'aria-label': 'Circle size',
    oninput: () => { if (mark) { mark.r = +radius.value / 100; paint(); } } });
  const name = h('input', { id: 'cName', maxlength: 40, autocomplete: 'off', placeholder: 'Name the demon', required: true });
  const err = h('p', { class: 'err', role: 'alert' });
  const save = h('button', { class: 'btn primary', type: 'submit' }, 'Bind to bestiary');
  const editor = h('form', { class: 'editor', hidden: true, onsubmit: submit },
    h('div', { class: 'adjust' }, preview, h('div', {},
      h('b', {}, 'Adjust the seal'), radius,
      h('small', { class: 'mu' }, 'Drag the centre to move. Pull the rim to resize.'))),
    h('label', { for: 'cName' }, 'Demon name'), name, err,
    h('div', { class: 'row' }, save, h('button', { class: 'btn ghost', type: 'button', onclick: cancel }, 'Cancel')));
  const intro = h('div', { class: 'invitation' },
    h('p', {}, 'Find the face hiding in the mirror. Tap its centre, then draw the seal around it.'),
    h('button', { class: 'btn primary', onclick: () => { start(.5, .5); ink.focus(); } }, '⊕  Place a seal'));
  const list = h('div');
  const explored = h('p', { class: 'mu small below' });
  const step = (a, b, label, arrow) => validCoord(a) && validCoord(b) &&
    h('a', { class: 'btn ghost', href: `/t/${a}/${b}`, 'data-nav': true, 'aria-label': label, title: label }, arrow);
  const tools = h('div', { class: 'tile-tools' }, mirror,
    h('div', {}, step(x - 1, y, 'West', '←'), step(x, y - 1, 'North', '↑'), step(x, y + 1, 'South', '↓'), step(x + 1, y, 'East', '→')));
  view.append(h('div', { class: 'wrap hunt' },
    h('div', { class: 'crumbs' }, atlasLink(x, y), h('span', { class: 'addr' }, address(x, y))),
    h('div', { class: 'tilepage' }, h('div', {}, stage, tools),
      h('section', { class: 'notes' }, h('p', { class: 'kicker' }, 'Demon hunt'),
        h('h1', {}, info.realmName), editor, intro, list, explored))));
  arrive(stage, image, x, y);
  tile(x, y, SIZE).then(src => {
    if (!alive) return;
    image.getContext('2d').drawImage(src, 0, 0);
    loading.remove();
    paint();
  });

  function paint() {
    const g = ink.getContext('2d');
    g.clearRect(0, 0, SIZE, SIZE);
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
      g.fillStyle = '#ea3746';
      for (const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        g.beginPath();
        g.arc(c.cx + a * c.r, c.cy + b * c.r, (mark ? 5 : 3) * unit, 0, Math.PI * 2);
        g.fill(); g.stroke();
      }
    }
    if (mark) {
      // A second broken ring makes the draggable seal visible on pale and dark noise.
      g.lineWidth = 1.5 * unit;
      g.strokeStyle = '#ff5960';
      g.setLineDash([unit * 2, unit * 5]);
      g.beginPath();
      g.arc(mark.cx, mark.cy, mark.r + unit * 9, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
    if (!mark) return;
    radius.value = mark.r * 100;
    const [left, top, side] = cropOf(mark);
    preview.getContext('2d').drawImage(image, left * SIZE, top * SIZE, side * SIZE, side * SIZE, 0, 0, 180, 180);
  }

  function start(cx, cy) {
    mark = { cx, cy, r: .13 };
    editor.hidden = false;
    intro.hidden = tools.hidden = true;
    stage.classList.remove('open');
    mirror.setAttribute('aria-pressed', 'false');
    err.textContent = '';
    paint();
  }
  function cancel() {
    if (busy) return;
    mark = drag = null;
    editor.hidden = true;
    intro.hidden = tools.hidden = false;
    name.value = '';
    paint();
  }
  const pos = e => {
    const r = ink.getBoundingClientRect();
    return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
  };
  const resize = r => { mark.r = Math.min(.5, Math.max(.02, r)); };
  ink.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || busy) return;
    const [u, v] = pos(e);
    ink.focus({ preventScroll: true });
    ink.setPointerCapture(e.pointerId);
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
  ink.addEventListener('pointermove', e => {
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
  ink.addEventListener('pointerup', e => {
    if (!e.isPrimary) return;
    if (drag?.hit) go('/c/' + drag.hit.id);
    drag = null;
  });
  ink.addEventListener('pointercancel', () => { drag = null; });
  ink.addEventListener('keydown', e => {
    if (busy) return;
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
    if (!mark || busy) return;
    if (!name.value.trim()) { err.textContent = 'Give your demon a name first.'; return; }
    busy = save.disabled = radius.disabled = name.disabled = true;
    err.textContent = '';
    try {
      if (!(await ensureExplorer()) || !alive) return;
      const r = await api('/creatures', { method: 'POST', body: { x, y, ...mark, name: name.value } });
      if (alive) { go('/c/' + r.id); toast('Added to the bestiary'); }
    } catch (ex) {
      err.replaceChildren(ex.message);
      if (ex.data?.id) err.append(' ', h('a', { href: '/c/' + ex.data.id, 'data-nav': true }, 'View demon'));
    } finally {
      busy = save.disabled = radius.disabled = name.disabled = false;
    }
  }

  async function load() {
    const r = await api(`/tiles/${x}/${y}`);
    if (!alive) return;
    creatures = r.creatures;
    paint();
    if (r.explored) explored.textContent = 'First explored ' +
      (r.explored.first_by ? 'by ' + r.explored.first_by + ' ' : '') + 'on ' + date(r.explored.first_at);
    list.replaceChildren(h('h2', {}, 'Sightings', h('small', {}, ' / ' + creatures.length)),
      creatures.length ? h('ul', { class: 'found' }, creatures.map(c => h('li', {},
        h('a', { href: '/c/' + c.id, 'data-nav': true }, creatureCanvas(c, 120),
          h('span', {}, c.name, h('small', {}, 'by ' + c.explorer)), '↗'))))
        : h('p', { class: 'mu' }, 'No demon has been named here.'));
  }
  api(`/tiles/${x}/${y}/visit`, { method: 'POST' }).catch(() => {}).then(() => alive && load())
    .catch(() => { if (alive) list.textContent = 'Could not load sightings.'; });
  return () => { alive = false; };
}
