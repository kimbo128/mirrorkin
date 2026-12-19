import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { render, tileInfo, validCoord } from '../public/mk1.js';

const sha = (d) => createHash('sha256').update(d).digest('hex').slice(0, 16);

// MK1 is frozen. If one of these fails, the generator changed and every address
// in the bestiary would point to a different picture. Make a new generator (MK2) instead.
test('MK1 output is frozen', () => {
  const snapshots = [
    [0, 0, 64, 'ea0021dd727f0696'],
    [-40, 11, 96, 'a605345f0fe8c107'],
    [123456789, -987654321, 64, '711be95809426fdb'],
    [9007199254740991, -9007199254740991, 64, 'bb8fc9f8d5a54d56'],
    [10, -5, 64, 'd237503ba80a78ea'],
    [-12, -20, 64, '5f7d0699ca1174fb'],
    [3, -5, 64, '962f80b2bd15ae15'],
    [2, -15, 64, '9bf38ef72673f865'],
  ];
  for (const [x, y, size, hash] of snapshots) assert.equal(sha(render(x, y, size)), hash, `tile ${x},${y}`);
});

test('tiles are mirror images', () => {
  const size = 48, d = render(7, -3, size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size / 2; i++) {
      const a = (j * size + i) * 4, b = (j * size + size - 1 - i) * 4;
      assert.deepEqual([...d.subarray(a, a + 4)], [...d.subarray(b, b + 4)]);
    }
  }
});

test('neighbouring tiles differ', () => {
  assert.notEqual(sha(render(0, 0, 32)), sha(render(1, 0, 32)));
  assert.notEqual(tileInfo(0, 0).seed, tileInfo(0, 1).seed);
});

test('coordinates are safe integers', () => {
  assert.ok(validCoord(-9007199254740991));
  assert.ok(!validCoord(9007199254740992));
  assert.ok(!validCoord(1.5));
  assert.ok(!validCoord('3'));
});
