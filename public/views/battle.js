import { h, api, creatureCanvas } from '../app.js';

function voterId() {
  let v = localStorage.getItem('mk-voter');
  if (!v) { v = crypto.randomUUID(); localStorage.setItem('mk-voter', v); }
  return v;
}

export default function battleView(view) {
  const duel = h('div', { class: 'duel' });
  const note = h('p', { class: 'mu', role: 'status' }, ' ');
  const heading = h('h1', {}, 'Mirror match');
  const help = h('p', { class: 'mu' }, 'Calling the next pair…');
  view.append(h('div', { class: 'wrap arena' },
    h('p', { class: 'kicker' }, 'The arena'), heading, help, duel, note));
  let alive = true, busy = false, pair = null;

  async function next() {
    const p = await api('/battle');
    if (!alive) return;
    pair = p;
    if (!p) {
      duel.replaceChildren();
      heading.textContent = 'The arena awaits';
      help.textContent = 'Two creatures must be named before the first battle can begin.';
      note.replaceChildren(h('a', { class: 'btn primary compass', href: '/atlas', 'data-nav': true }, 'Hunt the next creature'),
        h('a', { class: 'btn ghost', href: '/top', 'data-nav': true }, 'View discoveries'));
      return;
    }
    help.textContent = 'Which creature do you see more clearly? Select its portrait or use the arrow keys.';
    duel.replaceChildren(...p.map((c, i) => h('button', { onclick: () => pick(c.id), 'aria-label': `Pick ${c.name}` },
      creatureCanvas(c, 512), h('span', {}, h('kbd', {}, i ? '→' : '←'), c.name))));
  }

  async function pick(winner) {
    if (busy || !pair) return;
    busy = true;
    const [a, b] = pair;
    [...duel.children].forEach((el, i) => el.classList.add(pair[i].id === winner ? 'won' : 'lost'));
    try {
      const r = await api('/battle', { method: 'POST', body: { a: a.id, b: b.id, winner, voter: voterId() } });
      note.textContent = r.counted ? 'Vote recorded.' : 'You already judged these two. This one did not count.';
    } catch (e) {
      note.textContent = e.message;
    }
    setTimeout(async () => {
      if (!alive) return;
      try { await next(); } catch (e) { note.textContent = e.message; }
      busy = false;
    }, 600);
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
