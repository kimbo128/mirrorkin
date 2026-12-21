import { sprite, caught } from './chase.js';
import { strays } from './trails.js';
import { h, realmCoords, go, api, creatureCanvas } from './app.js';
import { REALMS } from './mk1.js';
import { realms, findPatch, matchDistance } from './lore.js';
import { tile } from './painter.js';

const key = 'mk-pip-1';
export function progress() {
  const saved = localStorage.getItem(key) || '';
  return realms.map((_, i) => /^[0-3]$/.test(saved[i]) ? Number(saved[i]) : 0);
}

function record(i, n) {
  const counts = progress();
  counts[i] = Math.max(counts[i], n);
  localStorage.setItem(key, counts.join(''));
}

const link = i => '/t/' + realmCoords[i].join('/') + '?quest=1';
const total = counts => counts.filter(n => n === 3).length;
const finale = 'Pip lands on the glass. A second Pip lands upside down. “I missed you,” they say together. Then one sticks out her tongue. The other one doesn’t.';

function pins() {
  try {
    return JSON.parse(localStorage.getItem('mk-pins') || '[]').filter(Number.isSafeInteger);
  } catch { return []; }
}

export function pinButton(id) {
  const button = h('button', { class: 'btn', onclick: () => {
    const ids = pins();
    localStorage.setItem('mk-pins', JSON.stringify(ids.includes(id) ? ids.filter(n => n !== id) : [id, ...ids]));
    refresh();
  } });
  function refresh() {
    const pinned = pins().includes(id);
    button.setAttribute('aria-pressed', String(pinned));
    button.textContent = pinned ? '★ In journal' : '☆ Keep in journal';
  }
  refresh();
  return button;
}

// Only store IDs. Names stay current if an entry is moderated.
function collection(book) {
  const ids = pins();
  const list = h('div', { class: 'pins' });
  const more = h('button', { class: 'btn', onclick: load }, 'More saved finds');
  function load() {
    for (const id of ids.splice(0, 6)) {
      const item = h('a', { href: '/c/' + id, 'data-nav': true, onclick: () => book.close() }, '#' + id);
      list.append(item);
      api('/creatures/' + id).then(c => item.replaceChildren(creatureCanvas(c, 120), c.name))
        .catch(() => { item.textContent = '#' + id + ' unavailable'; });
    }
    more.hidden = !ids.length;
  }
  const section = h('section', {}, h('h3', {}, 'Saved finds · ' + ids.length),
    !ids.length && h('p', { class: 'mu' }, 'Open a creature and tap “Keep in journal” to save it here.'), list, more);
  load();
  return section;
}

export function journal() {
  const counts = progress();
  const done = total(counts);
  const book = h('dialog', { class: 'journal', 'aria-label': 'Pip’s journal' });
  book.append(h('div', { class: 'dialog-head' }, h('h2', {}, 'Pip’s journal'),
    h('button', { class: 'btn', 'aria-label': 'Close journal', onclick: () => book.close() }, '×')),
    h('div', { class: 'strays' }, strays.map(([name, fact], i) =>
      h('a', { href: '/atlas?x=' + realmCoords[i][0] + '&y=' + realmCoords[i][1], 'data-nav': true,
        title: caught(i) ? fact : 'Catch in ' + REALMS[i].name, onclick: () => book.close(),
        class: caught(i) ? 'collected' : 'missing' }, sprite(i), name))),
    collection(book),
    h('p', {}, 'I’m Pip. Dragonfly. Excellent pilot. Yesterday I flew into a mirror so hard my reflection broke into four pieces. Now the locals are wearing them.'),
    h('strong', {}, done + ' / 4 pieces recovered'),
    done === 4 ? h('p', { class: 'finale' }, finale) : '');
  realms.forEach((region, i) => {
    const art = h('canvas', { width: 192, height: 192, 'aria-hidden': true });
    const [x, y] = realmCoords[i];
    tile(x, y, 192).then(img => art.getContext('2d').drawImage(img, 0, 0));
    const found = counts[i] === 3;
    const card = h('article', {},
      art, h('div', {}, h('small', {}, REALMS[i].name + '  ·  ' + counts[i] + '/3'),
        h('h3', {}, region.folk), h('p', {}, region.home),
        found && h('p', { class: 'relic' }, '✦ ' + region.relic + ' · ' + region.ending),
        h('a', { href: link(i), 'data-nav': true, onclick: () => book.close() },
          (found ? 'Play again' : counts[i] ? 'Continue' : 'Find ' + region.relic.toLowerCase()) + ' →')));
    card.style.setProperty('--tint', region.colour);
    book.append(card);
  });
  book.append(h('small', { class: 'mu' }, 'Quest progress stays in this browser. No explorer name needed.'));
  book.onclose = () => book.remove();
  document.body.append(book);
  book.showModal();
}

export function quest({ image, ink, stage, game, realm, seed, mirrored, jump, mirror, onClose }) {
  const story = realms[realm];
  let round = 0, target, playing = false, waiting = false;
  const sample = h('canvas', { width: 80, height: 80 });
  const ctx = sample.getContext('2d', { willReadFrequently: true });
  const clue = h('canvas', { width: 200, height: 200, 'aria-label': 'Pattern to find' });
  const hint = h('p', { role: 'status' });
  const title = h('strong');
  const dots = h('span', { class: 'pips' });
  const cursor = h('span', { class: 'aim', hidden: true });
  const bar = h('div', { class: 'challenge', hidden: true }, clue,
    h('div', {}, title, dots, hint),
    h('div', {}, h('button', { class: 'btn', onclick: assist }, 'Hint'),
      h('button', { class: 'btn', onclick: leave }, 'Exit')));
  const card = h('button', { class: 'mission', onclick: start });
  const label = ink.getAttribute('aria-label');
  const result = h('dialog', { class: 'reward', 'aria-label': 'Quest complete' });
  game.append(result);
  stage.append(cursor);
  stage.before(bar);
  game.style.setProperty('--tint', story.colour);
  function update() {
    const count = progress()[realm];
    card.replaceChildren(h('span', {}, count === 3 ? '✓' : '✦'),
      h('span', {}, h('small', {}, 'Pip’s quest · ' + count + '/3'),
        h('strong', {}, count === 3 ? 'Replay ' + story.relic.toLowerCase() : 'Find ' + story.relic.toLowerCase())), '→');
  }
  update();
  function start() {
    if (card.disabled || playing) return;
    round = progress()[realm] % 3;
    playing = true;
    history.replaceState({ ...history.state, quest: true }, '');
    stage.classList.remove('open');
    mirror.setAttribute('aria-pressed', 'false');
    game.classList.add('questing');
    bar.hidden = false;
    ink.setAttribute('aria-label', 'Find the matching patch. Arrow keys move the ring. Enter checks. H gives a hint. Escape exits.');
    ink.focus({ preventScroll: true });
    prepare();
    window.scrollTo(0, 0);
  }
  function leave() {
    if (waiting) return;
    playing = false;
    history.replaceState({ ...history.state, quest: false }, '', location.pathname);
    game.classList.remove('questing');
    bar.hidden = cursor.hidden = true;
    ink.setAttribute('aria-label', label);
    update();
    onClose();
  }
  let u, v;
  function aim(a, b) {
    u = a; v = b;
    cursor.hidden = false;
    cursor.style.left = u * 100 + '%';
    cursor.style.top = v * 100 + '%';
  }
  function prepare() {
    waiting = false;
    cursor.hidden = true;
    u = v = .5;
    ctx.drawImage(image, 0, 0, 80, 80);
    target = findPatch(ctx.getImageData(0, 0, 80, 80).data, seed(), round);
    const span = [.27, .21, .16][round];
    const w = image.width;
    clue.getContext('2d').drawImage(image, (target.u - span / 2) * w, (target.v - span / 2) * w, span * w, span * w, 0, 0, 200, 200);
    title.textContent = story.relic;
    dots.textContent = '◆'.repeat(round) + '◇'.repeat(3 - round);
    hint.textContent = mirrored() ? 'Tap this pattern in the picture. Either side counts.' : 'Tap this exact pattern in the picture.';
    for (const b of bar.querySelectorAll('button')) b.disabled = false;
  }
  function assist() {
    if (waiting) return;
    aim(target.u, target.v);
    hint.textContent = 'Pip circled it. Tap the ring!';
  }
  function guess(a, b) {
    if (waiting) return;
    aim(a, b);
    const d = mirrored() ? matchDistance(a, b, target) : Math.hypot(a - target.u, b - target.v);
    if (d > [.12, .1, .08][round]) {
      if (d < .2) {
        const direction = Math.abs(b - target.v) < .06 ? 'sideways' : b > target.v ? 'higher' : 'lower';
        hint.textContent = 'So close! Try a little ' + direction + '.';
      } else {
        const area = target.v < .4 ? 'top third' : target.v > .6 ? 'bottom third' : 'middle band';
        hint.textContent = 'Cold! Look in the ' + area + '.';
      }
      return;
    }
    round++;
    record(realm, round);
    dots.textContent = '◆'.repeat(round) + '◇'.repeat(3 - round);
    if (round === 3) return finish();
    waiting = true;
    for (const btn of bar.querySelectorAll('button')) btn.disabled = true;
    hint.textContent = round === 1 ? 'Got it! Follow the trail…' : 'One more. No blinking!';
    jump(mirrored() && a > .5 ? 1 - target.u : target.u, target.v);
  }
  function finish() {
    leave();
    const counts = progress();
    const next = counts.findIndex(n => n < 3);
    result.replaceChildren(h('img', { src: '/imp.webp', alt: '' }),
      h('small', {}, total(counts) + ' / 4 pieces recovered'),
      h('h2', {}, story.relic + ' recovered!'), h('p', {}, story.ending),
      next < 0 ? h('p', { class: 'finale' }, finale) : '',
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => { result.close(); next < 0 ? journal() : go(link(next)); } },
          next < 0 ? 'Open journal' : 'Next · ' + REALMS[next].name),
        h('button', { class: 'btn', onclick: () => result.close() }, 'Explore here')));
    result.showModal();
  }
  ink.addEventListener('keydown', e => {
    if (!playing || waiting) return;
    const step = .04;
    if (e.key === 'Escape') leave();
    else if (e.key === 'Enter' || e.key === ' ') guess(u, v);
    else if (e.key.toLowerCase() === 'h') assist();
    else if (e.key === 'ArrowLeft') aim(Math.max(0, u-step), v);
    else if (e.key === 'ArrowRight') aim(Math.min(1, u+step), v);
    else if (e.key === 'ArrowUp') aim(u, Math.max(0, v-step));
    else if (e.key === 'ArrowDown') aim(u, Math.min(1, v+step));
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  });
  return { card, start, prepare, guess, active: () => playing };
}
