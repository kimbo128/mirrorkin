import { h } from '../app.js';

const REPO = 'https://github.com/kimbo128/mirrorkin';

export default function aboutView(view) {
  const a = (href, text) => h('a', { href }, text);
  const nav = (href, text) => h('a', { href, 'data-nav': true }, text);
  view.append(h('div', { class: 'wrap prose guidebook' },
    h('p', { class: 'kicker' }, 'Field guide'),
    h('h1', {}, 'About Mirrorkin'),
    h('p', {}, 'Mirrorkin maps pareidolia, the experience of seeing familiar forms in noise. We record where observers see a creature, how large it appears and at what magnification it emerges.'),
    h('h2', {}, 'Reading the atlas'),
    h('p', {}, 'Each square is a separate generated field. X increases to the right and Y downwards. The top left is U = 0, V = 0. The centre is U = 0.5, V = 0.5. Amber rings mark observations.'),
    h('p', {}, 'Distribution counts registrations per field. Hollow circles show opened fields without records. An opening does not measure search effort. Uneven coverage, repeated visits and the starting location can all produce clusters.'),
    h('p', {}, 'The catalogue plots the distance of each observation from the vertical mirror axis. Filter by region or observer to compare profiles. The export retains the exact path and local circle, because projected positions lose precision at high depth.'),
    h('h2', {}, 'One record per find'),
    h('p', {}, 'The first registration assigns a permanent MK number. The same circle in a reflected or overlapping window points to the existing record. Centres must be closer than 60% of the larger radius and radii must differ by less than that amount. This spatial rule cannot decide whether two people see the same creature.'),
    h('h2', {}, 'How it works'),
    h('ul', {},
      h('li', {}, 'Scroll to magnify a detail five times. Each step selects one square of a 5 × 5 grid. Follow the centre for a mirror image or explore either side for an asymmetric view.'),
      h('li', {}, 'The world is a grid of tiles that never ends. Every tile has an address, such as ', h('span', { class: 'mono' }, 'MK1 · 40 · −7'), '.'),
      h('li', {}, 'Each tile is computed from its address alone, in your browser. The right half mirrors the left. Neighbouring tiles share a realm, so the map forms regions: Abyssal Drift, Stone Reach, Ember Nebula and Ink Marsh.'),
      h('li', {}, 'MK1 draws the original tile. MK2 refines the selected area with finer layers of warped noise. Each letter in the address records a step from A at the top left to Y at the bottom right. M is the centre. Paste the address into the atlas to return.'),
      h('li', {}, 'When you see a creature, tap it, size the circle and give it a name. If someone already found the same creature, the first explorer keeps it.'),
      h('li', {}, 'Use Escape to return to the map. In a field, zooming out at depth zero also returns to the map.')),

    h('h2', {}, 'Verify a picture'),
    h('p', {}, 'Portraits are display crops. Contrast boosts local brightness differences. Switch it off to see the unprocessed crop. PNG exports the displayed portrait. MK1 portraits use a 2304 px render. The standard verification image is always 1536 px for a registration and 1024 px for a field.'),
    h('p', {}, 'Select JSON below a picture to download its coordinates, zoom path and SHA-256 checksum. In a local copy of the project, run ', h('code', {}, 'node verify.mjs file.json'), ' to redraw the source pixels and check the crop. This checks the image, not who found it.'),
    h('h2', {}, 'Explorers'),
    h('p', {}, 'There are no accounts. You choose an explorer name, and your browser keeps a secret key for it. To use the same name on another device, copy the key from ', nav('/you', 'your page'), '. Whoever holds the key contributes under that name, so keep it to yourself.'),
    h('p', {}, 'Names of creatures and explorers are chosen freely. They are reviewed from time to time, and names that insult or hurt people are removed.'),

    h('p', {}, 'Saved records stay in this browser. Find them under Saved in the catalogue. Optional activities are separate from the survey. ',nav('/battle','Compare portraits'),' or ',h('button',{onclick:async()=> (await import('../quest.js')).journal()},'Open story journal')),
    h('h2', {}, 'Privacy'),
    h('ul', {},
      h('li', {}, 'Mirrorkin sets no cookies. Your browser stores your explorer name, your key, a random voter ID, your quest progress, saved find IDs and a few preferences. You can delete them in your browser settings.'),
      h('li', {}, 'The server stores your explorer name, a one-way hash of your key, your creatures, the tiles you explored first and your battle choices.'),
      h('li', {}, 'Network addresses are only kept as one-way hashes, to count each vote once and to slow down abuse. There is no tracking and no advertising.')),

    h('h2', {}, 'Open source, open data'),
    h('p', {}, 'The code, including the generator that draws the world, is open source under the MIT licence: ', a(REPO, 'github.com/kimbo128/mirrorkin'), '. Anyone can check that an address gives the same picture.'),
    h('p', {}, 'The bestiary itself is open data under CC BY 4.0: ', a('/api/export.json', 'download all creatures as JSON'), '.'),
    h('p', {}, 'Problems, ideas, a name that should go? ', a(REPO + '/issues', 'Open an issue on GitHub'), '.'),
    h('p', { class: 'mu small' }, 'Inspired by ', a('https://www.threebodyorbits.com', 'Three Body Orbits'), ', an atlas of periodic three-body orbits.')));
}
