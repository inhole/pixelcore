// @ts-check
// A BLOCK PERSON (30 px tall and up): a simple person made of upright rectangles only. No outline, no joints: a big square
// head, dot eyes, a small mouth, hands that are plain blocks while they are small. An arm has a few fixed poses and SNAPS from one to the next.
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
//
// A HAND THAT COMES INTO THE FRAME ALONE is createBlockHand (below): the same blocks with a thumb and four fingers. A
// person's own hands take the same shape once they are 11 px wide (H 122 and up); smaller, they stay plain blocks.
import { mixHex } from '../core/math.js';

/** a colour, or its tones [base, shade, deep] when the derived ones do not suit @typedef {number | number[]} Tones */
/**
 * @typedef {Object} BlockLook
 * @property {Tones} [skin] @property {Tones} [hair] @property {Tones} [top] @property {Tones} [pants] @property {Tones} [shoe]
 * @property {Tones} [glove]      the hands, when they are not in skin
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
/**
 * The hand, in twentieths of its own width: a runs out of the wrist to the finger tips, c across (the index finger at −10,
 * the little one at 10), blocks [a0, c0, a1, c1]. f: how far each finger reaches · at: the point draw() puts on (x, y).
 * @type {Record<string, { f: number[], thumb: number[][], at: number }>}
 */
const HANDS = {
  open: { f: [13, 17, 15, 10], thumb: [[-12, -14.5, -3, -9], [-8, -18.5, 4, -13]], at: -3 },
  grip: { f: [8, 10, 9, 6.5], thumb: [[-12, -14.5, 4, -9.5]], at: 4 },
  point: { f: [18, 6, 5.5, 4], thumb: [[-12, -14.5, 2, -9.5]], at: 18 },
  pinch: { f: [], thumb: [[-11, -13, 3, -8], [0, -11, 12, -4.5]], at: 10 },
};
/**
 * @param {(a0: number, c0: number, a1: number, c1: number, tone: number, line?: boolean) => void} put  tone 0 base · 1 shade · 2 groove; line: a groove 1 px (or a twentieth) thick
 * @param {string} pose @param {number} from  where the back of the hand starts @param {number} [lift]  the thumb reaches this much further
 */
function handBlocks(put, pose, from, lift = 0) {
  const { f, thumb } = HANDS[pose], last = thumb.length - 1;
  if (pose === 'pinch') { put(-4, 3, 7, 10, 1); put(from, -9, 0, 10, 0); put(-2, 0.5, 9, 6.5, 0); put(5, -3, 12, 3.5, 0); put(-2, 6.5, 9, 6.5, 2, true); }
  else {
    put(from, -10, 1, 10, 0); f.forEach((e, i) => put(0, i * 5 - 10, e, i * 5 - 5, 0));
    if (pose !== 'open') f.forEach((e, i) => put(e - 2.2, i * 5 - 10, e, i * 5 - 5, 1));
    for (let i = 1; i < 4; i++) put(pose === 'open' ? 0 : -3, i * 5 - 10, Math.max(f[i - 1], f[i]), i * 5 - 10, 2, true);
  }
  thumb.forEach(([a0, c0, a1, c1], i) => put(a0, c0, a1 + (i === last ? lift : 0), c1, 0));
  if (pose === 'grip' || pose === 'point') put(-6, -9.5, thumb[0][2], -9.5, 2, true);
}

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
  const G = L.glove === undefined ? S : tones(L.glove).map(air);
  const gleam = mixHex(R[0], air(0xe08860), 0.35), C = hat ? tones(hat.color).map(air) : null;
  const ramps = [S, R, T, P, F, ...(C ? [C] : []), ...(G === S ? [] : [G])].map((c) => [c[2], c[1], c[0]]);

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
    /** a hand filling the block u0 … u1, v0 … v1: the fingers point `to`, the thumb is on the side `t` (sign of u or v); plain under 11 px */
    const palm = (/** @type {number} */ u0, /** @type {number} */ v0, /** @type {number} */ u1, /** @type {number} */ v1, /** @type {'up' | 'down' | 'ahead' | 'back'} */ to, /** @type {number} */ t, /** @type {number[]} */ tone, sh = -1) => {
      const up = to === 'up' || to === 'down', w = up ? Math.abs(pu(u1) - pu(u0)) : pv(v1) - pv(v0);
      if (w < 11) return box(u0, v0, u1, v1, tone[0], sh);
      const n = 9 / 20, L = up ? v1 - v0 : Math.abs(u1 - u0), g = Math.max(1, Math.round(k * 0.45)), c = up ? (u0 + u1) / 2 : (v0 + v1) / 2;
      const [tip, sign] = to === 'up' ? [v0, -1] : to === 'down' ? [v1, 1] : [to === 'ahead' ? Math.max(u0, u1) : Math.min(u0, u1), to === 'ahead' ? 1 : -1], reach = to === 'up' ? 17 : 10, o0 = tip - sign * reach * n;
      handBlocks((a0, c0, a1, c1, q0, line) => {
        const A = [o0 + sign * a0 * n, o0 + sign * a1 * n].sort((p, r) => p - r), C = [c - t * c0 * n, c - t * c1 * n].sort((p, r) => p - r);
        if (!line) return up ? box(C[0], A[0], C[1], A[1], tone[q0], q0 || sh < 0 || a0 >= 0 ? -1 : sh) : box(A[0], C[0], A[1], C[1], tone[q0]);
        const px = up ? X + pu(C[0]) : X + Math.min(pu(A[0]), pu(A[1])), py = up ? Y + pv(A[0]) : Y + pv(C[0]);
        b.rect(px, py, up ? g : Math.abs(pu(A[1]) - pu(A[0])), up ? pv(A[1]) - pv(A[0]) : g, tone[2]);
      }, to === 'up' ? 'open' : 'grip', reach - L / n);
    };
    /** an arm at the shoulder u, on side d; `dim` tones set it off the torso it crosses. Returns the hand */
    const arm = (/** @type {number} */ u, /** @type {BlockArm} */ a, /** @type {number} */ d, dim = 0) => {
      const c = T[dim], cs = dim ? -1 : T[1], hs = dim ? [G[1], G[1], G[2]] : G, ss = dim ? -1 : G[1];
      if (a === 'down') { box(u - 4.5, -56, u + 4.5, -44, c, cs); box(u - 4.5, -44, u + 4.5, -42, trim); palm(u - 4.5, -42, u + 4.5, -30, 'down', sd ? 1 : -d, hs, ss); return [u, -34]; }
      if (a === 'up') { const e = u + d * (sd ? 24 : 9); box(u, -56, e + d * 4.5, -47, c); box(e - 4.5, -62, e + 4.5, -47, c, cs); box(e - 4.5, -64, e + 4.5, -62, trim); palm(e - 4.5, -78, e + 4.5, -64, 'up', sd ? -1 : -d, hs, ss); return [e, -74]; }
      if (a === 'hold' && !sd) { box(u + 4.5 * d, -50, u - d * 6, -41, c); box(u - d * 6, -50, u - d * 8, -41, trim); palm(u - d * 8, -50, u - d * 16, -41, d < 0 ? 'ahead' : 'back', -1, hs); return [u - d * 14, -45]; }
      box(u, -56, u + d * 12, -47, c); box(u + d * 12, -56, u + d * 14, -47, trim); palm(u + d * 14, -56, u + d * 27, -47, d < 0 ? 'back' : 'ahead', -1, hs); return [u + d * 23, -51];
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

/**
 * @typedef {Object} BlockReach
 * @property {'grip' | 'open' | 'pinch' | 'point'} [pose]  curled over a thing (default) · flat, palm up or waving · thumb and index closed on a small thing · one finger out
 * @property {'up' | 'down' | 'left' | 'right'} [from]  the edge of the frame the arm comes from (default 'up': the fingers point down)
 * @property {1 | -1} [thumb]  its side: 1 the screen's left (arm up or down) or top (arm left or right), −1 the other
 * @property {number} [arm]    length of the sleeve in px (default 480, out of any frame); 0 draws the hand alone, to lay over a thing that a person's own hand holds
 * @property {number} [lean]   how far the sleeve runs sideways per px of its length: an arm that comes straight down reads as a pipe, ±0.3 … 0.6 as an arm
 * @property {number} [lift]   the thumb reaches this much further, in twentieths of the hand
 */
const EDGES = ['up', 'down', 'left', 'right'];
/**
 * One hand on its arm, for a shot where only the hand is in the frame. Thing first, hand over it: the fingers cover its edge.
 * @param {{ skin?: Tones, sleeve?: Tones, trim?: number, wash?: [number, number] | null }} [look]
 * @returns {{ ramps: number[][], colors: number[], draw: (b: any, x: number, y: number, S: number, o?: BlockReach) => { x: number, y: number, w: number, h: number } }}
 *   draw: the held point on (x, y): under the fingers (grip), the finger tip (point), between the tips (pinch), the palm (open);
 *   S: the hand's width in px without the thumb, 11 or more. Returns the box of the hand (not the sleeve)
 */
export function createBlockHand(look = {}) {
  const { skin = /** @type {number[]} */ (LOOK.skin), sleeve = /** @type {number[]} */ (LOOK.top), trim = LOOK.trim, wash = null } = look;
  const air = (/** @type {number} */ c) => (wash ? mixHex(c, wash[0], wash[1]) : c), K = tones(skin).map(air), T = tones(sleeve).map(air), cuff = air(/** @type {number} */ (trim));
  /** @type {(b: any, x: number, y: number, S: number, o?: BlockReach) => any} */
  function draw(b, x, y, S, o = {}) {
    const { pose = 'grip', from = 'up', thumb = 1, arm = 480, lean = 0, lift = 0 } = o, k = S / 20;
    if (!HANDS[pose]) throw new Error(`block hand: pose '${pose}' is not one of ${Object.keys(HANDS).join(', ')}`);
    if (!EDGES.includes(from)) throw new Error(`block hand: from '${from}' is not one of ${EDGES.join(', ')}`);
    const X = Math.round(x), Y = Math.round(y), hz = from === 'left' || from === 'right', g = from === 'up' || from === 'left' ? 1 : -1, at = HANDS[pose].at;
    const A = (/** @type {number} */ a) => g * Math.round((a - at) * k), C = (/** @type {number} */ c) => Math.round(c * thumb * k), z = Math.max(1, Math.round(k * 3)), line1 = Math.max(1, Math.round(k * 0.9));
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    /** a block in px along (p0 … p1) and across (q0 … q1) the arm, with the shade strip on the screen's right or underside */
    const blk = (/** @type {number} */ p0, /** @type {number} */ q0, /** @type {number} */ p1, /** @type {number} */ q1, /** @type {number} */ c, sh = -1, skinned = true) => {
      const p = Math.min(p0, p1), q = Math.min(q0, q1), l = Math.max(1, Math.abs(p1 - p0)), w = Math.max(1, Math.abs(q1 - q0)), [rx, ry, rw, rh] = hz ? [X + p, Y + q, l, w] : [X + q, Y + p, w, l];
      b.rect(rx, ry, rw, rh, c); if (sh >= 0 && w > z + 1) hz ? b.rect(rx, ry + w - z, l, z, sh) : b.rect(rx + w - z, ry, z, l, sh);
      if (skinned) { x0 = Math.min(x0, rx); y0 = Math.min(y0, ry); x1 = Math.max(x1, rx + rw); y1 = Math.max(y1, ry + rh); }
    };
    if (arm > 0) {
      // the sleeve, in steps of a few px when it leans, so it stays a stack of blocks
      const w = Math.round(9.5 * k), s0 = A(-25), step = lean ? Math.max(2, Math.round(2 * k)) : arm;
      for (let d = 0; d < arm; d += step) { const e = Math.round((d + step / 2) * lean) * (lean ? 1 : 0); blk(s0 - g * d, e - w, s0 - g * Math.min(arm, d + step), e + w, T[0], T[1], false); }
      blk(A(-26), -w - 1, A(-21), w + 1, cuff, -1, false); blk(A(-21), Math.round(-7.5 * k), A(-13), Math.round(7.5 * k), K[0], K[1]);
    }
    handBlocks((a0, c0, a1, c1, tone, line) => {
      if (line) { const q = C(c0); blk(A(a0), q, A(a1), q + line1, K[2]); } else blk(A(a0), C(c0), A(a1), C(c1), K[tone], a0 < -12.5 ? K[1] : -1);
    }, pose, -16, lift);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  return { ramps: [K, T].map((c) => [c[2], c[1], c[0]]), colors: [...new Set([...K, ...T, cuff])], draw };
}
