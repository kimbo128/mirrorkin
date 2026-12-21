import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { picture } from './public/mk2.js';
import { validCoord } from './public/mk1.js';
import { imageRecord } from './public/record.js';

const input = JSON.parse(await readFile(process.argv[2], 'utf8'));
const { x, y, creature, zoom = '' } = input;
assert(validCoord(x) && validCoord(y), 'Invalid coordinates');
if (creature) {
  assert(Number.isSafeInteger(creature.id) && creature.id > 0);
  for (const field of ['cx', 'cy', 'r']) {
    const v = creature[field];
    assert(Number.isFinite(v) && (field === 'r' ? v >= .02 && v <= .5 : v >= 0 && v <= 1));
  }
}
const expected = await imageRecord({ ...creature, x, y, zoom }, picture(x, y, creature ? 1536 : 1024, zoom));
for (const key of Object.keys(expected)) assert.deepEqual(input[key], expected[key], key + ' mismatch');
console.log('Verified', expected.gen, 'source pixels at', x, y, creature ? 'and crop geometry' : '');
