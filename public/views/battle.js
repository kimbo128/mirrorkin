import { h, api, creatureCanvas } from '../app.js';

function voterId() {
  let v = localStorage.getItem('mk-voter');
  if (!v) { v = crypto.randomUUID(); localStorage.setItem('mk-voter', v); }
  return v;
}

export default function battleView(view) {
  const duel = h('div', { class: 'duel' });
  const note = h('p', { class: 'mu', role: 'status' }, ' ');
  view.append(h('div', { class: 'wrap arena' },
    h('p', { class: 'kicker' }, 'Battle'),
    h('h1', {}, 'Which creature do you see more clearly?'),
    h('p', { class: 'mu' }, 'Tap a creature or use the left and right arrow keys to vote. Each vote affects both ratings.'),
    duel, note));
  let alive = true, busy = false, pair = null;

  async function next() {
    const p = await api('/battle');
    if (!alive) return;
    pair = p;
    if (!p) {
      duel.replaceChildren();
      note.replaceChildren('A battle needs at least two creatures. ', h('a', { href: '/atlas', 'data-nav': true }, 'Go find some'), '.');
      return;
    }
    duel.replaceChildren(...p.map((c) => h('button', { onclick: () => pick(c.id), 'aria-label': `Pick ${c.name}` },
      creatureCanvas(c, 420), h('span', {}, c.name))));
  }

  async function pick(winner) {
    if (busy || !pair) return;
    busy = true;
    const [a, b] = pair;
    [...duel.children].forEach((el, i) => el.classList.add(pair[i].id === winner ? 'won' : 'lost'));
    try {
      const r = await api('/battle', { method: 'POST', body: { a: a.id, b: b.id, winner, voter: voterId() } });
      note.textContent = r.counted ? '' : 'You already judged these two. This one did not count.';
    } catch (e) {
      note.textContent = e.message;
    }
    setTimeout(() => { busy = false; if (alive) next().catch(() => {}); }, 450);
  }

  const keys = (e) => {
    if (!pair || e.target.closest('input')) return;
    if (e.key === 'ArrowLeft') pick(pair[0].id);
    if (e.key === 'ArrowRight') pick(pair[1].id);
  };
  addEventListener('keydown', keys);
  next().catch((e) => { note.textContent = e.message; });
  return () => { alive = false; removeEventListener('keydown', keys); };
}
