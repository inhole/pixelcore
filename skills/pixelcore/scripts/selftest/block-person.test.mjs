// The block person (assets/engine/anim/block.js) drawn into a plain px grid, no browser. Run: node --test scripts/selftest/block-person.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlockPerson } from '../../assets/engine/anim/block.js';

const INK = 0x141024, X = 200, Y = 300;
/** draw once: the px that show, and what draw() returned */
function shoot(look, H, o, x = X) {
  const px = new Map(), P = createBlockPerson(look);
  const m = P.draw({ rect(a, b, w, h, c) { assert.ok([a, b, w, h].every(Number.isInteger) && w > 0 && h > 0, `whole px: ${[a, b, w, h]}`); for (let j = b; j < b + h; j++) for (let i = a; i < a + w; i++) px.set(`${i},${j}`, c); } }, x, Y, H, o);
  return { P, m, px, at: (c) => [...px].filter(([, v]) => v === c).map(([k]) => k.split(',').map(Number)) };
}
const SIZES = [30, 36, 44, 50, 56, 60, 96, 175];

test('feet on the ground, H tall, only its own colours, the box is what was drawn', () => {
  for (const H of SIZES) for (const view of ['front', 'side']) for (const arms of ['down', 'out', 'up', 'hold']) {
    const { P, m, px } = shoot({}, H, { view, arms, face: 'happy' }), xy = [...px.keys()].map((k) => k.split(',').map(Number));
    assert.equal(Math.max(...xy.map((p) => p[1])), Y - 1); assert.equal(Y - Math.min(...xy.map((p) => p[1])), H);
    assert.deepEqual([m.x, m.y, m.x + m.w - 1, m.y + m.h - 1], [Math.min(...xy.map((p) => p[0])), Y - H, Math.max(...xy.map((p) => p[0])), Y - 1]);
    for (const c of px.values()) assert.ok(P.colors.includes(c), c.toString(16));
  }
});
test('the face survives at every size: two eyes of one size with a gap, and a mouth', () => {
  for (const H of SIZES) for (const face of ['ok', 'blink', 'happy', 'wow']) {
    const { at, P } = shoot({}, H, { face }), eyes = at(INK), mouth = at(P.colors.at(-3)), top = Math.min(...eyes.map((p) => p[1]));
    const eye = eyes.filter((p) => p[1] === top), l = eye.filter((p) => p[0] < X - 1).length, r = eye.filter((p) => p[0] > X).length;
    assert.ok(l > 0 && l === r, `H ${H} ${face}: ${l} / ${r}`);
    assert.ok(face === 'happy' || face === 'wow' ? mouth.length > 0 : eyes.some((p) => Math.abs(p[0] - X) <= 2 && p[1] > top), `mouth, H ${H} ${face}`);
  }
});
test('rides in whole px and mirrors: no boil on a sub-px walk, dir −1 is the same silhouette flipped', () => {
  const key = (s, d = 0) => [...s.px.keys()].map((k) => { const [x, y] = k.split(','); return `${x - d},${y}`; }).sort().join();
  assert.equal(key(shoot({}, 50, {}, X + 0.4)), key(shoot({}, 50, {}))); assert.equal(key(shoot({}, 50, {}, X + 0.6), 1), key(shoot({}, 50, {})));
  const flip = (s) => [...s.px.keys()].map((k) => { const [x, y] = k.split(','); return `${2 * X - 1 - x},${y}`; }).sort().join();
  assert.equal(flip(shoot({}, 50, { view: 'side', dir: -1 })), key(shoot({}, 50, { view: 'side' })));
});
test('the look changes: clothes, hat, hair length, wash, print; a wrong name throws', () => {
  assert.ok(shoot({ top: 0x2c8c78 }, 50).at(0x2c8c78).length > 50);
  for (const kind of ['cap', 'beanie', 'helmet']) { const s = shoot({ hat: { kind, color: 0x1c6858 } }, 50); assert.ok(s.m.h > 50); assert.ok(s.at(0x1c6858).length > 20); }
  const hair = (len, view) => { const c = createBlockPerson().ramps[1]; const s = shoot({ hairLen: len }, 96, { view, arms: 'up' }); return Math.max(...[...s.at(c[2]), ...s.at(c[1])].map((p) => p[1])); };
  for (const view of ['front', 'side']) assert.ok(hair(0, view) < hair(0.4, view) && hair(0.4, view) < hair(1, view));
  const w = shoot({ wash: [0x3c58b0, 0.35] }, 50); assert.ok(w.at(INK).length > 0); for (const c of w.px.values()) assert.ok(w.P.colors.includes(c));
  assert.ok(shoot({ print: () => 0x00ff00 }, 96).at(0x00ff00).length > 100);
  assert.throws(() => createBlockPerson({ hat: { kind: 'crown', color: 0 } }), /cap, beanie, helmet/); assert.throws(() => shoot({}, 50, { arms: 'wave' }), /down, out, up, hold/);
});
test('hold: called once, between the hands, before the near hand is drawn', () => {
  for (const view of ['front', 'side']) { let n = 0; const { m } = shoot({}, 50, { view, arms: 'hold', hold: (x, y) => { n++; assert.ok(Math.abs(x - X) < 20 && y < Y - 15); } }); assert.equal(n, 1); assert.equal(m.hands.length, 2); }
});
