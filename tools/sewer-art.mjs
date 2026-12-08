#!/usr/bin/env node
// Bake the sewer procedurally: node tools/sewer-art.mjs
// Nothing is painted: the red-brown brick, the moss and slime, the outflow pipe, the barred side tunnel, the iron ladder, the wet paving
// with its water channel, the brick barrel vault and the props are drawn here from hard-edged shapes in a few tones, projected with the
// scene camera like tools/castle-art.mjs does, and written at the native 320 x 180 scale to the files artSlots() lists (docs/art/rebake.md).
//   engine/assets/environments/sewer/   floor.png, backdrop.png (a brick barrel vault that fades into the murk)
//   engine/assets/walls/sewer-wall/, sewer-outflow/, sewer-grate/, sewer-ladder/   one image per wall slot
//   engine/assets/props/sewer-*/        one image per prop slot
// The four walls share one brick bond (courses 0.085 tile high, bricks about 0.21 long, each course offset at random), so they sit side by side.
import { PNG } from 'pngjs';
import { createView } from '../engine/render/view.js';
import { ART_DEPTH } from '../engine/render/far-slots.js';
import { books } from './content.mjs';
import { mod, smooth, clamp, hash, fbm, lerpC, scale, steps, inside, write, over, ramp, opaque, grainAt, face, polyFace, flame, bar, column, disc, propBaker, prepare } from './lib/art-kit.mjs';

const view = createView();
const { W, H, eye, top } = view.V;
const { f, horizon } = view;
const k = 320 / W; // The scene canvas is 320 x 180.

// ---- palettes --------------------------------------------------------------------------------------------------------
const BRICKS = [[132, 68, 50], [146, 80, 56], [114, 60, 46], [124, 88, 58], [100, 74, 50], [108, 82, 52]]; // old red-brown fired clay, some baked olive
const MORTAR = [92, 90, 72];
const MOSS = [[44, 76, 34], [68, 112, 42], [100, 146, 58]];
const RUST = [[40, 18, 10], [96, 42, 16], [150, 70, 26], [196, 106, 42], [232, 150, 78]];
const IRON = [[18, 22, 30], [48, 58, 74], [88, 102, 124], [134, 150, 172]];
const SLIME = [[16, 42, 20], [36, 84, 32], [72, 134, 42], [136, 190, 66]];
const WOOD = [[30, 22, 14], [62, 44, 28], [98, 70, 42], [140, 102, 64], [178, 136, 88]];
const STRAW = [[60, 44, 22], [110, 84, 40], [158, 126, 64], [200, 170, 98]];
const BONE = [[110, 100, 80], [180, 170, 142], [226, 218, 190]];
const WATER = [[10, 22, 18], [20, 42, 34], [32, 66, 52], [58, 104, 80]]; // dark green-brown
const DARK = [6, 10, 8];

// ---- brick ----------------------------------------------------------------------------------------------------------------
// `tu` runs along a wall in tiles with the tile edges at whole numbers, `v` up from the floor in tiles. Every brick edge is a function of
// the absolute position, so neighbouring tiles continue the same bond.
const CH = 0.085, BL = 0.21;
const jit = (idx, course, seed) => (hash(idx, course, seed + 3) - 0.5) * 0.05;
function brickAt(tu, v, lod, seed) {
  const course = Math.floor(v / CH + 1e-9), cv = v - course * CH;
  const q = tu + hash(course, 7, seed) * BL;
  let idx = Math.floor(q / BL);
  if (q < idx * BL + jit(idx, course, seed)) idx--; else if (q >= (idx + 1) * BL + jit(idx + 1, course, seed)) idx++;
  const left = idx * BL + jit(idx, course, seed), bx = q - left, len = BL + jit(idx + 1, course, seed) - jit(idx, course, seed);
  const mw = Math.max(0.011, lod * 0.9), hh = hash(idx, course, seed + 1), hv = hash(Math.floor(tu * 60), Math.floor(v * 60), seed + 2);
  const grit = clamp(1.6 - lod / 0.012);
  // damp climbs the wall from the foot; moss grows where it is wettest and in the mortar of a few bricks
  const wet = clamp((0.5 - v) / 0.4) * (0.6 + 0.6 * fbm(tu * 3, v * 3, seed + 8));
  const moss = steps(smooth(clamp((fbm(tu * 4, v * 5, seed + 9) + (0.42 - v) * 1.4 - 0.5) * 4)), 3);
  let c;
  if (cv < mw * 0.9 || bx < mw) { // mortar, dark and damp low down, with moss in it
    c = scale(MORTAR, (0.7 + 0.35 * hash(Math.floor(tu * 50), course, seed + 4)) * (1 - 0.3 * wet));
    return moss > 0 ? lerpC(c, MOSS[0], moss * 0.5) : c;
  }
  let shade = 1;
  if (cv > CH - 0.012) shade = 1.14; // a lit top edge
  else if (cv < mw * 0.9 + 0.012) shade = 0.78;
  else if (bx < mw + 0.012) shade = 1.06;
  else if (bx > len - 0.016) shade = 0.84;
  if (bx < mw + 0.02 && cv < mw + 0.02 || (bx > len - 0.02 && cv > CH - 0.02)) shade *= 0.88; // knocked corners
  c = scale(BRICKS[Math.floor(hh * BRICKS.length)], shade * (0.9 + 0.2 * hash(idx, course, seed + 6)));
  if (hash(idx, course, seed + 7) > 0.88) c = scale(c, 0.68); // sooty, damp
  c = lerpC(c, [60, 66, 46], 0.4 * clamp(wet)); // wet brick goes dark and green
  // moss grows brick by brick, thicker on some than others, with a little speckle
  c = lerpC(c, MOSS[hh > 0.5 ? 1 : 0], moss * (0.3 + 0.4 * hash(idx, course, seed + 12)) * (0.9 + 0.2 * hv));
  // slime streaks run down from the vault: long, narrow, darker and greener
  const streak = fbm(tu * 20, v * 1.1, seed + 3), sk = smooth(clamp((streak - 0.6) * 6)) * clamp(1.2 - v * 0.3);
  c = lerpC(c, [40, 70, 38], steps(sk, 3) * 0.55);
  // white saltpetre blooms, low and high on the brick
  const eff = steps(smooth(clamp((fbm(tu * 26, v * 22, seed + 21) - 0.64) * 7)), 2);
  if (eff > 0 && hh > 0.6 && hv > 0.45) c = lerpC(c, [190, 184, 154], eff * 0.25);
  if (grit > 0) c = scale(c, 1 + grit * 0.1 * (hv - 0.5));
  return c.map(x => Math.round(x / 4) * 4);
}
// A band of stone at the springing of the vault, where the wall turns into the arch above: lit on its lower lip.
function wallAt(tu, v, lod, seed) {
  const c = brickAt(tu, v, lod, seed);
  if (v > 1.36 && v < 1.5) { const t = (v - 1.36) / 0.14; return scale(c, 0.8 + 0.3 * (t < 0.15 ? 1.2 : 1 - t * 0.5)); }
  return c;
}

// ---- the four walls ---------------------------------------------------------------------------------------------------
// An outflow: a round culvert mouth with a rusty flange and a grating of upright bars, black inside, and a wet green stain running from it down to the floor.
function outflowAt(tu, v, lod, seed) {
  const dx = tu - Math.floor(tu) - 0.5, adx = Math.abs(dx), base = wallAt(tu, v, lod, seed), cy = 0.78;
  const d = Math.hypot(dx, v - cy);
  if (d < 0.185) {
    const bars = Math.abs(mod(dx, 0.074) - 0.037) < 0.012;
    if (bars) return ramp(RUST, 0.5 + 0.5 * (-dx / 0.185) * 0.6 + (hash(Math.floor(v * 90), 1, 5) - 0.5) * 0.25);
    const wetLow = clamp((cy - 0.07 - v) / 0.1);
    return lerpC(scale(DARK, 1.2 + 0.4 * (dx + 0.185)), WATER[2], wetLow * 0.7 * (hash(Math.floor(dx * 80), 2, 4) > 0.4 ? 1 : 0.4)).map(Math.round);
  }
  if (d < 0.25) { // the iron flange, with rivets round it
    const ang = Math.atan2(v - cy, dx), rivet = d > 0.215 && d < 0.235 && Math.abs(mod(ang * 4, 1) - 0.5) < 0.09;
    if (rivet) return ramp(RUST, 0.85);
    return ramp(RUST, 0.55 + 0.35 * -Math.cos(ang - 2.4) * (d < 0.205 ? 0.6 : 1) + (hash(Math.floor(dx * 70), Math.floor(v * 70), 3) - 0.5) * 0.2);
  }
  // the stain below the mouth: a wet green tongue narrowing as it runs down, with a rust streak at each side of the flange
  const run = clamp((cy - 0.2 - v) / (cy - 0.2)), tongue = 0.17 * (1 - 0.35 * run) + 0.04 * Math.sin(v * 24);
  if (v < cy - 0.2 && adx < tongue) {
    const core = clamp(1 - adx / tongue);
    return lerpC(base, scale(SLIME[0], 1.1 + 0.4 * (hash(Math.floor(adx * 60), Math.floor(v * 60), 9) - 0.5)), steps(0.3 + 0.35 * core, 3)).map(Math.round);
  }
  if (adx > 0.2 && adx < 0.23 && v < cy && v > 0.3 && hash(Math.floor(v * 30), adx > 0.21, 6) > 0.35) return lerpC(base, RUST[1], 0.55).map(Math.round);
  return base;
}
// A barred side tunnel: an arched opening ringed in lighter brick voussoirs, black behind its rusty bars, with a worn stone sill.
function grateAt(tu, v, lod, seed) {
  const dx = tu - Math.floor(tu) - 0.5, adx = Math.abs(dx), base = wallAt(tu, v, lod, seed), R = 0.29, spring = 0.72, lo = 0.1;
  const rr = v > spring ? Math.hypot(dx, v - spring) : adx, inOpen = v > lo && (v > spring ? rr < R : adx < R);
  if (inOpen) {
    const bars = Math.abs(mod(dx, 0.072) - 0.036) < 0.0105 || Math.abs(v - 0.4) < 0.013 || (v > spring - 0.02 && v < spring + 0.005);
    if (bars) return ramp(RUST, 0.45 + 0.4 * (-dx / R) * 0.5 + (hash(Math.floor(dx * 60), Math.floor(v * 80), 4) - 0.5) * 0.3);
    const glint = v < lo + 0.14 ? WATER[1 + (hash(Math.floor(dx * 50), Math.floor(v * 50), 1) > 0.8 ? 1 : 0)] : null;
    return glint ?? scale(DARK, 1 + 1.2 * clamp(1 - rr / R) * 0.4);
  }
  // voussoirs round the arch, and a header course of stone along the jambs
  const ring = v > spring ? rr : adx, outer = R + 0.075;
  if (ring < outer && v > lo - 0.03) {
    const ang = Math.atan2(v - spring, dx), seg = v > spring ? Math.floor(ang * 7) : Math.floor(v * 7), edge = Math.abs(mod(v > spring ? ang * 7 : v * 7, 1) - 0.5) > 0.465;
    const sc = edge || ring > outer - 0.012 ? 0.62 : 0.95 + 0.25 * hash(seg, 4, 8) - 0.18 * (dx > 0 ? dx / outer : 0);
    return scale([164, 116, 92], sc).map(Math.round);
  }
  if (v >= lo - 0.045 && v <= lo && adx < outer) return scale([150, 148, 132], 0.8 + 0.4 * (v - lo + 0.045) / 0.045).map(Math.round); // the sill
  return base;
}
// A ladder bolted to the wall: two rails and rungs every 0.17, with bolts, a shadow on the brick and rust streaks below the bolts.
function ladderAt(tu, v, lod, seed) {
  const dx = tu - Math.floor(tu) - 0.5, adx = Math.abs(dx), base = wallAt(tu, v, lod, seed);
  const rail = (d, vv) => Math.abs(d - 0.135) < 0.021 && vv > 0.02 && vv < 1.46;
  const rung = (dd, vv) => Math.abs(dd) < 0.14 && Math.abs(mod(vv - 0.1 + 0.085, 0.17) - 0.085) < 0.0125 && vv > 0.09 && vv < 1.42;
  if (rail(adx, v)) return ramp(RUST, 0.7 + (dx < 0 ? 0.12 : -0.12) + (hash(Math.floor(v * 80), dx < 0, 2) - 0.5) * 0.25);
  if (rung(dx, v)) return ramp(RUST, 0.8 - 0.5 * (mod(v - 0.1 + 0.085, 0.17) - 0.085) / 0.0125 * 0.4);
  // bolts and the brackets that hold the rails
  for (const sx of [-1, 1]) for (const by of [0.3, 0.8, 1.3]) if (Math.hypot(dx - sx * 0.135, (v - by) * 1.1) < 0.034) return ramp(IRON, 0.6 + (dx - sx * 0.135) * -10);
  if (rail(adx, v + 0.03) || rung(dx + 0.025, v + 0.025)) return scale(base, 0.55); // shadow to the right and below
  // rust runs down the brick from each bracket
  if (adx > 0.11 && adx < 0.16 && v < 1.3 && hash(Math.floor(adx * 60), 0, 3) > 0.55 && [0.3, 0.8].some(by => v < by && v > by - 0.22 * hash(Math.floor(adx * 60), 1, 3))) return lerpC(base, RUST[1], 0.5).map(Math.round);
  return base;
}
const WALLS = {
  'sewer-wall': (tu, v, lod) => wallAt(tu, v, lod, 5),
  'sewer-outflow': (tu, v, lod) => outflowAt(tu, v, lod, 5),
  'sewer-grate': (tu, v, lod) => grateAt(tu, v, lod, 5),
  'sewer-ladder': (tu, v, lod) => ladderAt(tu, v, lod, 5),
};

// ---- projection of a wall slot -------------------------------------------------------------------------------------
function bakeWalls(id) {
  const dir = books.buildings[id].assets;
  let count = 0;
  for (const slot of view.wallSlots) {
    if (slot.d > ART_DEPTH) continue;
    const width = Math.max(1, Math.round(slot.w * k)), height = Math.max(1, Math.round(slot.h * k));
    const png = new PNG({ width, height });
    const front = slot.kind === 'front';
    // Where the wall plane is at a point of the screen: tu along it with the tile edges at whole numbers (a front's at u = n + 0.5,
    // a side's at depth s = n - 0.1), v up it, and the size of a pixel there, in tiles.
    const at = (X, Y) => {
      const s = front ? view.near(slot.d) : f * (slot.l - 0.5) / Math.max(1, X - W / 2);
      const u = front ? (X - W / 2) * s / f : s;
      const along = front ? s / f : s * s / (f * (slot.l - 0.5));
      return { tu: u + (front ? 0.5 : 0.1) + 40, v: clamp(eye - (Y - H / 2) * s / f, 0, top), lod: Math.max(s / f, along) / k };
    };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const X = slot.x + (x + 0.5) * slot.w / width, Y = slot.y + (y + 0.5) * slot.h / height;
      if (!inside(slot.poly, X, Y)) continue;
      // Near the camera one sample per pixel keeps the stone crisp; farther away several are averaged, against shimmer.
      const centre = at(X, Y), n = centre.lod > 0.008 ? 3 : 1;
      let r = 0, g = 0, b = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const p = at(X + ((i + 0.5) / n - 0.5) * slot.w / width, Y + ((j + 0.5) / n - 0.5) * slot.h / height);
        const c = WALLS[id](p.tu, p.v, p.lod);
        r += c[0]; g += c[1]; b += c[2];
      }
      png.data.set([r / n / n, g / n / n, b / n / n, 255].map(Math.round), (y * width + x) * 4);
    }
    write(dir, slot.id, png); count++;
  }
  return count;
}

// ---- the floor, and the vault ------------------------------------------------------------------------------------------
// The floor is one picture of the ground ahead of the camera. Down the middle of it runs a channel of dark green-brown water (a tile's
// middle third), edged with a worn stone curb and a lip of foam; either side lies wet paving, small olive-grey setts in a running bond
// with puddles. The setts are greyer and darker than the walls' red-brown brick, so the floor reads apart from them.
const SETT = [[78, 84, 72], [70, 78, 66], [86, 90, 76], [62, 70, 62]];
function floorAt(x, s, lod) {
  const sv = s + 0.1, ax = Math.abs(x), mw = Math.max(0.012, lod * 0.9);
  const flow = fbm(x * 9, sv * 1.3, 31), ripple = Math.abs(mod(sv * 2.3 + flow * 1.4, 1) - 0.5);
  if (ax < 0.17) { // the channel: dark water with long ripples running with the flow, and a few pale glints
    let c = lerpC(WATER[0], WATER[2], steps(0.25 + 0.5 * flow + 0.25 * (ripple < 0.07 ? 1 : 0), 4));
    if (hash(Math.floor(x * 40), Math.floor(sv * 14), 8) > 0.965 && lod < 0.02) c = WATER[3];
    if (ax > 0.17 - mw * 1.2 - 0.02) c = lerpC(c, [118, 150, 120], 0.35 * steps(fbm(x * 30, sv * 6, 4), 3)); // foam along the curb
    return scale(c, steps(0.85 + 0.25 * clamp(1 - s * 0.05), 8)).map(Math.round);
  }
  if (ax < 0.25) { // the curb: a worn, lit lip, with its inner edge in shadow
    const t = (ax - 0.17) / 0.08;
    return scale([118, 116, 98], steps((t < 0.25 ? 0.7 : 1.05 - 0.15 * t) * (0.85 + 0.2 * clamp(1 - s * 0.05)) * (0.94 + 0.12 * hash(Math.floor(sv * 4), 3, 5)), 9));
  }
  // paving: setts 0.2 across and 0.1 deep, laid in a running bond
  const row = Math.floor(sv / 0.1), fz = sv - row * 0.1, q = x + 40 + (row & 1 ? 0.1 : 0), col = Math.floor(q / 0.2), fx = q - col * 0.2, hh = hash(col, row, 71);
  const damp = steps(smooth(clamp((fbm(x * 3, sv * 3, 12) - 0.45) * 5)), 3);
  if (fx < mw || fz < mw) return scale(lerpC([40, 46, 38], [30, 52, 36], damp), 0.85 + 0.3 * hash(Math.floor(x * 30), Math.floor(s * 30), 4)).map(Math.round);
  let shade = fz < mw + 0.012 ? 0.85 : fz > 0.1 - 0.012 ? 1.14 : fx < mw + 0.012 ? 1.08 : 1;
  let c = scale(SETT[(hh * 4) | 0], shade * (0.92 + 0.16 * hash(col, row, 5)));
  c = lerpC(c, [44, 76, 52], damp * 0.55); // puddles and slime in the low places
  if (damp >= 0.66) c = lerpC(c, WATER[1], 0.5);
  const grit = clamp(1.6 - lod / 0.02);
  if (grit > 0) c = scale(c, 1 + grit * 0.1 * (hash(Math.floor(x * 60), Math.floor(s * 60), 13) - 0.5));
  return scale(c, steps(0.8 + 0.28 * clamp(1 - s * 0.05), 9)).map(Math.round);
}
const SS = 3; // samples per axis per output pixel, against shimmer on the far ground
const floorW = Math.round(W * k), floorH = Math.round(H * k);
const floorPng = new PNG({ width: floorW, height: floorH });
for (let y = 0; y < floorH; y++) for (let x = 0; x < floorW; x++) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
    const Y = (y + (j + 0.5) / SS) / k, X = (x + (i + 0.5) / SS) / k, dy = Y - horizon;
    if (dy <= 0.5) continue;
    const s = f * eye / dy, c = floorAt((X - W / 2) * s / f, s, Math.max(s / f, s * s / (f * eye)) / k);
    r += c[0]; g += c[1]; b += c[2]; n++;
  }
  if (n >= SS * SS / 2) floorPng.data.set([r / n, g / n, b / n, 255].map(Math.round), (y * floorW + x) * 4);
}
write(books.environments.sewer.assets, 'floor', floorPng);

// The vault: a brick barrel, its courses running along the tunnel and closing in as they curve over, with a stone rib across it every tile,
// green moss where the damp collects at the springing, and drip stains running down the middle.
function ceilingAt(u, s, lod) {
  const tu = u + 40, sv = s + 0.1, rf = mod(sv, 1), band = Math.min(rf, 1 - rf), ang = Math.atan(u * 1.3), cr = ang / 0.1, cf = mod(cr, 1), cidx = Math.floor(cr);
  const edgeLoss = clamp(Math.abs(u) / 1.2);
  if (band < 0.07) { // a rib: stone, its face lit and its lower edge in shadow
    return scale([150, 120, 96], steps((band < 0.014 ? 0.6 : 0.95 - (band > 0.055 ? 0.15 : 0)) * (0.9 + 0.2 * hash(Math.floor(tu * 4), 3, 5)), 8));
  }
  const bl = 0.28, q = sv + (cidx & 1 ? bl / 2 : 0), bidx = Math.floor(q / bl), bf = q - bidx * bl;
  if (cf < 0.09 || bf < 0.02) return scale(MORTAR, 0.55);
  const hh = hash(bidx, cidx, 6);
  let c = scale(BRICKS[Math.floor(hh * BRICKS.length)], 0.78 * steps(0.92 + 0.16 * hash(cidx, bidx, 2), 8));
  const moss = smooth(clamp((fbm(tu * 1.5, sv * 0.8, 19) - 0.5) * 4)) * (0.4 + edgeLoss);
  c = lerpC(c, MOSS[0], steps(moss, 3) * 0.6);
  const drip = smooth(clamp((fbm(tu * 16, sv * 0.6, 23) - 0.62) * 6)) * (1 - edgeLoss);
  c = lerpC(c, [36, 62, 40], steps(drip, 3) * 0.6);
  return scale(c, 1 - 0.28 * edgeLoss);
}
const fog = books.environments.sewer.atmosphere;
const fogColor = fog.color.slice(1).match(/../g).map(hex => parseInt(hex, 16));
const ceilingPng = new PNG({ width: floorW, height: floorH });
for (let y = 0; y < floorH; y++) for (let x = 0; x < floorW; x++) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
    const Y = (y + (j + 0.5) / SS) / k, X = (x + (i + 0.5) / SS) / k, dy = horizon - Y;
    let c = fogColor;
    if (dy > 0.5) {
      const s = f * (top - eye) / dy, u = (X - W / 2) * s / f, lod = Math.max(s / f, s * s / (f * (top - eye))) / k;
      const haze = Math.max(0.2 + 0.4 * smooth(clamp((s - 2) / 8)), 1 - clamp(dy / 12));
      c = lerpC(scale(ceilingAt(u, s, lod), 0.9), fogColor, haze);
    }
    r += c[0]; g += c[1]; b += c[2]; n++;
  }
  ceilingPng.data.set([r / n, g / n, b / n, 255].map(Math.round), (y * floorW + x) * 4);
}
write(books.environments.sewer.assets, 'backdrop', ceilingPng);

console.log('walls:', Object.keys(WALLS).map(bakeWalls).reduce((a, b) => a + b, 0), 'slot images');

// ---- props ---------------------------------------------------------------------------------------------------------
// A prop is a function of its position in tiles: x across from the centre, y up from the ground (see tools/lib/art-kit.mjs).
const MASTER = 240; // pixels per tile
const props = {
  'sewer-drain': () => (x, y) => { // an iron cover seen from low down: a flat ellipse, with slots, a lip of rust and the wet dark under it
    const rx = 0.22, ry = 0.055, cy = 0.07, dx = x / rx, dy = (y - cy) / ry, d = Math.hypot(dx, dy);
    if (d > 1.12 || y < 0.012) return;
    if (d > 1) return opaque(ramp(RUST, 0.3 + 0.1 * dx)); // the iron seat
    if (d > 0.86) return opaque(ramp(IRON, 0.75 - 0.35 * dx - 0.2 * dy)); // the rim of the cover
    if (d > 0.8) return opaque(ramp(IRON, 0.2));
    const slot = Math.abs(mod(x * 11 + 0.5, 1) - 0.5) < 0.22;
    if (slot) return opaque(ramp(RUST, 0.55 + 0.35 * (dy < 0 ? 0.3 : -0.2) - 0.3 * dx));
    return [8, 18, 14, 255]; // the slots: black, a green glint in some
  },
  'sewer-pipe': () => {
    const water = (x, y) => (Math.abs(x - 0.085) < 0.012 && y > 0.04 && y < 0.34) ? opaque(ramp(WATER, 0.7 + 0.3 * Math.sin(y * 90))) : undefined;
    return over(
      disc(0.1, 0.025, 0.09, 0.022, SLIME, 0.3), // a puddle at the foot
      face(-0.1, 0.1, 0.02, 0.06, IRON, 0.5, 0.3), // the floor flange
      column(-0.065, 0.065, 0.05, 0.58, RUST, -0.25, 0.6),
      column(-0.08, 0.08, 0.2, 0.25, RUST, -0.05, 0.2), column(-0.08, 0.08, 0.38, 0.43, RUST, -0.05, 0.2), // couplings
      // the top is broken off: a jagged rim of torn metal round a black bore
      polyFace([[-0.065, 0.58], [-0.045, 0.64], [-0.02, 0.59], [0.012, 0.655], [0.04, 0.595], [0.065, 0.63], [0.065, 0.58]], RUST, 0.7, 0.4),
      disc(0, 0.585, 0.05, 0.02, [[6, 12, 10], [20, 30, 24]], 0.2, 0.3),
      // a mended strap with two bolts, a split seam that weeps down the side, and rust flaking off the left edge
      face(-0.07, 0.07, 0.46, 0.53, IRON, 0.6, 0.3, 0.3, 0.3), disc(-0.04, 0.495, 0.012, 0.012, IRON, 0.95), disc(0.04, 0.495, 0.012, 0.012, IRON, 0.95),
      (x, y) => (Math.abs(x - 0.03) < 0.006 && y > 0.3 && y < 0.36) ? opaque(DARK) : undefined,
      water,
      (x, y) => (Math.abs(x + 0.065) < 0.014 && y > 0.1 && y < 0.5 && hash(0, Math.floor(y * 50), 3) > 0.4) ? opaque(RUST[1]) : undefined);
  },
  'sewer-sludge': () => (x, y) => { // a flat pool of green sludge with a wet stone rim, bubbles and an oily sheen
    const rx = 0.2, ry = 0.05, cy = 0.068, dx = x / rx, dy = (y - cy) / ry, ang = Math.atan2(dy, dx);
    const edge = 1 + 0.12 * Math.sin(ang * 5 + 1) + 0.07 * Math.sin(ang * 9 + 2), d = Math.hypot(dx, dy) / edge;
    if (d > 1.18 || y < 0.01) return;
    if (d > 1) return opaque(scale(lerpC([40, 52, 40], [100, 104, 88], clamp(0.3 + (dy > 0 ? 0.3 : 0.7) - dx * 0.2)), 0.7 + 0.3 * hash(Math.floor(x * 70), 2, 4)));
    const bub = [[-0.09, 0.07, 0.02], [0.03, 0.08, 0.026], [0.11, 0.055, 0.016], [-0.02, 0.05, 0.014]].find(b => Math.hypot((x - b[0]) / b[2], (y - b[1]) / (b[2] * 0.7)) < 1);
    if (bub) return opaque(Math.hypot(x - bub[0] + bub[2] * 0.3, (y - bub[1]) * 1.4 - bub[2] * 0.2) < bub[2] * 0.4 ? [210, 238, 150] : ramp(SLIME, 0.78));
    const sheen = Math.abs(mod(dx * 3 - dy * 2 + 0.3, 1) - 0.5) < 0.09;
    return opaque(ramp(SLIME, clamp(0.45 + (dy > 0 ? 0.0 : 0.22) - 0.12 * dx + (sheen ? 0.2 : 0) + 0.15 * (fbm(x * 30, y * 30, 5) - 0.5))));
  },
  'sewer-valve': () => {
    const spoke = a => (x, y) => { const dx = x, dy = y - 0.46, d = Math.hypot(dx, dy); if (d > 0.125 || d < 0.02) return; const c = Math.cos(a), s = Math.sin(a); return Math.abs(dx * s - dy * c) < 0.011 ? opaque(ramp(RUST, 0.7 - dx * 2)) : undefined; };
    return over(
      face(-0.1, 0.1, 0.02, 0.06, IRON, 0.5, 0.3),
      column(-0.045, 0.045, 0.05, 0.37, RUST, -0.3, 0.6), column(-0.06, 0.06, 0.2, 0.25, IRON, 0.2, 0.2),
      column(-0.06, 0.06, 0.35, 0.4, RUST, 0.1, 0.3),
      // a yoke, the stem, then the handwheel, seen face-on
      face(-0.07, 0.07, 0.37, 0.4, IRON, 0.75, 0.3, 0.3, 0),
      bar(0, 0.4, 0, 0.5, 0.014, IRON),
      (x, y) => { const d = Math.hypot(x, y - 0.46); return d < 0.135 && d > 0.108 ? opaque(ramp(RUST, 0.65 - x * 2 - (y - 0.46) * 1.5 + grainAt(x, y, 0.3))) : undefined; },
      spoke(0), spoke(Math.PI / 4), spoke(Math.PI / 2), spoke(Math.PI * 0.75),
      disc(0, 0.46, 0.032, 0.032, RUST, 0.85, 0.6));
  },
  'sewer-gate': () => {
    const rod = (x, h) => over(
      column(x - 0.014, x + 0.014, 0.08, h, IRON, -0.15, 0.4),
      polyFace([[x - 0.02, h], [x + 0.02, h], [x, h + 0.06]], IRON, 0.65, 0.4));
    const bars = [-0.22, -0.15, -0.075, 0, 0.075, 0.15, 0.22].map(x => rod(x, 0.8));
    return over(
      ...bars,
      // one bar torn from the top and bent outward
      polyFace([[0.2, 0.8], [0.236, 0.8], [0.29, 0.74], [0.262, 0.73]], IRON, 0.6, 0.4),
      // the rails and posts
      face(-0.3, -0.24, 0.0, 0.86, RUST, 0.45, 0.35, 0.4, 0.5), face(0.24, 0.3, 0.0, 0.86, RUST, 0.4, 0.35, 0.4, 0.5),
      face(-0.3, 0.3, 0.06, 0.1, RUST, 0.55, 0.3, 0.4, 0.4), face(-0.3, 0.3, 0.45, 0.48, RUST, 0.55, 0.3, 0.4, 0.4), face(-0.3, 0.3, 0.74, 0.78, RUST, 0.6, 0.3, 0.4, 0.4),
      disc(-0.27, 0.885, 0.03, 0.03, RUST, 0.75, 0.6), disc(0.27, 0.885, 0.03, 0.03, RUST, 0.7, 0.6),
      // hinges on the left post, a hasp and a dead padlock on the right
      face(-0.33, -0.2, 0.2, 0.235, IRON, 0.7, 0.3, 0.3, 0), face(-0.33, -0.2, 0.62, 0.655, IRON, 0.7, 0.3, 0.3, 0),
      face(0.18, 0.3, 0.5, 0.53, IRON, 0.7, 0.3, 0.3, 0), face(0.2, 0.26, 0.4, 0.5, IRON, 0.35, 0.3, 0.4, 0.2), disc(0.23, 0.42, 0.02, 0.016, RUST, 0.85),
      // slime at the foot, where the water comes up to the gate
      (x, y) => (y < 0.1 && y > 0.04 && Math.abs(x) < 0.3 && fbm(x * 10, y * 30, 5) > 0.5 + y * 2) ? opaque(ramp(SLIME, 0.3)) : undefined);
  },
  'sewer-debris': () => {
    const plank = (x0, y0, x1, y1, r, t) => bar(x0, y0, x1, y1, r, [WOOD[0], WOOD[1], WOOD[2], WOOD[3]].map(c => scale(c, t)));
    const rope = (cx, cy, rx, ry) => (x, y) => { const dx = (x - cx) / rx, dy = (y - cy) / ry, d = Math.hypot(dx, dy); if (d > 1 || d < 0.46) return; return opaque(ramp([[70, 56, 34], [130, 106, 64], [182, 152, 100]], 0.55 + 0.4 * Math.sin(d * 18 + Math.atan2(dy, dx) * 2) * 0.5 - dx * 0.2)); };
    return over(
      disc(0.02, 0.02, 0.26, 0.035, SLIME, 0.2, 0.2), // damp, slimy ground under it
      // a crate stove in on one side, its slats gapped
      face(-0.24, 0.0, 0.02, 0.22, WOOD, 0.4, 0.3, 0.4, 0.6),
      face(-0.235, -0.01, 0.035, 0.065, WOOD, 0.75, 0.3, 0.3, 0.3), face(-0.235, -0.01, 0.1, 0.13, WOOD, 0.75, 0.3, 0.3, 0.3), face(-0.235, -0.01, 0.165, 0.195, WOOD, 0.75, 0.3, 0.3, 0.3),
      face(-0.235, -0.205, 0.02, 0.22, WOOD, 0.3, 0.3, 0.4, 0.4),
      polyFace([[-0.245, 0.22], [0.0, 0.22], [-0.02, 0.255], [-0.1, 0.24], [-0.17, 0.27], [-0.245, 0.24]], WOOD, 0.7, 0.3),
      // loose planks leaning on it and across it
      plank(0.02, 0.025, -0.08, 0.34, 0.017, 1.0), plank(0.12, 0.025, 0.04, 0.3, 0.014, 0.85), plank(-0.02, 0.2, 0.26, 0.04, 0.016, 1.1),
      // a rotted coil of rope
      rope(0.17, 0.09, 0.1, 0.075),
      // a rusty nail stuck through a plank
      bar(0.07, 0.22, 0.09, 0.29, 0.005, RUST));
  },
  'sewer-lantern': () => {
    const px = -0.06, lx = 0.06;
    const pane = (a, b) => (x, y) => (x > a && x < b && y > 0.6 && y < 0.78) ? [255, 200, 100, 255] : undefined;
    return over(
      (x, y) => Math.hypot((x - lx) / 0.09, (y - 0.69) / 0.1) < 1 ? [255, 170, 70, 58] : undefined,
      face(px - 0.08, px + 0.08, 0.02, 0.06, IRON, 0.5, 0.3), face(px - 0.05, px + 0.05, 0.06, 0.09, IRON, 0.7, 0.3, 0.3, 0),
      column(px - 0.02, px + 0.02, 0.08, 0.92, IRON, 0.0, 0.5), column(px - 0.03, px + 0.03, 0.4, 0.43, IRON, 0.25, 0.2),
      // an arm with a scroll under it, and a hook
      face(px, lx + 0.02, 0.9, 0.93, IRON, 0.7, 0.3, 0.3, 0), bar(px, 0.78, px + 0.06, 0.9, 0.009, IRON),
      bar(lx, 0.9, lx, 0.84, 0.007, IRON), disc(lx, 0.835, 0.016, 0.016, IRON, 0.8),
      // the lantern: a cap, glass panes between four iron ribs, a base, and the candle flame inside
      polyFace([[lx - 0.06, 0.8], [lx + 0.06, 0.8], [lx + 0.035, 0.84], [lx - 0.035, 0.84]], RUST, 0.55, 0.5),
      face(lx - 0.065, lx + 0.065, 0.78, 0.8, IRON, 0.8, 0.3, 0.3, 0),
      pane(lx - 0.05, lx + 0.05), face(lx - 0.06, lx + 0.06, 0.575, 0.605, IRON, 0.6, 0.3, 0.3, 0),
      bar(lx - 0.05, 0.6, lx - 0.05, 0.78, 0.008, IRON), bar(lx + 0.05, 0.6, lx + 0.05, 0.78, 0.008, IRON), bar(lx, 0.6, lx, 0.78, 0.006, IRON),
      flame(lx, 0.62, 0.12),
      polyFace([[lx - 0.05, 0.575], [lx + 0.05, 0.575], [lx + 0.03, 0.55], [lx - 0.03, 0.55]], RUST, 0.5, 0.5));
  },
  'sewer-nest': () => (x, y) => { // a heap of straw and rags and a few small bones, in a hollow of the floor
    const rx = 0.21, ry = 0.1, cy = 0.1, dx = x / rx, dy = (y - cy) / ry, edge = 1 + 0.1 * Math.sin(Math.atan2(dy, dx) * 6);
    // bones lie across the heap
    for (const [bx, by, a, len] of [[-0.06, 0.12, 0.5, 0.09], [0.08, 0.1, -0.7, 0.08], [0.0, 0.17, 0.15, 0.07]]) {
      const ex = Math.cos(a) * len, ey = Math.sin(a) * len, t = clamp(((x - bx) * ex + (y - by) * ey) / (len * len), -1, 1), dd = Math.hypot(x - bx - ex * t, y - by - ey * t);
      if (dd < 0.012 + (Math.abs(t) > 0.88 ? 0.007 : 0)) return opaque(ramp(BONE, 0.7 - (x - bx) * 3));
    }
    if (dx * dx + dy * dy > edge * edge || y < 0.01) return;
    // a torn rag, dull red, on the left
    if (inside([[-0.17, 0.1], [-0.07, 0.15], [-0.02, 0.2], [-0.09, 0.14], [-0.16, 0.16]], x, y)) return opaque(ramp([[56, 20, 20], [110, 44, 40], [150, 70, 58]], 0.6 + x));
    const strand = Math.sin(x * 70 + y * 26 + hash(Math.floor(x * 24), Math.floor(y * 24), 2) * 6), t = 0.45 + 0.3 * strand * 0.5 + (dy < 0 ? 0.2 : -0.1) - dx * 0.1 + grainAt(x, y, 0.4);
    return opaque(ramp(STRAW, t));
  },
};

const baker = propBaker({ view, books, artDepth: ART_DEPTH, k, master: MASTER });
for (const id of Object.keys(props)) console.log(id, baker(id, props[id](), prepare(id)), 'slot images');
