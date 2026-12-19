import { h, api, address, date, toast, ensureExplorer, myName } from '../app.js';
import { tile } from '../painter.js';
import { tileInfo } from '../mk1.js';

const SIZE = 640;

export default function tileView(view, [xs, ys]) {
  const x = Number(xs), y = Number(ys);
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) {
    view.append(h('div', { class: 'wrap' }, h('h1', {}, 'This tile is beyond the edge'), h('p', {}, 'Coordinates go up to ±9,007,199,254,740,991.')));
    return;
  }
  const info = tileInfo(x, y);
  document.title = `Tile ${x}, ${y} – Mirrorkin`;

  let creatures = [];
  let pending = null; // { cx, cy, r } in tile units 0..1
  let alive = true;

  const img = h('canvas', { width: SIZE, height: SIZE, 'aria-hidden': 'true' });
  const ink = h('canvas', { class: 'ink', width: SIZE, height: SIZE, role: 'img', 'aria-label': `Tile ${x}, ${y}. Click or tap a creature to mark it.` });
  const loading = h('div', { class: 'loading' }, 'Drawing the tile…');
  const labels = h('div', { class: 'labels', 'aria-hidden': true });
  const stage = h('div', { class: 'stage' }, img, ink, labels, h('div', { class: 'seam' }),
    h('div', { class: 'veil' }, 'Only the left half is computed. The right half is its mirror image.'), loading);
  const mirrorBtn = h('button', { class: 'btn', 'aria-pressed': 'false', onclick: () => {
    const open = stage.classList.toggle('open');
    mirrorBtn.setAttribute('aria-pressed', String(open));
  } }, 'Reveal the mirror');

  const nameInput = h('input', { id: 'cName', maxlength: 40, autocomplete: 'off', placeholder: 'e.g. The Lantern Keeper' });
  const err = h('p', { class: 'err', role: 'alert' });
  const form = h('form', { class: 'card', hidden: true, onsubmit: submit },
    h('label', { for: 'cName' }, 'What is it called?'),
    nameInput,
    err,
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', type: 'submit' }, 'Add to the bestiary'),
      h('button', { class: 'btn ghost', type: 'button', onclick: cancel }, 'Cancel')));
  const exploredEl = h('p', { class: 'mu' }, ' ');
  const listEl = h('div');

  const nb = (dx, dy, cls, label, arrow) => h('a', { class: `btn ${cls}`, href: `/t/${x + dx}/${y + dy}`, 'data-nav': true, 'aria-label': label }, arrow);

  view.append(h('div', { class: 'wrap' },
    h('div', { class: 'crumbs' },
      h('a', { href: `/atlas?x=${x}&y=${y}&z=4`, 'data-nav': true }, '← Atlas'),
      h('span', { class: 'addr' }, address(x, y))),
    h('div', { class: 'tilepage' },
      h('div', {}, stage, h('div', { class: 'row below' }, mirrorBtn)),
      h('div', {},
        h('p', { class: 'kicker' }, 'Field notes'),
        h('h1', {}, info.realmName),
        exploredEl,
        h('p', {}, 'See a face or a creature? ', h('b', {}, 'Tap it'), ' on the picture. Drag to size the circle.'),
        form,
        h('h2', {}, 'Creatures here'),
        listEl,
        h('h2', {}, 'Neighbours'),
        h('div', { class: 'pad' },
          nb(0, -1, 'n', 'North', '↑'), nb(-1, 0, 'w', 'West', '←'), nb(1, 0, 'e', 'East', '→'), nb(0, 1, 's', 'South', '↓'))))));

  // ---------- picture ----------
  tile(x, y, SIZE).then((c) => {
    if (!alive) return;
    img.getContext('2d').drawImage(c, 0, 0);
    loading.remove();
  });

  function drawInk() {
    const g = ink.getContext('2d');
    g.clearRect(0, 0, SIZE, SIZE);
    for (const c of creatures) {
      g.setLineDash([9, 6]);
      g.lineWidth = 2.5;
      g.strokeStyle = '#ff995c';
      g.beginPath(); g.arc(c.cx * SIZE, c.cy * SIZE, c.r * SIZE, 0, Math.PI * 2); g.stroke();
    }
    if (pending) {
      g.setLineDash([]);
      g.lineWidth = 3;
      g.strokeStyle = '#fff';
      g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 8;
      g.beginPath(); g.arc(pending.cx * SIZE, pending.cy * SIZE, pending.r * SIZE, 0, Math.PI * 2); g.stroke();
      g.shadowBlur = 0;
    }
  }

  // ---------- marking ----------
  let down = null;
  const pos = (e) => {
    const r = ink.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  ink.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    const [u, v] = pos(e);
    down = { u, v };
    pending = { cx: u, cy: v, r: 0.08 };
    ink.setPointerCapture(e.pointerId);
    drawInk();
  });
  ink.addEventListener('pointermove', (e) => {
    if (!down) return;
    const [u, v] = pos(e);
    const d = Math.hypot(u - down.u, v - down.v);
    if (d > 0.02) { pending.r = Math.max(0.03, Math.min(0.5, d)); drawInk(); }
  });
  ink.addEventListener('pointerup', () => {
    if (!down) return;
    down = null;
    pending.cx = Math.min(1, Math.max(0, pending.cx));
    pending.cy = Math.min(1, Math.max(0, pending.cy));
    form.hidden = false;
    err.textContent = '';
    nameInput.focus({ preventScroll: true });
    form.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });

  function cancel() {
    pending = null;
    form.hidden = true;
    drawInk();
  }

  async function submit(e) {
    e.preventDefault();
    err.textContent = '';
    if (!pending) return;
    if (!nameInput.value.trim()) { err.textContent = 'Give your creature a name first.'; nameInput.focus(); return; }
    if (!(await ensureExplorer())) return;
    try {
      const r = await api('/creatures', { method: 'POST', body: { x, y, cx: pending.cx, cy: pending.cy, r: pending.r, name: nameInput.value } });
      toast(`“${nameInput.value.trim()}” is creature #${r.id} of the bestiary.`);
      nameInput.value = '';
      cancel();
      load();
    } catch (ex) {
      err.replaceChildren(ex.message);
      if (ex.data?.id) err.append(' ', h('a', { href: `/c/${ex.data.id}`, 'data-nav': true }, 'See it'));
    }
  }

  // ---------- data ----------
  async function load() {
    const r = await api(`/tiles/${x}/${y}`);
    if (!alive) return;
    creatures = r.creatures;
    labels.replaceChildren(...creatures.map((c) => {
      const label = h('span', {}, c.name);
      label.style.left = `${c.cx * 100}%`;
      label.style.top = `min(calc(${(c.cy + c.r) * 100}% + 4px), 100% - 32px)`;
      label.style.transform = `translateX(-${c.cx * 100}%)`;
      return label;
    }));
    drawInk();
    if (r.explored) {
      exploredEl.textContent = r.explored.first_by
        ? `First explored by ${r.explored.first_by} on ${date(r.explored.first_at)}.`
        : `First explored on ${date(r.explored.first_at)}.`;
    }
    listEl.replaceChildren(creatures.length
      ? h('ul', { class: 'found' }, creatures.map((c) => h('li', {},
          h('a', { href: `/c/${c.id}`, 'data-nav': true }, h('span', {}, c.name), h('small', {}, `#${c.id} · ${c.explorer}`)))))
      : h('p', { class: 'mu' }, 'None yet. The first one here is yours.'));
  }

  api(`/tiles/${x}/${y}/visit`, { method: 'POST' }).then((r) => {
    if (r.first && alive) toast(myName() ? `${myName()}, you are the first to set foot on this tile.` : 'You are the first to set foot on this tile.');
  }).catch(() => {}).finally(() => alive && load().catch(() => {}));

  return () => { alive = false; };
}
