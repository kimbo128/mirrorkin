// Pip's field notes. A place has inhabitants, but only the finder decides
// what a shape looks like.
export const realms = [
  {
    folk: 'Lantern eels', relic: 'The wink', colour: '#61f4e0',
    home: 'The sea here hangs from the ceiling. Lantern eels swim down to steal the glint from your eyes.',
    clue: 'One of those eels just winked at me. With MY eye.',
    ending: 'You tickle a lantern eel. It hiccups a wink and six pairs of reading glasses.',
    notes: ['The eels leave a little light on for it.', 'It hums when the tide goes up. So does my left tooth.', 'I heard it laughing through a seashell. The shell was empty.']
  },
  {
    folk: 'Pebble trolls', relic: 'The grin', colour: '#ffcb79',
    home: 'Every mountain in Stone Reach is a troll pretending to be asleep. Their teeth turn up in riverbeds.',
    clue: 'The mountain smiled. I know that gap between the teeth.',
    ending: 'A mountain sneezes. Out tumbles your grin, still chewing a tiny piece of granite.',
    notes: ['The trolls built a very small shrine to it. Or a chair.', 'Its footprints are older than the hill.', 'I heard it knocking from inside a pebble. I knocked back.']
  },
  {
    folk: 'Hearth demons', relic: 'The spark', colour: '#ff9071',
    home: 'The last stars live in a bakery. Little hearth demons keep them hot and sell the burnt bits as comets.',
    clue: 'Something in that oven is glowing exactly my shade of trouble.',
    ending: 'A demon hands over a paper bag. Inside, a spark buzzes furiously. The bag says “mild”.',
    notes: ['It smells faintly of toast and poor decisions.', 'The demons keep a spare pair of tongs for this one.', 'A whole comet went missing the night it appeared.']
  },
  {
    folk: 'Ink ghosts', relic: 'The shadow', colour: '#d2b6ff',
    home: 'Unfinished letters sink into Ink Marsh. The ghosts fish out the best words and wear them as hats.',
    clue: 'My shadow has been signing autographs without me.',
    ending: 'A ghost peels a shadow off the last page. It sticks to Pip’s feet and refuses to come off.',
    notes: ['It left a wet comma on my pillow.', 'The ghosts whisper its name backwards at low tide.', 'It only appears in the margins. Even here.']
  }
];

export function fieldNote(info, id) {
  const region = realms[info.realm];
  return region.notes[((info.seed ^ id) >>> 0) % region.notes.length];
}

export function matchDistance(u, v, target) {
  return Math.hypot(Math.min(u, 1 - u) - target.u, v - target.v);
}

// Pick a recognisable patch, avoiding dark, featureless corners. Only the
// quest uses this thumbnail. It never enters a saved portrait.
export function findPatch(pixels, seed, round) {
  const choices = [];
  for (let y = 12; y <= 68; y += 14) {
    for (let x = 12; x <= 32; x += 10) {
      let sum = 0, squares = 0;
      for (let j = y - 6; j < y + 6; j++) {
        for (let i = x - 6; i < x + 6; i++) {
          const p = (j * 80 + i) * 4;
          const light = pixels[p] + pixels[p + 1] + pixels[p + 2];
          sum += light;
          squares += light * light;
        }
      }
      choices.push({ u: x / 80, v: y / 80, score: squares - sum * sum / 144 });
    }
  }
  choices.sort((a, b) => b.score - a.score);
  return choices[(seed + round) % 4];
}
