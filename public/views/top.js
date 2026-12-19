import { h, api, fmt, creatureCard } from '../app.js';

export default function topView(view) {
  const body = h('div', {}, h('p', { class: 'mu' }, 'Counting…'));
  view.append(h('div', { class: 'wrap' }, h('h1', {}, 'Leaderboard'), body));
  let alive = true;

  api('/top').then((t) => {
    if (!alive) return;
    body.replaceChildren(
      h('h2', {}, 'Most convincing creatures'),
      t.ranked.length
        ? h('div', { class: 'grid' }, t.ranked.map((c, i) => creatureCard(c, `${i + 1}. · ${fmt(Math.round(c.elo))} · by ${c.explorer}`)))
        : h('p', { class: 'mu' }, 'A creature is ranked after five battles. ', h('a', { href: '/battle', 'data-nav': true }, 'Start a battle'), '.'),
      h('h2', {}, 'Newest finds'),
      t.fresh.length
        ? h('div', { class: 'grid' }, t.fresh.map((c) => creatureCard(c)))
        : h('p', { class: 'mu' }, 'The bestiary is still empty. ', h('a', { href: '/atlas', 'data-nav': true }, 'Find the first creature'), '.'),
      h('h2', {}, 'Explorers'),
      t.explorers.length
        ? h('table', {},
            h('thead', {}, h('tr', {}, h('th', {}, 'Explorer'), h('th', { class: 'n' }, 'Creatures'), h('th', { class: 'n' }, 'Tiles first explored'))),
            h('tbody', {}, t.explorers.map((e) => h('tr', {}, h('td', {}, e.name), h('td', { class: 'n' }, fmt(e.creatures)), h('td', { class: 'n' }, fmt(e.tiles))))))
        : h('p', { class: 'mu' }, 'No explorers yet.'));
  }).catch((e) => { if (alive) body.replaceChildren(h('p', { class: 'err' }, e.message)); });

  return () => { alive = false; };
}
