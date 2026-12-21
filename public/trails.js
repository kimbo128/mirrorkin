import { tileInfo, validCoord } from './mk1.js';

export const strays = [
  ['Bloop', 'Swallowed a lighthouse. Gets hiccups at sea.'],
  ['Nugget', 'A pebble troll with a dangerous fondness for pocket change.'],
  ['Cinder', 'Wanted for toasting the moon on both sides.'],
  ['Smudge', 'Haunts the one word you forgot how to spell.']
];

// Use real, nearby pictures. At the safe-integer boundary search inward.
export function islands(x, y) {
  const realm = tileInfo(x, y).realm;
  const result = [{x, y}];
  for (let r = 1; r <= 32 && result.length < 4; r++) {
    for (let i = -r; i <= r; i++) {
      for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const a = x + i, b = y + j;
        if (validCoord(a) && validCoord(b) && tileInfo(a, b).realm === realm) {
          result.push({x: a, y: b});
          if (result.length === 4) return result;
        }
      }
    }
  }
  return result;
}

export function route(random = Math.random) {
  const path = [Math.floor(random() * 4)];
  while (path.length < 5) path.push((path.at(-1) + 1 + Math.floor(random() * 3)) % 4);
  return path;
}
