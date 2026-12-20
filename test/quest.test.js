import test from 'node:test';
import assert from 'node:assert/strict';
import { matchDistance, findPatch, realms } from '../public/lore.js';
import { render, tileInfo, REALMS } from '../public/mk1.js';
import { imageRecord } from '../public/record.js';
import { createHash } from 'node:crypto';

test('each realm has playable clues on both sides of the mirror', () => {
  assert.equal(realms.length, REALMS.length);
  for (const [x, y] of [[10,-5], [-12,-20], [3,-5], [2,-15]]) {
    const pixels = render(x, y, 80);
    for (let round = 0; round < 3; round++) {
      const target = findPatch(pixels, tileInfo(x,y).seed, round);
      assert(target.score > 0);
      assert(target.u >= .135 && target.u <= .5 && target.v >= .135 && target.v <= .865);
      assert.equal(matchDistance(target.u, target.v, target), 0);
      assert(matchDistance(1-target.u, target.v, target) < 1e-9);
      assert(matchDistance(0, 0, target) > .12);
    }
  }
});

test('record hashes source RGBA and describes the clamped portrait crop', async () => {
  const pixels = new Uint8ClampedArray(1536 * 1536 * 4);
  const c = { id: 42, name: 'Echo', x: -4, y: 10, cx: 0, cy: 1, r: .02 };
  const record = await imageRecord(c, pixels);
  assert.equal(record.sha256, createHash('sha256').update(pixels).digest('hex'));
  assert.equal(record.crop.left, 0);
  assert.equal(record.crop.top + record.crop.side, 1);
  assert.equal(record.seed, tileInfo(c.x,c.y).seed);
  await assert.rejects(imageRecord(c, pixels.subarray(4)), /resolution/);
});
