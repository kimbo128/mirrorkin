import { accession } from './observation.js';
import { cropOf } from './record.js';
import { tile } from './painter.js';

// ---------- small helpers ----------

/** h('a', {href: '/atlas'}, 'text', child) — builds DOM without innerHTML, so names are always plain text. */
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}

export const fmt = (n) => Number(n).toLocaleString('en-US');
export const fmtCoord = (n) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('en-US').replace(/,/g, '\u2009');
export const address = (x, y, zoom = '') =>
  (zoom ? 'MK2' : 'MK1') + ' · ' + fmtCoord(x) + ' · ' + fmtCoord(y) + (zoom ? ' · ' + zoom : '');
export const date = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('on'), 2800);
}

// Briefly reuse complete record metadata when following a map or list link.
const recent = new Map();
export function recordById(id) {
  const entry = recent.get(Number(id));
  return entry && performance.now() < entry.until ? Promise.resolve(entry.c) : api('/creatures/' + id);
}

export async function api(path, opts = {}) {
  const headers = { 'content-type': 'application/json' };
  const key = localStorage.getItem('mk-key');
  if (key) headers['x-explorer-key'] = key;
  const res = await fetch('/api' + path, {
    method: opts.method || 'GET',
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong.'), { status: res.status, data });
  const list = data?.fresh || data?.creatures;
  if (Array.isArray(list)) {
    for (const c of list) if (c.explorer && c.created_at) {
      recent.set(c.id, { c, until:performance.now()+30000 });
      if (recent.size>2500) recent.delete(recent.keys().next().value);
    }
  }
  return data;
}

// ---------- explorer identity: a name and a secret key, no account ----------

export const myName = () => localStorage.getItem('mk-name');

export function setExplorer(name, key) {
  localStorage.setItem('mk-name', name);
  localStorage.setItem('mk-key', key);
  updateYou();
}

export function forgetExplorer() {
  localStorage.removeItem('mk-name');
  localStorage.removeItem('mk-key');
  updateYou();
}

function updateYou() {
  document.getElementById('youLink').textContent = myName() || 'Explorer';
}

/** Makes sure this browser has an explorer name. Resolves false if the person cancels. */
export function ensureExplorer() {
  if (localStorage.getItem('mk-key')) return Promise.resolve(true);
  return new Promise((resolve) => {
    const input = h('input', { id: 'exName', maxlength: 32, autocomplete: 'nickname', required: true });
    const err = h('p', { class: 'err', role: 'alert' });
    const dlg = h('dialog', { 'aria-labelledby': 'exTitle' },
      h('form', { method: 'dialog', onsubmit: submit },
        h('h2', { id: 'exTitle' }, 'Choose your explorer name'),
        h('p', { class: 'mu' }, 'Your finds are credited to this name. No account, no email.'),
        h('label', { for: 'exName' }, 'Explorer name'),
        input,
        err,
        h('div', { class: 'row' },
          h('button', { class: 'btn primary', type: 'submit' }, 'Start exploring'),
          h('button', { class: 'btn ghost', type: 'button', onclick: () => dlg.close() }, 'Cancel')),
        h('p', { class: 'mu small' }, 'Already have a key from another device? ', h('a', { href: '/you', 'data-nav': true, onclick: () => dlg.close() }, 'Use it here'), '.')));
    let done = false;
    async function submit(e) {
      e.preventDefault();
      err.textContent = '';
      try {
        const r = await api('/explorers', { method: 'POST', body: { name: input.value } });
        setExplorer(r.name, r.key);
        done = true;
        dlg.close();
        toast(`Welcome, ${r.name}. Your key is on the “${r.name}” page.`);
      } catch (ex) {
        err.textContent = ex.message;
      }
    }
    dlg.addEventListener('close', () => { dlg.remove(); resolve(done); });
    document.body.append(dlg);
    api('/explorers/suggest').then((r) => { if (!input.value) input.value = r.name; }).catch(() => {});
    dlg.showModal();
  });
}

export const realmCoords = [[10, -5], [-12, -20], [3, -5], [2, -15]];

// ---------- creature pictures ----------

export { cropOf };

/** A canvas showing one creature, cropped around its circle. */
export function creatureCanvas(c, px = 360) {
  const cv = h('canvas', { width: px, height: px, role: 'img', 'aria-label': `${c.name}, a creature in tile ${c.x}, ${c.y}` });
  const sizes = px >= 600 ? [384, 1536] : [px <= 120 ? 384 : 512];
  let drawn = 0;
  for (const size of sizes) tile(c.x, c.y, size, c.zoom).then(src => {
    if (size <= drawn) return;
    drawn = size;
    const [x0, y0, s] = cropOf(c);
    const g = cv.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, x0 * size, y0 * size, s * size, s * size, 0, 0, px, px);
  });
  return cv;
}

export function creatureCard(c, sub) {
  return h('a', { class: 'cc', href: `/c/${c.id}`, 'data-nav': true },
    creatureCanvas(c, 400),
    h('div', {}, h('b', {}, c.name), h('small', {}, sub ?? `${accession(c.id)} · by ${c.explorer}`)));
}

// Keep the map position while browsing a tile and its creatures.
let flight;
export function atlasLink(x, y) {
  return h('a', { href: history.state?.atlas || `/atlas?x=${x}&y=${y}&z=5`, 'data-nav': true }, '← Atlas');
}

export function enterTile(n, canvas) {
  const r = canvas.getBoundingClientRect();
  flight = { x: n.info.x, y: n.info.y, left: r.left + n.sx, top: r.top + n.sy, radius: n.r, image: n.image };
  go(`/t/${n.info.x}/${n.info.y}`);
}

export function arrive(stage, image, x, y) {
  const source = flight;
  flight = null;
  if (!source?.image || source.x !== x || source.y !== y) return;
  image.getContext('2d').drawImage(source.image, 0, 0, image.width, image.height);
  stage.querySelector('.loading').hidden = true;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  requestAnimationFrame(() => {
    if (!stage.isConnected) return;
    const r = stage.getBoundingClientRect();
    const dx = source.left - r.left - r.width / 2;
    const dy = source.top - r.top - r.height / 2;
    stage.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${2 * source.radius / r.width})`, opacity: .65, borderRadius: '0' },
      { transform: 'none', opacity: 1, borderRadius: '2px' }
    ], { duration: 235, easing: 'cubic-bezier(.18,.72,.18,1)' });
  });
}


// ---------- router ----------

const routes = [
  [/^\/atlas\/?$/, 'atlas', () => import('./views/atlas.js')],
  [/^\/t\/(-?\d+)\/(-?\d+)\/?$/, 'atlas', () => import('./views/tile.js')],
  [/^\/c\/(\d+)\/?$/, 'atlas', () => import('./views/creature.js')],
  [/^\/battle\/?$/, 'battle', () => import('./views/battle.js')],
  [/^\/top\/?$/, 'top', () => import('./views/top.js')],
  [/^\/about\/?$/, 'about', () => import('./views/about.js')],
  [/^\/you\/?$/, 'you', () => import('./views/you.js')],
];

let cleanup = null;
let seq = 0;

async function show() {
  // Preserve atlas bookmarks from before the cover page.
  if (location.pathname === '/' || location.pathname === '/atlas/') {
    history.replaceState(null, '', '/atlas' + location.search);
  }
  const path = location.pathname;
  const view = document.getElementById('view');
  const my = ++seq;
  const hit = routes.find(([re]) => re.test(path));

  document.querySelectorAll('header a[data-route]').forEach((a) => a.toggleAttribute('aria-current', false));
  if (cleanup) { cleanup(); cleanup = null; }
  if (!hit) {
    view.replaceChildren();
    view.append(h('div', { class: 'wrap' }, h('h1', {}, 'Nothing lives here'), h('p', {}, h('a', { href: '/atlas', 'data-nav': true }, 'Back to the atlas'))));
    return;
  }
  const [re, nav, load] = hit;
  document.querySelector(`header a[data-route="${nav}"]`)?.setAttribute('aria-current', 'page');
  const oldStage = path === '/atlas' && view.querySelector('.stage');
  const from = oldStage ? oldStage.getBoundingClientRect() : null;
  const mod = await load();
  if (my !== seq) return;
  // Leave the previous image in place until the next module has loaded.
  view.replaceChildren();
  document.title = 'Mirrorkin – Field Atlas';
  cleanup = mod.default(view, path.match(re).slice(1)) || null;
  window.scrollTo(0, 0);
  if (from && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const cell = view.querySelector('.scope');
    if (!cell) return;
    const box = cell.getBoundingClientRect();
    const query = new URLSearchParams(location.search);
    const size = Number(query.get('s')) || 266;
    const x = box.left + box.width/2 - Number(query.get('dx'))*size;
    const y = box.top + box.height/2 - Number(query.get('dy'))*size;
    oldStage.inert = true;
    Object.assign(oldStage.style,{position:'fixed',left:from.left+'px',top:from.top+'px',width:from.width+'px',pointerEvents:'none'});
    document.body.append(oldStage);
    const end = 'translate('+(x-from.left-from.width/2)+'px,'+(y-from.top-from.height/2)+'px) scale('+size/from.width+')';
    const motion = oldStage.animate([{opacity:1},{transform:end,opacity:0}],{duration:210,easing:'ease-out'});
    motion.finished.finally(()=>oldStage.remove());
  }
}

export function go(path) {
  const atlas = location.pathname.startsWith('/atlas') ? location.pathname + location.search : history.state?.atlas;
  if (path === '/atlas' && atlas) path = atlas;
  history.pushState(/^\/(c|t)\//.test(path) ? { atlas } : null, '', path);
  transition();
}

function transition() { show(); }

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-nav]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  go(a.getAttribute('href'));
});
addEventListener('popstate', transition);

updateYou();
show();
