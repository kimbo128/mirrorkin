import { h, api, fmt, creatureCard } from '../app.js';

export default function topView(view) {
  const content = h('section', { class: 'results', 'aria-live': 'polite' }, 'Opening the bestiary…');
  const filters = h('div', { class: 'switcher', 'aria-label': 'Show results' });
  view.append(h('div', { class: 'wrap ledger' },
    h('p', { class: 'kicker' }, 'Community bestiary'),
    h('h1', {}, 'Leaderboard'), filters, content));
  let alive = true;
  api('/top').then(({ fresh, ranked, explorers }) => {
    if (!alive) return;
    const empty = (text, href, action) => h('div', { class: 'empty' },
      h('p', { class: 'mu' }, text), h('a', { class: 'btn primary', 'data-nav': true, href }, action));
    const sections = {
      'Recent finds': () => fresh.length
        ? h('div', { class: 'grid' }, fresh.map(c => creatureCard(c)))
        : empty('No creatures have been named yet.', '/atlas', 'Start the hunt'),
      'Top creatures': () => ranked.length
        ? h('div', { class: 'grid' }, ranked.map((c, i) =>
          creatureCard(c, `#${i + 1} · ${fmt(Math.round(c.elo))} Elo · by ${c.explorer}`)))
        : empty('A creature enters the rankings after five battles.', '/battle', 'Visit the arena'),
      'Explorers': () => explorers.length
        ? h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, 'Explorer'), h('th', { class: 'n' }, 'Creatures'), h('th', { class: 'n' }, 'First visits'))),
          h('tbody', {}, explorers.map(e => h('tr', {}, h('td', {}, e.name), h('td', { class: 'n' }, fmt(e.creatures)), h('td', { class: 'n' }, fmt(e.tiles))))))
        : empty('No explorers have chosen a name yet.', '/you', 'Choose your name'),
    };
    for (const [label, render] of Object.entries(sections)) {
      const tab = h('button', { class: 'btn', onclick: () => {
        for (const el of filters.children) el.setAttribute('aria-pressed', String(el === tab));
        content.replaceChildren(render());
      } }, label);
      filters.append(tab);
    }
    filters.children[ranked.length ? 1 : 0].click();
  }).catch(e => { if (alive) content.textContent = e.message; });
  return () => { alive = false; };
}
