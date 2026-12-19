import { h } from '../app.js';
import { tileInfo } from '../mk1.js';
import { tile } from '../painter.js';

const plates = [[10, -5], [-8, -20], [-8, -15], [2, -15]];

function realm([x, y], index) {
  const image = h('span', { class: 'sample', 'aria-hidden': true });
  tile(x, y, 448).then((canvas) => image.append(canvas));
  return h('a', { class: 'realm', href: `/t/${x}/${y}`, 'data-nav': true },
    image, h('span', { class: 'number' }, `0${index + 1}`),
    h('span', { class: 'caption' }, tileInfo(x, y).realmName, h('span', { 'aria-hidden': true }, '↗')));
}

export default function home(view) {
  const far = () => Math.round(Math.random() * 2e6 - 1e6);
  view.append(h('div', { class: 'home' },
    h('section', { class: 'cover' },
      h('div', { class: 'intro' },
        h('p', { class: 'kicker' }, 'A collaborative field guide'),
        h('h1', {}, 'The Noise', h('br'), h('em', {}, 'Bestiary')),
        h('p', { class: 'lead' }, 'Explore an infinite world of mirrored noise. Find hidden creatures, name them, and add them to the shared bestiary.'),
        h('div', { class: 'row' },
          h('a', { class: 'btn primary compass', href: '/atlas', 'data-nav': true }, 'Open the atlas'),
          h('a', { class: 'btn ghost dice', href: `/t/${far()}/${far()}`, 'data-nav': true }, 'Random tile'))),
      h('img', { src: '/moth.webp', width: 1536, height: 1024, alt: 'An illustrated moth with eyespots like a pair of watching eyes', fetchpriority: 'high' })),
    h('section', { class: 'realms' },
      h('h2', {}, 'Explore the realms'),
      h('div', { class: 'plates' }, plates.map(realm)))));
}
