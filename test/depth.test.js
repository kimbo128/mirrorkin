import test from 'node:test';
import assert from 'node:assert/strict';
import { deeper } from '../public/depth.js';
import { tileInfo, validCoord } from '../public/mk1.js';

test('each focal point opens a stable, distinct picture', () => {
  const addresses = new Set();
  for (let i = 0; i < 25; i++) {
    const u = (i % 5) / 5, v = Math.floor(i / 5) / 5;
    const child = deeper(10, -5, u, v);
    assert.deepEqual(child, deeper(10, -5, u + .19, v + .19));
    addresses.add(child.x + ',' + child.y);
  }
  assert.equal(addresses.size, 25);
});

test('long dives stay in the selected realm', () => {
  for (let [x, y] of [[10,-5], [-12,-20], [3,-5], [2,-15], [Number.MAX_SAFE_INTEGER, 0]]) {
    const { realm } = tileInfo(x, y);
    const seen = new Set();
    for (let i = 0; i < 2000; i++) {
      ({ x, y } = deeper(x, y));
      assert.ok(validCoord(x) && validCoord(y));
      assert.equal(tileInfo(x, y).realm, realm);
      seen.add(x + ',' + y);
    }
    assert.equal(seen.size, 2000);
  }
});
