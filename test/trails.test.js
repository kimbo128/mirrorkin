import { test } from 'node:test';
import assert from 'node:assert/strict';
import { islands, route } from '../public/trails.js';
import { tileInfo, validCoord, LIMIT } from '../public/mk1.js';

test('chase uses four distinct, real pictures of the current realm', () => {
  for (const [x, y] of [[10,-5], [-12,-20], [3,-5], [2,-15], [LIMIT, -LIMIT]]) {
    const places = islands(x, y);
    assert.deepEqual(places[0], {x, y});
    assert.equal(new Set(places.map(p => p.x + ',' + p.y)).size, 4);
    for (const p of places) {
      assert(validCoord(p.x) && validCoord(p.y));
      assert.equal(tileInfo(p.x, p.y).realm, tileInfo(x, y).realm);
    }
  }
});

test('each jump changes portals and stays within the four choices', () => {
  for (const value of [0, .25, .5, .75, .99999]) {
    const path = route(() => value);
    assert.equal(path.length, 5);
    path.forEach((n, i) => {
      assert([0, 1, 2, 3].includes(n));
      assert.notEqual(n, path[i - 1]);
    });
  }
});
