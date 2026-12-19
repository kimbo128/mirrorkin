import { h } from '../app.js';
import { tileInfo } from '../mk1.js';
import { tile } from '../painter.js';

const plates = [[10, -5], [-12, -20], [3, -5], [2, -15]];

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
        h('p', { class: 'kicker' }, 'Mirrorkin · The Noise Bestiary'),
        h('h1', {}, 'Hunt the', h('br'), h('em', {}, 'Demons')),
        h('p', { class: 'lead' }, 'Stare into the noise until something stares back. Trace a seal around the demon you see and bind its name to the bestiary.'),
        h('div', { class: 'row' },
          h('a', { class: 'btn primary compass', href: '/atlas', 'data-nav': true }, 'Enter the atlas'),
          h('a', { class: 'btn ghost dice', href: `/t/${far()}/${far()}`, 'data-nav': true }, 'Random hunt'))),
      h('img', { src: '/dragonfly.webp', width: 1536, height: 1024, alt: 'A red-eyed dragonfly with a skull between its translucent wings', fetchpriority: 'high' })),
    h('section', { class: 'realms' },
      h('h2', {}, 'The four realms'),
      h('div', { class: 'plates' }, plates.map(realm)))));
}
