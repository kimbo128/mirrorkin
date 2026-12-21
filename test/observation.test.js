import test from 'node:test';
import assert from 'node:assert/strict';
import { matches, projection } from '../public/observation.js';

const a = { id: 7, x: 2, y: 3, cx: .1, cy: .1, r: .06 };
test('one record across reflections and changes in magnification', () => {
  for (const b of [{...a,cx:.9}, {...a,zoom:'A',cx:.5,cy:.5,r:.3}, {...a,zoom:'E',cx:.5,cy:.5,r:.3}]) {
    assert.ok(matches(a,b) && matches(b,a));
  }
  for (const change of [{x:3},{cy:.8},{r:.3},{zoom:'M'}]) assert.ok(!matches(a,{...a,...change}));
  assert.equal(projection({...a,zoom:'A'}).rootU,.02);
});
test('deep windows retain local precision, even at a shared edge', () => {
  const zoom = 'M'.repeat(700);
  const b = {...a,zoom:zoom+'A',cx:.99};
  assert.ok(matches(b,{...b,zoom:zoom+'B',cx:.01}));
  assert.ok(matches(b,{...b,zoom:zoom+'E',cx:.01}));
  assert.ok(!matches(b,{...b,zoom:zoom+'N',cx:.01}));
});
