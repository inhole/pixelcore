// @ts-check
// A BLOCK PERSON (30 px tall and up): a simple person made of upright rectangles only. No outline, no joints: a big square
// head, dot eyes, a small mouth, hands that are plain blocks. An arm has a few fixed poses and SNAPS from one to the next.
// For films and loops whose heroes are simple things with faces (a bottle, a box, a wallet): a person drawn with
// createBiped beside them reads as a visitor from another game. characters.md §0.10 has the rules and the review.
//
//   const M = createBlockPerson({ top: 0x2c8c78, hat: { kind: 'cap', color: 0x1c6858 } });   // once
//   r.batch.style(S_PERSON);                                                                 // makeStyle({ z, occ: 0, mat: { unlit: true } })
//   const m = M.draw(r.batch, x, groundY, 96, { view: 'side', arms: 'hold', hold: (hx, hy) => drawBottle(hx, hy) });
//   actorBox('person', m.x, m.y, m.w, m.h, r.time);                                          // so --box finds it
//
// UNDER LAMPS AND A PALETTE draw it `unlit` and give the look a `wash` of the scene's light: a big flat face that takes a
// coloured pool is cut into blotches by the palette snap. An even day key may light it (drop the `mat`).
//
// Sizes are shares of H (feet to the top of the hair; a hat rises above it): head .41, torso .36, legs .24, i.e. 2.5 heads.
// Every edge is rounded from the feet, symmetrically about x, so the body rides in whole px and a small mark never gets
// lost (1 px at least). Deterministic, Node-import-safe.
import { mixHex } from '../core/math.js';

/** a colour, or its tones [base, shade, deep] when the derived ones do not suit @typedef {number | number[]} Tones */
/**
 * @typedef {Object} BlockLook
 * @property {Tones} [skin] @property {Tones} [hair] @property {Tones} [top] @property {Tones} [pants] @property {Tones} [shoe]
 * @property {number} [trim]      collar, cuffs and hem
 * @property {number} [hairLen]   0 short (default) · 0.4 to the chin · 1 down the back
 * @property {{ kind: 'cap' | 'beanie' | 'helmet', color: Tones, trim?: number } | null} [hat]  trim: badge, fold or stripe
 * @property {[number, number] | null} [wash]  [colour, amount 0 … 1]: the scene's light over the whole body, eyes excepted (night [0x3c58b0, 0.35])
 * @property {((u: number, v: number) => number) | null} [print]  the chest: colour or −1 at u −18 … 18, v −20 … 20 (0, 0 its middle); for H 90 up
 */
/** 'down' · 'out' (front: sideways; side: ahead) · 'up' · 'hold' (both hands before the chest) @typedef {'down' | 'out' | 'up' | 'hold'} BlockArm */
/**
 * @typedef {Object} BlockPose
 * @property {'front' | 'side'} [view] @property {number} [dir] side view: faces 1 right (default) or −1 left
 * @property {BlockArm | [BlockArm, BlockArm]} [arms]   both, or [left, right] on screen (side view: [near, far])
 * @property {'ok' | 'happy' | 'blink' | 'wow'} [face]
 * @property {number} [step]   stride phase 0 … 1, the feet lift in turn (default: standing)
 * @property {number} [q]      squash (+) / stretch (−) about the feet, ±0.07 at most
 * @property {((x: number, y: number) => void) | null} [hold]  draws the held thing between the hands: over the body, under the near hands
 */

const INK = 0x141024, DUSK = 0x3a2050;
/** @type {BlockLook} */
const LOOK = {
  skin: [0xf4ba97, 0xe39e7b, 0xcd8161], hair: [0x3d2231, 0x2c1828, 0x2c1828], top: [0xefe8e4, 0xd8d0d3, 0xbbb3c1],
  pants: [0x86acdc, 0x6b93c9, 0x5379b3], shoe: [0xff804a, 0xee643b, 0xd54c35], trim: 0xf4b83c, hairLen: 0, hat: null, wash: null, print: null,
};
const HATS = ['cap', 'beanie', 'helmet'], ARMS = ['down', 'out', 'up', 'hold'];
/** @param {Tones} c @returns {number[]} */
const tones = (c) => { const [a, s, d] = Array.isArray(c) ? c : [c]; return [a, s ?? mixHex(a, DUSK, 0.16), d ?? mixHex(a, DUSK, 0.32)]; };

/**
 * @param {BlockLook} [look]
 * @returns {{ ramps: number[][], colors: number[], draw: (b: any, x: number, y: number, H: number, o?: BlockPose) => { x: number, y: number, w: number, h: number, hands: number[][] } }}
 *   ramps: dark → light per material, for mixRamps under the scene's lights · colors: every colour of the body, for
 *   buildPalette({ colors }) (a print's own colours are yours to add, washed or not) · draw: feet on the row above y; returns the drawn
 *   box and the hands [left, right] or [near, far]
 */
export function createBlockPerson(look = {}) {
  const L = { ...LOOK, ...look }, len = Math.max(0, Math.min(1, L.hairLen ?? 0)), hat = L.hat;
  if (hat && !HATS.includes(hat.kind)) throw new Error(`createBlockPerson: hat.kind '${hat.kind}' is not one of ${HATS.join(', ')}`);
  const air = (/** @type {number} */ c) => (L.wash ? mixHex(c, L.wash[0], L.wash[1]) : c);
  const [S, R, T, P, F] = [L.skin, L.hair, L.top, L.pants, L.shoe].map((c) => tones(/** @type {Tones} */ (c)).map(air));
  const [trim, mark, MOUTH, TONGUE, BLUSH] = [/** @type {number} */ (L.trim), hat?.trim ?? /** @type {number} */ (L.trim), 0x6c1c34, 0xf07c74, 0xf4a08c].map(air);
  const gleam = mixHex(R[0], air(0xe08860), 0.35), C = hat ? tones(hat.color).map(air) : null;
  const ramps = [S, R, T, P, F, ...(C ? [C] : [])].map((c) => [c[2], c[1], c[0]]);

  /** @type {(b: any, x: number, y: number, H: number, o?: BlockPose) => any} */
  function draw(b, x, y, H, o = {}) {
    const { q = 0, face = 'ok', step } = o, sd = o.view === 'side', D = sd && (o.dir ?? 1) < 0 ? -1 : 1, k = H / 99, X = Math.round(x), Y = Math.round(y);
    const arms = Array.isArray(o.arms) ? o.arms : [o.arms ?? 'down', o.arms ?? 'down'];
    for (const a of arms) if (!ARMS.includes(a)) throw new Error(`block person: arms '${a}' is not one of ${ARMS.join(', ')}`);
    const pu = (/** @type {number} */ u) => { const v = u * D * k * (1 + q); return Math.sign(v) * Math.round(Math.abs(v)); }, pv = (/** @type {number} */ v) => Math.round(v * k * (1 - q));
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    /** one block, u0 … u1 and v0 … v1 (up is negative); a shade strip on the screen's right when `sh` is given */
    const box = (/** @type {number} */ u0, /** @type {number} */ v0, /** @type {number} */ u1, /** @type {number} */ v1, /** @type {number} */ c, sh = -1) => {
      const a = X + Math.min(pu(u0), pu(u1)), t = Y + pv(v0), w = Math.max(1, Math.abs(pu(u1) - pu(u0))), h = Math.max(1, pv(v1) - pv(v0));
      b.rect(a, t, w, h, c); x0 = Math.min(x0, a); y0 = Math.min(y0, t); x1 = Math.max(x1, a + w); y1 = Math.max(y1, t + h);
      if (sh >= 0) { const z = Math.max(1, Math.round(2.5 * k)); if (w > z + 1) b.rect(a + w - z, t, z, h, sh); }
    };
    /** an arm at the shoulder u, on side d; `dim` tones set it off the torso it crosses. Returns the hand */
    const arm = (/** @type {number} */ u, /** @type {BlockArm} */ a, /** @type {number} */ d, dim = 0) => {
      const c = T[dim], cs = dim ? -1 : T[1], s = S[dim], ss = dim ? -1 : S[1];
      if (a === 'down') { box(u - 4.5, -56, u + 4.5, -44, c, cs); box(u - 4.5, -44, u + 4.5, -42, trim); box(u - 4.5, -42, u + 4.5, -30, s, ss); return [u, -34]; }
      if (a === 'up') { const e = u + d * (sd ? 24 : 9); box(u, -56, e + d * 4.5, -47, c); box(e - 4.5, -62, e + 4.5, -47, c, cs); box(e - 4.5, -64, e + 4.5, -62, trim); box(e - 4.5, -78, e + 4.5, -64, s, ss); return [e, -74]; }
      if (a === 'hold' && !sd) { box(u + 4.5 * d, -50, u - d * 6, -41, c); box(u - d * 6, -50, u - d * 8, -41, trim); box(u - d * 8, -50, u - d * 16, -41, s); return [u - d * 14, -45]; }
      box(u, -56, u + d * 12, -47, c); box(u + d * 12, -56, u + d * 14, -47, trim); box(u + d * 14, -56, u + d * 27, -47, s); return [u + d * 23, -51];
    };
    const n = sd ? 19 : 21, B = sd ? 11 : 14, /** @type {number[][]} */ hands = [];
    if (len && !sd) box(-n - 1, -90, n + 1, -74 + 44 * len, R[1]);  // the hair behind the body
    if (sd) hands[1] = arm(2, arms[1], arms[1] === 'up' ? -1 : 1, 1);
    for (const i of [1, 0]) {
      const h = step === undefined ? 0 : Math.max(0, Math.sin((step + i / 2) * Math.PI * 2)) * 5, c = sd ? (i ? 4 : -4) : i ? 7 : -7, far = sd && i ? 1 : 0;
      box(c - 6, -27 - h, c + 6, -6 - h, P[far], P[far + 1]); box(c - 6, -6 - h, c + (sd ? 9 : 6), -h, F[0], F[1]);
    }
    box(-B, -60, B, -24, T[0], T[1]);
    if (L.print) {
      const kx = k * (1 + q) * (sd ? 0.56 : 0.78), ky = k * (1 - q) * 0.78, w = pu(B) * D, cx = sd ? pu(3) : 0, cy = pv(-41), t0 = pv(-57), t1 = pv(-27.5);
      for (let j = t0; j < t1; j++) for (let i = -w, from = i, tone = -1; i <= w; i++) {
        const c = i === w ? -2 : L.print(((i + 0.5 - cx) * D) / kx, (j + 0.5 - cy) / ky); if (c === tone) continue;
        if (tone >= 0) b.rect(X + from, Y + j, i - from, 1, tone); from = i; tone = c;
      }
    }
    box(-B, -60, B, -57, trim); box(-B, -27.5, B, -24, trim);
    if (!sd) [-1, 1].forEach((d, i) => { if (arms[i] !== 'hold') hands[i] = arm(d * 19.6, arms[i], d); });
    else if (arms[0] === 'up') hands[0] = arm(0, 'up', 1);  // behind the head
    if (len > 0.4 && !sd) { box(-16, -59, -9, -74 + 44 * len, R[0]); box(9, -59, 16, -74 + 44 * len, R[1]); }  // long hair falls on the chest, clear of the arms
    // the head: a square with one step cut off its corners
    box(-n + 3, -97, n - 3, -59, S[0]); box(-n, -94, n, -62, S[0], S[1]); if (sd) box(n, -76, n + 2.5, -71, S[1]);
    if (sd) { box(-n - 1, -84, -4, -66, R[0]); box(-4, -84, 4, -78, R[0]); box(-5, -75, 0, -68, S[1]); if (len) box(-n - 1, -70, -7, -66 + 36 * len, R[0]); }
    else { const e = Math.min(-59, -74 + 44 * len); box(-n - 1, -84, -n + 4, e, R[0]); box(n - 4, -84, n + 1, e, R[1]); box(-n + 4, -84, -4, -81, R[0]); }
    box(-n - 1, -95, n + 1, -84, R[0], R[1]); box(-n + 2, -99, n - 2, -95, R[0], R[1]);
    if (!C) box(-n + 5, -96, 2, -93.5, gleam);
    else if (/** @type {any} */ (hat).kind === 'beanie') { box(-n + 3, -106, n - 3, -100, C[0], C[1]); box(-n - 1, -101, n + 1, -92, C[0], C[1]); box(-n - 2.5, -93, n + 2.5, -86, mark); }
    else {
      const cap = /** @type {any} */ (hat).kind === 'cap'; box(-n + 3, -105, n - 3, -100, C[0], C[1]); box(-n - 2, -101, n + 2, -88, C[0], C[1]);
      if (cap) { box(sd ? n - 4 : -n + 1, -90, sd ? n + 11 : n - 1, -86, C[2]); box(sd ? n - 6 : -4, -99, sd ? n + 2 : 4, -93, mark); }
      else { box(-3.5, -107, 3.5, -92, mark); box(-n - 5, -90, n + (sd ? 8 : 5), -86, C[1]); }
    }
    for (const e of sd ? [10] : [-9.5, 9.5]) {
      if (face === 'happy') { box(e - 3.5, -75, e - 1.2, -72.6, INK); box(e - 1.6, -77, e + 1.6, -74.6, INK); box(e + 1.2, -75, e + 3.5, -72.6, INK); }
      else if (face === 'blink') box(e - 2.5, -75, e + 2.5, -73, INK);
      else box(e - 2, face === 'wow' ? -79 : -78, e + 2, -71.5, INK);
    }
    const m = sd ? 13 : 0;
    if (face === 'happy') { box(m - 4, -70, m + 4, -66, MOUTH); box(m - 2.5, -67, m + 2.5, -64.5, TONGUE); } else if (face === 'wow') box(m - 2, -69, m + 2, -64, MOUTH); else box(m - 2.5, -68, m + 2.5, -66.2, INK);
    for (const c of sd ? [2] : [-16, 16]) box(c - 2.5, -70, c + 2.5, -67, BLUSH);
    // the held thing lies between the body and the near hands, so their place is known before they are drawn
    const near = sd ? (arms[0] === 'up' ? [] : [0]) : [0, 1].filter((i) => arms[i] === 'hold');
    for (const i of near) hands[i] = sd ? (arms[0] === 'down' ? [0, -34] : [23, -51]) : [i ? 5.6 : -5.6, -45];
    const at = hands.map(([u, v]) => [X + pu(u), Y + pv(v)]);
    o.hold?.((at[0][0] + at[1][0]) / 2, (at[0][1] + at[1][1]) / 2);
    for (const i of near) arm(sd ? 0 : i ? 19.6 : -19.6, arms[i], sd ? 1 : i ? 1 : -1, 1);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, hands: at };
  }
  return { ramps, colors: [...new Set([...ramps.flat(), trim, mark, gleam, INK, MOUTH, TONGUE, BLUSH])], draw };
}
