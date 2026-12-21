import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { deeper, focus, onAtlas, tilePath, validZoom } from '../public/depth.js';
import { picture, surface } from '../public/mk2.js';
import { render } from '../public/mk1.js';

test('each of 25 focal points encodes the exact selected fifth', () => {
  const addresses = new Set();
  for (let i = 0; i < 25; i++) {
    const u = (i % 5) / 5, v = Math.floor(i / 5) / 5;
    const child = deeper('MM', u, v);
    assert.equal(child, deeper('MM', u + .19, v + .19));
    assert.deepEqual(focus(child.at(-1)), { i: i%5, j: Math.floor(i/5) });
    addresses.add(child);
  }
  assert.equal(addresses.size, 25);
  assert.equal(deeper('', 1, 1), 'Y');
  assert.equal(tilePath(10, -5, 'MM'), '/t/10/-5?d=MM');
  assert.equal(validZoom('MZ'), false);
  assert.equal(validZoom(['M']), false);
});

test('atlas projects a sub-window back to the original region', () => {
  const c = onAtlas({ zoom: 'MY', cx: .5, cy: .5, r: .25 });
  assert.equal(c.cx, .58);
  assert.equal(c.cy, .58);
  assert.equal(c.r, .01);
});

test('adjacent zoom windows sample identical terrain on both sides of the join', () => {
  const left = surface(10, -5, 'ML', 16);
  const right = surface(10, -5, 'MM', 16);
  for (let y = 0; y < left.height; y += 5) {
    for (let x = 0; x <= 32; x++) {
      const a = left.values[y*left.width + 640 + x];
      const b = right.values[y*right.width + x];
      assert.ok(Math.abs(a-b) < 1e-10);
    }
  }
});

test('MK1 remains intact and mirrored paths show opposite sides of the same field', () => {
  assert.deepEqual(picture(10,-5,64), render(10,-5,64));
  const a = picture(10,-5,64,'L'), b = picture(10,-5,64,'N');
  for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) {
    const p = (j*64+i)*4, q = (j*64+63-i)*4;
    assert.deepEqual(a.subarray(p,p+4), b.subarray(q,q+4));
  }
});

test('deep zoom reproduces the same pixels without a floating-point depth limit', () => {
  for (const [path, hash] of [['M','21196f0b91e90ef1'], ['MM','0ba99604162b7d50'],
    ['M'.repeat(2000), '9f2b7713093f8446']]) {
    const data = picture(10, -5, 128, path);
    assert.equal(createHash('sha256').update(data).digest('hex').slice(0,16), hash);
  }
});
