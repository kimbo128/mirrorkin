import { h } from '../app.js';

const REPO = 'https://github.com/kimbo128/mirrorkin';

export default function aboutView(view) {
  const a = (href, text) => h('a', { href }, text);
  const nav = (href, text) => h('a', { href, 'data-nav': true }, text);
  view.append(h('div', { class: 'wrap prose guidebook' },
    h('p', { class: 'kicker' }, 'Field guide'),
    h('h1', {}, 'About Mirrorkin'),
    h('p', {}, 'Every time a mirror breaks, a little of the world behind it leaks through. We call the things that slip out Mirrorkin. Some are ghosts. Some are demons. One is quite clearly a duck.'),
    h('p', {}, 'Pip the dragonfly flew straight into the glass. Help her piece her reflection back together by finding three matching patterns in each realm. Open the Journal to choose a trail.'),
    h('p', {}, 'Mirrorkin is an endless world of mirrored noise, and a shared bestiary of the creatures people find in it.'),
    h('p', {}, 'Ever seen a face in a cloud? That experience is called pareidolia. In Mirrorkin, two people can look at the same patch of noise and see entirely different creatures.'),

    h('a', { class: 'btn primary compass', href: '/', 'data-nav': true }, 'Start hunting'),
    h('h2', {}, 'Memory chase'),
    h('p', {}, 'On the ', nav('/atlas', 'Atlas'), ', tap the little runaway on the glowing portal. Watch where it jumps, then repeat its route. Each round adds one jump. Catch all four runaways to fill the top row of your Journal. These badges stay in this browser and are separate from public finds.'),
    h('h2', {}, 'How it works'),
    h('ul', {},
      h('li', {}, 'Scroll to magnify a detail five times. Each step selects one square of a 5 × 5 grid. Follow the centre for a mirror image or explore either side for an asymmetric view.'),
      h('li', {}, 'The world is a grid of tiles that never ends. Every tile has an address, such as ', h('span', { class: 'mono' }, 'MK1 · 40 · −7'), '.'),
      h('li', {}, 'Each tile is computed from its address alone, in your browser. Only the left half is computed; the right half is its mirror image. Neighbouring tiles share a realm, so the map forms regions: Abyssal Drift, Stone Reach, Ember Nebula and Ink Marsh.'),
      h('li', {}, 'MK1 draws the original tile. MK2 refines the selected area with finer layers of warped noise. Each letter in the address records a step from A at the top left to Y at the bottom right. M is the centre. Paste the address into the atlas to return.'),
      h('li', {}, 'When you see a creature, tap it, size the circle and give it a name. If someone already found the same creature, the first explorer keeps it.'),
      h('li', {}, 'In ', nav('/battle', 'Battle'), ' two creatures meet; you pick the more convincing one. Ratings follow the Elo rule, and a creature is ranked after five battles.')),

    h('h2', {}, 'Verify a picture'),
    h('p', {}, 'Select JSON below a picture to download its coordinates, zoom path and SHA-256 checksum. In a local copy of the project, run ', h('code', {}, 'node verify.mjs file.json'), ' to redraw the source pixels and check the crop. This checks the image, not who found it.'),
    h('h2', {}, 'Explorers'),
    h('p', {}, 'There are no accounts. You choose an explorer name, and your browser keeps a secret key for it. To use the same name on another device, copy the key from ', nav('/you', 'your page'), '. Whoever holds the key contributes under that name, so keep it to yourself.'),
    h('p', {}, 'Names of creatures and explorers are chosen freely. They are reviewed from time to time, and names that insult or hurt people are removed.'),

    h('h2', {}, 'Privacy'),
    h('ul', {},
      h('li', {}, 'Mirrorkin sets no cookies. Your browser stores your explorer name, your key, a random voter ID your quest progress, saved find IDs and a few preferences. You can delete them in your browser settings.'),
      h('li', {}, 'The server stores your explorer name, a one-way hash of your key, your creatures, the tiles you explored first and your battle choices.'),
      h('li', {}, 'Network addresses are only kept as one-way hashes, to count each vote once and to slow down abuse. There is no tracking and no advertising.')),

    h('h2', {}, 'Open source, open data'),
    h('p', {}, 'The code, including the generator that draws the world, is open source under the MIT licence: ', a(REPO, 'github.com/kimbo128/mirrorkin'), '. Anyone can check that an address gives the same picture.'),
    h('p', {}, 'The bestiary itself is open data under CC BY 4.0: ', a('/api/export.json', 'download all creatures as JSON'), '.'),
    h('p', {}, 'Problems, ideas, a name that should go? ', a(REPO + '/issues', 'Open an issue on GitHub'), '.'),
    h('p', { class: 'mu small' }, 'Inspired by ', a('https://www.threebodyorbits.com', 'Three Body Orbits'), ', an atlas of periodic three-body orbits.')));
}
