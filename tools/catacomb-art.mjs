#!/usr/bin/env node
// Bake the catacomb environment procedurally: node tools/catacomb-art.mjs
// Nothing is painted: the dressed stone, the bone-lined niches, the flagstones, the vault and the props are drawn here from
// hard-edged shapes in a few tones, projected with the scene camera like tools/cave-art.mjs does, and written at the native
// 320 x 180 scale to the files artSlots() lists (docs/art/rebake.md).
//   engine/assets/environments/catacomb/   floor.png, backdrop.png (a low stone vault that fades into the fog)
//   engine/assets/walls/catacomb-wall/, catacomb-niches/, catacomb-crypt/   one image per wall slot
//   engine/assets/props/catacomb-*/        one image per prop slot
// The three walls share one brick grid (courses 1/8 tile high, bricks half a tile long, running bond), so they sit side by side.
import fs from 'node:fs';
import { PNG } from 'pngjs';
import { createView } from '../engine/render/view.js';
import { ART_DEPTH } from '../engine/render/far-slots.js';
import { books } from './content.mjs';

const view = createView();
const { W, H, eye, top } = view.V;
const { f, horizon } = view;
const k = 320 / W; // The scene canvas is 320 x 180.

// ---- small helpers (copied from tools/cave-art.mjs, which stays as it is) ------------------------------------------
const mod = (a, n) => ((a % n) + n) % n;
const smooth = t => t * t * (3 - 2 * t);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
function hash(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi);
  const h = (i, j) => hash(xi + i, yi + j, s);
  return mix(mix(h(0, 0), h(1, 0), fx), mix(h(0, 1), h(1, 1), fx), fy);
}
function fbm(x, y, s, octaves = 3) {
  let sum = 0, amp = 0.5, total = 0;
  for (let o = 0; o < octaves; o++) { sum += amp * vnoise(x, y, s + o * 7); total += amp; x *= 2; y *= 2; amp /= 2; }
  return sum / total;
}
const lerpC = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const scale = (c, m) => c.map(v => clamp(v * m, 0, 255));
const steps = (value, n) => Math.round(value * n) / n; // a few tones, like the posterised art of the dungeon and the forest
const ramp = (r, t) => r[Math.max(0, Math.min(r.length - 1, Math.round(clamp(t) * (r.length - 1))))];
const LIGHT = (() => { const l = [-0.45, 0.6, 0.66], m = Math.hypot(...l); return l.map(v => v / m); })();
const lambert = (nx, ny, nz) => { const m = Math.hypot(nx, ny, nz) || 1; return Math.max(0, (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / m); };
function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function write(folder, name, png) {
  const dir = new URL(folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(new URL(name + '.png', dir), PNG.sync.write(png));
}

// ---- palettes --------------------------------------------------------------------------------------------------------
const STONE = [[84, 72, 60], [106, 92, 76], [126, 110, 90], [146, 128, 104]]; // warm dusty ochre-grey, by block
const MORTAR = [46, 40, 35];
const BONE = [[92, 80, 64], [146, 132, 106], [190, 176, 146], [226, 214, 184], [246, 238, 212]];
const DARK = [24, 19, 17]; // the inside of a niche
const SOCKET = [18, 13, 12];
const DUST = [158, 140, 110];

// ---- dressed stone -----------------------------------------------------------------------------------------------------
// `tu` runs along a wall in tiles with the tile edges at whole numbers, `v` up from the floor in tiles.
const COURSE = 0.125, BRICK = 0.5;
function stoneAt(tu, v, lod, seed, joints = true) {
  const course = Math.floor(v / COURSE + 1e-9), cv = v - course * COURSE;
  const q = tu - ((course & 1) ? BRICK / 2 : 0), idx = Math.floor(q / BRICK), bx = q - idx * BRICK;
  const mw = Math.max(0.012, lod * 0.9), hh = hash(joints ? idx : Math.floor(tu * 2), course, seed);
  const grit = clamp(1.6 - lod / 0.012); // detail finer than a pixel is left out
  if (cv < mw * 0.8 || (joints && bx < mw)) return scale(MORTAR, 0.85 + 0.3 * hash(Math.floor(tu * 40), course, seed + 1));
  let shade = 1;
  if (cv > COURSE - 0.016) shade = 1.22; // a lit top edge
  else if (cv < mw * 0.8 + 0.016) shade = 0.74; // a shadowed lower edge
  else if (joints && bx < mw + 0.014) shade = 1.1;
  else if (joints && bx > BRICK - 0.014) shade = 0.8;
  const base = STONE[Math.floor(hh * 4)];
  // Stains and dust, a few tones: darker streaks, and grime near the floor.
  const stain = steps(smooth(clamp((fbm(tu * 0.9, v * 1.4, seed + 5) - 0.5) * 4)), 3);
  shade *= 1 - 0.2 * stain;
  shade *= 0.72 + 0.28 * clamp(v / 0.25);
  if (grit > 0) shade *= 1 + grit * 0.12 * (hash(Math.floor(tu * 64), Math.floor(v * 64), seed + 2) - 0.5);
  // The odd brick is cracked, or chipped at the corner.
  if (joints && hh > 0.95 && Math.abs((bx - 0.25) - (cv - 0.06) * 1.6 + 0.012 * Math.sin(cv * 50)) < 0.004) return scale(MORTAR, 0.9);
  if (joints && hh < 0.08 && bx < 0.05 && cv > COURSE - 0.04 && (bx / 0.05 + (COURSE - cv) / 0.04 < 1)) return scale(MORTAR, 1.1);
  return scale(base, steps(shade, 9));
}

// ---- bones -------------------------------------------------------------------------------------------------------------
// Each painter takes a point and returns a colour or nothing; later layers are in front.
const over = (...layers) => (x, y) => { let found; for (const layer of layers) { const c = layer(x, y); if (c) found = c; } return found; };
const boneTone = (l, g = 0) => ramp(BONE, l + g);
function skull(cx, cy, r, dim = 1) {
  return (x, y) => {
    const dx = (x - cx) / r, dy = (y - cy) / r;
    const cranium = dx * dx + ((dy - 0.12) / 0.95) ** 2 <= 1;
    const jaw = Math.abs(dx) < 0.55 && dy > -0.98 && dy < -0.45;
    if (!cranium && !jaw) return;
    if (Math.hypot((dx + 0.4) / 0.3, (dy - 0.02) / 0.32) < 1 || Math.hypot((dx - 0.4) / 0.3, (dy - 0.02) / 0.32) < 1) return SOCKET;
    if (Math.hypot(dx / 0.11, (dy + 0.3) / 0.17) < 1) return SOCKET;
    if (jaw && dy < -0.6) return Math.floor((dx + 1) * 5) % 2 ? scale(BONE[1], dim) : scale(BONE[3], dim); // teeth
    const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, dx * dx + dy * dy * 0.8)));
    const l = lambert(dx * 0.8, dy * 0.8, nz + 0.3);
    return scale(boneTone(0.1 + 1.05 * l), dim);
  };
}
// A long bone from (x0, y0) to (x1, y1), thickness 2r, with a double knob at both ends.
function longBone(x0, y0, x1, y1, r, dim = 1) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), px = -dy / len, py = dx / len;
  const knob = (kx, ky) => (x, y) => {
    const d = Math.hypot(x - kx, y - ky);
    return d < r * 1.3 ? scale(boneTone(0.15 + 1.0 * lambert((x - kx) / r, (y - ky) / r, 0.9)), dim) : undefined;
  };
  const knobs = [knob(x0 + px * r * 0.75, y0 + py * r * 0.75), knob(x0 - px * r * 0.75, y0 - py * r * 0.75), knob(x1 + px * r * 0.75, y1 + py * r * 0.75), knob(x1 - px * r * 0.75, y1 - py * r * 0.75)];
  const shaft = (x, y) => {
    const t = ((x - x0) * dx + (y - y0) * dy) / (len * len);
    if (t < 0 || t > 1) return;
    const a = ((x - x0) * px + (y - y0) * py) / r;
    if (Math.abs(a) > 1) return;
    const l = (px * LIGHT[0] + py * LIGHT[1]) * a + Math.sqrt(1 - a * a) * LIGHT[2];
    return scale(boneTone(0.1 + 1.05 * l), dim);
  };
  return over(shaft, ...knobs);
}

// ---- the contents of a niche, lx across 0..0.375 and ly up 0..0.25 (in tiles) ----------------------------------------
const NICHES = [
  // two skulls in front of a third
  over(skull(0.19, 0.175, 0.055, 0.7), skull(0.105, 0.075, 0.066), skull(0.27, 0.075, 0.066)),
  // a stack of skulls, three and two
  over(skull(0.12, 0.17, 0.055, 0.7), skull(0.26, 0.17, 0.055, 0.7), skull(0.06, 0.065, 0.055), skull(0.19, 0.065, 0.055), skull(0.315, 0.065, 0.055)),
  // long bones laid in layers, a skull on top, so it reads as a heap of bones and not as slats
  over(...[0, 1, 2].map(i => longBone(0.02 + 0.015 * ((i * 3) % 4), 0.034 + 0.056 * i, 0.355 - 0.012 * ((i * 5) % 4), 0.034 + 0.056 * i + 0.006 * (i % 2), 0.025, 0.75 + 0.1 * i)), skull(0.115, 0.175, 0.052, 0.85)),
  // a skull on crossed bones
  over(longBone(0.03, 0.035, 0.345, 0.215, 0.02, 0.75), longBone(0.03, 0.215, 0.345, 0.035, 0.02, 0.85), skull(0.19, 0.09, 0.078)),
  // empty, with a stray bone and a fallen skull
  over(longBone(0.07, 0.025, 0.3, 0.03, 0.018, 0.85), skull(0.29, 0.07, 0.05, 0.9)),
  // sealed by a slab, flush with the stone round it, with one cross cut in it
  (lx, ly) => {
    if (lx < 0.012 || ly < 0.012 || lx > 0.363 || ly > 0.238) return scale(MORTAR, 1.1);
    if ((Math.abs(lx - 0.1875) < 0.009 && ly > 0.05 && ly < 0.2) || (Math.abs(ly - 0.15) < 0.009 && Math.abs(lx - 0.1875) < 0.05)) return scale(MORTAR, 1.2);
    return scale(STONE[2], 0.95 + 0.06 * hash(Math.floor(lx * 40), Math.floor(ly * 40), 8));
  },
];
const NICHE_CUM = [0.24, 0.46, 0.7, 0.84, 0.92, 1]; // the odds of each kind
const nicheKind = h => NICHE_CUM.findIndex(c => h < c);

// A niche seen at (lx, ly): the dark recess, shadowed on its top and left, with its contents.
function nicheInside(lx, ly, cell, row, seed) {
  const sealed = nicheKind(hash(cell, row, seed + 3)) === 5;
  let c = scale(DARK, 0.9 + 0.35 * clamp(ly / 0.25) * 0.5);
  const inner = NICHES[nicheKind(hash(cell, row, seed + 3))](lx, ly);
  if (inner) c = inner;
  if (!sealed) {
    // the recess is deep: its top and left sides throw shade on the bones, its sill catches the light
    const shade = (ly > 0.25 - 0.045 ? 0.55 : 1) * (lx < 0.03 ? 0.6 : 1) * (ly < 0.014 ? 1.25 : 1);
    c = scale(c, steps(shade * (0.88 + 0.12 * clamp(ly / 0.1)), 8));
  }
  return c;
}

// ---- the three walls ---------------------------------------------------------------------------------------------------
const NICHE_ROW = 0.375, NICHE_V0 = 0.25, NICHE_H = 0.25, NICHE_W = 0.375, NICHE_PIT = 0.5;
function nichesAt(tu, v, lod, seed) {
  const row = Math.floor((v - NICHE_V0) / NICHE_ROW), rl = v - NICHE_V0 - row * NICHE_ROW;
  if (row >= 0 && rl < NICHE_H) {
    const cell = Math.floor(tu / NICHE_PIT), cl = tu - cell * NICHE_PIT - (NICHE_PIT - NICHE_W) / 2;
    if (cl >= 0 && cl < NICHE_W) return nicheInside(cl, rl, cell, row, seed);
    return stoneAt(tu, v, lod, seed, false); // the pier between two niches is one dressed block
  }
  return stoneAt(tu, v, lod, seed);
}
// An arched recess with a sarcophagus in it, one to a tile (centre at tu = n + 0.5).
const ARCH = { spring: 0.5, inner: 0.36, outer: 0.47 };
function cryptAt(tu, v, lod, seed) {
  const cx = Math.floor(tu) + 0.5, dx = tu - cx, adx = Math.abs(dx);
  const dist = Math.hypot(dx, v - ARCH.spring);
  const above = v >= ARCH.spring;
  const inRecess = above ? dist < ARCH.inner : adx < ARCH.inner;
  if (inRecess) {
    // the back of the recess, and the sarcophagus on the floor of it
    const hh = clamp(0.5 + 0.5 * (1 - (above ? dist / ARCH.inner : 0)));
    let c = scale(DARK, 0.8 + 0.5 * clamp(v / 0.9) * 0.5);
    c = lerpC(c, scale(stoneAt(tu, v, lod, seed + 9), 0.32), 0.35);
    if (Math.abs(dx) < 0.1 && v > 0.62 && v < 0.78 && !(dx > 0.092)) { // a tablet on the back wall
      c = (Math.abs(v - 0.7) < 0.007 || Math.abs(v - 0.74) < 0.007 || Math.abs(v - 0.66) < 0.007) && adx < 0.07 ? scale(MORTAR, 0.9) : scale(STONE[1], 0.55);
    }
    if (v < 0.05 && adx < ARCH.inner) return scale(STONE[0], 0.55);
    if (adx < 0.31 && v >= 0.05 && v < 0.2) { // the chest, panelled
      const edge = adx > 0.295 ? 0.7 : 1, panel = (Math.abs(adx - 0.15) < 0.12 && v > 0.075 && v < 0.185) ? 0.9 : 1.06;
      return scale(STONE[1], steps((0.8 - dx * 0.25) * edge * panel, 9));
    }
    if (adx < 0.335 && v >= 0.2 && v < 0.28) return scale(STONE[2], steps(0.95 - dx * 0.22 + (v > 0.265 ? 0.18 : 0), 9)); // the lid's edge
    if (adx < 0.285 && v >= 0.28 && v < 0.34) { // the lid's top, seen from above, with a carved cross
      const cross = (Math.abs(dx) < 0.009 && v > 0.285) || (Math.abs(v - 0.318) < 0.007 && adx < 0.055);
      return cross ? scale(MORTAR, 1.1) : scale(STONE[3], steps(1.08 - dx * 0.2 + 0.1 * (hash(Math.floor(tu * 50), Math.floor(v * 50), seed) - 0.5), 9));
    }
    const shade = (adx > ARCH.inner - 0.03 ? 0.6 : 1) * (above && dist > ARCH.inner - 0.03 ? 0.65 : 1);
    return scale(c, steps(shade * hh, 8));
  }
  // the arch's ring of voussoirs, and the jambs below it
  if ((above && dist < ARCH.outer) || (!above && adx < ARCH.outer)) {
    if (above) {
      const a = Math.atan2(v - ARCH.spring, dx) / (Math.PI / 14), seg = Math.floor(a), fr = a - seg;
      if (fr < 0.045) return scale(MORTAR, 0.9);
      const bevel = dist < ARCH.inner + 0.014 ? 0.75 : dist > ARCH.outer - 0.014 ? 1.15 : 1;
      return scale(STONE[(hash(seg, 3, seed) * 4) | 0], steps(bevel * (0.95 + 0.1 * hash(Math.floor(tu * 50), Math.floor(v * 50), seed)), 9));
    }
    const course = Math.floor(v / COURSE), cv = v - course * COURSE;
    if (cv < 0.011) return scale(MORTAR, 0.9);
    const jamb = adx > ARCH.outer - 0.014 ? 0.8 : adx < ARCH.inner + 0.014 ? 0.75 : 1;
    return scale(STONE[(hash(course, dx > 0 ? 1 : 2, seed) * 4) | 0], steps(jamb * (cv > COURSE - 0.016 ? 1.2 : 1), 9));
  }
  return stoneAt(tu, v, lod, seed);
}
const WALLS = {
  'catacomb-wall': (tu, v, lod) => stoneAt(tu, v, lod, 5),
  'catacomb-niches': (tu, v, lod) => nichesAt(tu, v, lod, 5),
  'catacomb-crypt': (tu, v, lod) => cryptAt(tu, v, lod, 5),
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

// ---- the floor, and the vault ----------------------------------------------------------------------------------------
// Flagstones half a tile square, laid in running bond, worn in the middle, dusty in the corners, an odd one cracked. The floor is
// one picture of the ground ahead of the camera, so it does not need to repeat; its joints fall on the tile edges.
const FLAG = [[96, 84, 70], [112, 98, 82], [128, 112, 92], [104, 92, 80]];
function floorAt(x, s, lod) {
  const sv = s + 0.1, row = Math.floor(sv / 0.5), off = (row & 1) ? 0.25 : 0;
  const q = x + 40 - off, col = Math.floor(q / 0.5), fx = q - col * 0.5, fz = sv - row * 0.5;
  const mw = Math.max(0.016, lod * 0.9), hh = hash(col, row, 71);
  if (fx < mw || fz < mw) return scale(MORTAR, 0.8 + 0.3 * hash(Math.floor(x * 30), Math.floor(s * 30), 4));
  let shade = fz < mw + 0.022 ? 0.8 : fz > 0.5 - 0.02 ? 1.18 : fx < mw + 0.022 ? 1.12 : 1; // bevels: the near edge dark, the far lip lit
  const worn = smooth(clamp(1 - Math.hypot(fx - 0.25, fz - 0.25) / 0.3));
  shade *= 0.9 + 0.2 * worn;
  const dust = steps(smooth(clamp((fbm(x * 1.6 + 30, s * 1.6, 12) - 0.5) * 5)), 3);
  let c = lerpC(FLAG[(hh * 4) | 0], DUST, dust * 0.5);
  if (hh > 0.88 && Math.abs((fx - 0.25) * 0.8 - (fz - 0.25) + 0.04 * Math.sin(fx * 40)) < 0.006) return scale(MORTAR, 0.9);
  const grit = clamp(1.6 - lod / 0.02);
  if (grit > 0) shade *= 1 + grit * 0.1 * (hash(Math.floor(x * 50), Math.floor(s * 50), 13) - 0.5);
  return scale(c, steps(shade * (0.78 + 0.3 * clamp(1 - s * 0.05)), 9));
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
write(books.environments.catacomb.assets, 'floor', floorPng);

// The vault: courses of stone running across, with a rib every tile that springs from the walls and a boss in the middle.
function vaultAt(u, s, lod) {
  const tu = u + 0.5 + 40, sv = s + 0.1, rf = mod(sv, 1), band = Math.min(rf, 1 - rf);
  if (band < 0.07) { // the rib
    const boss = Math.hypot(tu - Math.floor(tu) - 0.5, band * 1.4) < 0.1 && Math.abs(u) < 0.5;
    if (boss) return scale(STONE[3], 1.1);
    return scale(STONE[2], band < 0.012 ? 0.55 : rf < 0.5 ? 0.95 : 0.75);
  }
  return stoneAt(tu, sv, lod, 9);
}
const fog = books.environments.catacomb.atmosphere;
const fogColor = fog.color.slice(1).match(/../g).map(hex => parseInt(hex, 16));
const ceilingPng = new PNG({ width: floorW, height: floorH });
for (let y = 0; y < floorH; y++) for (let x = 0; x < floorW; x++) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
    const Y = (y + (j + 0.5) / SS) / k, X = (x + (i + 0.5) / SS) / k, dy = horizon - Y;
    let c = fogColor;
    if (dy > 0.5) {
      const s = f * (top - eye) / dy, u = (X - W / 2) * s / f, lod = Math.max(s / f, s * s / (f * (top - eye))) / k;
      const haze = Math.max(0.25 + 0.4 * smooth(clamp((s - 2) / 8)), 1 - clamp(dy / 12));
      c = lerpC(scale(vaultAt(u, s, lod), 0.9), fogColor, haze);
    }
    r += c[0]; g += c[1]; b += c[2]; n++;
  }
  ceilingPng.data.set([r / n, g / n, b / n, 255].map(Math.round), (y * floorW + x) * 4);
}
write(books.environments.catacomb.assets, 'backdrop', ceilingPng);

console.log('walls:', Object.keys(WALLS).map(bakeWalls).reduce((a, b) => a + b, 0), 'slot images');

// ---- props ---------------------------------------------------------------------------------------------------------
// A prop is a function of its position in tiles: x across from the centre, y up from the ground. It returns [r, g, b, a]
// or nothing. It is drawn on a master grid, then reduced to each slot's size with a box filter.
const MASTER = 240; // pixels per tile
const opaque = c => c && [...c.map(Math.round), 255];
const grainAt = (x, y, a = 0.03) => (hash(Math.floor(x * 70), Math.floor(y * 70), 3) - 0.5) * a;
const STONE_R = [[48, 42, 38], [82, 72, 62], [116, 102, 86], [150, 134, 110], [186, 168, 140]];
const MARBLE = [[38, 37, 42], [76, 74, 84], [120, 117, 128], [166, 163, 172], [208, 205, 212]]; // cooler and paler than the wall, so a tomb stands out of it
const IRON = [[30, 27, 29], [62, 56, 54], [102, 92, 84], [142, 128, 112]];
const WAX = [[150, 134, 106], [196, 182, 150], [232, 220, 188], [250, 244, 224]];
const TERRA = [[70, 40, 30], [110, 62, 42], [154, 92, 56], [196, 126, 76], [226, 158, 98]];
// A box face: x0..x1 by y0..y1, a tone from the ramp that brightens to the left (the light), with an edge line on the shadow side.
const face = (x0, x1, y0, y1, pal, t, lean = 0.2, edge = 0.5, grain = 1) => (x, y) => {
  if (x < x0 || x >= x1 || y < y0 || y >= y1) return;
  const px = (x1 - x0) * 0.05;
  let l = t - lean * ((x - x0) / (x1 - x0) - 0.5) + grain * grainAt(x, y);
  if (x > x1 - px * 0.5 || y < y0 + 0.005) l -= edge * 0.5;
  if (x < x0 + px * 0.4 || y > y1 - 0.004) l += 0.18;
  return opaque(ramp(pal, l));
};
const polyFace = (pts, pal, t, lean = 0, grain = 1) => {
  const xs = pts.map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
  return (x, y) => inside(pts, x, y) ? opaque(ramp(pal, t - lean * ((x - x0) / (x1 - x0) - 0.5) + grain * grainAt(x, y))) : undefined;
};
const dark = (test, c = DARK) => (x, y) => test(x, y) ? [...c, 255] : undefined;
const flame = (cx, cy, h) => over(
  (x, y) => { const t = (y - cy) / h; if (t < 0 || t > 1) return; const hw = 0.3 * h * Math.sin(Math.PI * Math.pow(1 - t, 0.7)) * (1 - 0.2 * t); return Math.abs(x - cx - 0.1 * h * t * t) < hw ? [255, 120, 30, 255] : undefined; },
  (x, y) => { const t = (y - cy - 0.1 * h) / (h * 0.7); if (t < 0 || t > 1) return; const hw = 0.2 * h * Math.sin(Math.PI * Math.pow(1 - t, 0.7)); return Math.abs(x - cx - 0.06 * h * t * t) < hw ? [255, 205, 80, 255] : undefined; },
  (x, y) => { const t = (y - cy - 0.15 * h) / (h * 0.4); if (t < 0 || t > 1) return; const hw = 0.1 * h * Math.sin(Math.PI * Math.pow(1 - t, 0.7)); return Math.abs(x - cx) < hw ? [255, 246, 210, 255] : undefined; });
// A candle stub: wax from `y0` to `y1`, with a drip, and its flame.
const candle = (cx, y0, y1, hw = 0.014, wick = 0.07) => over(
  (x, y) => (Math.abs(x - cx) < hw && y >= y0 && y < y1) ? opaque(ramp(WAX, 0.62 - 0.9 * ((x - cx) / hw) * 0.3 + (y > y1 - 0.01 ? 0.3 : 0))) : undefined,
  (x, y) => (Math.abs(x - cx - hw * 0.9) < hw * 0.35 && y > y1 - 0.045 && y < y1) ? opaque(ramp(WAX, 0.95)) : undefined,
  (x, y) => (Math.abs(x - cx) < 0.003 && y >= y1 && y < y1 + 0.012) ? [40, 30, 26, 255] : undefined,
  flame(cx, y1 + 0.008, wick));

const props = {
  'catacomb-sarcophagus': () => {
    const panel = (x0, x1) => over(face(x0, x1, 0.075, 0.2, MARBLE, 0.3, 0.2, 0.2, 0), face(x0 + 0.012, x1 - 0.012, 0.088, 0.19, MARBLE, 0.42, 0.25, 0.1, 0));
    return over(
      face(-0.34, 0.34, 0, 0.05, MARBLE, 0.45, 0.2, 0.5, 0),
      face(-0.31, 0.31, 0.05, 0.22, MARBLE, 0.45, 0.3, 0.5, 0),
      panel(-0.275, -0.02), panel(0.02, 0.275),
      face(-0.335, 0.335, 0.22, 0.3, MARBLE, 0.62, 0.25, 0.5, 0),
      face(-0.285, 0.285, 0.3, 0.375, MARBLE, 0.82, 0.2, 0.2, 0),
      // a carved cross along the lid, and a worn crack
      (x, y) => ((Math.abs(x) < 0.01 && y > 0.305 && y < 0.37) || (Math.abs(y - 0.345) < 0.009 && Math.abs(x) < 0.055)) ? opaque(ramp(MARBLE, 0.3)) : undefined,
      (x, y) => (Math.abs(x - 0.2 - 0.1 * (y - 0.22) + 0.006 * Math.sin(y * 60)) < 0.0045 && y > 0.22 && y < 0.3) ? opaque(MARBLE[0]) : undefined);
  },
  'catacomb-sarcophagus-open': () => {
    const broken = [[0.2, 0], [0.36, 0], [0.36, 0.17], [0.31, 0.3], [0.285, 0.26], [0.26, 0.31], [0.225, 0.25], [0.19, 0.19]];
    return over(
      face(-0.34, 0.34, 0, 0.05, MARBLE, 0.45, 0.2, 0.5, 0),
      face(-0.31, 0.31, 0.05, 0.26, MARBLE, 0.42, 0.3, 0.5, 0),
      // the open top, seen from above: dark, with a skull and ribs
      dark((x, y) => inside([[-0.27, 0.265], [0.27, 0.265], [0.235, 0.34], [-0.235, 0.34]], x, y), [16, 12, 11]),
      (x, y) => { // ribs
        for (let i = 0; i < 4; i++) { const cx = -0.11 + i * 0.035, d = Math.hypot((x - cx) / 0.05, (y - 0.275) / 0.032); if (d < 1 && d > 0.55 && y > 0.268) return opaque(ramp(BONE, 0.45 + 0.3 * (1 - d))); }
      },
      skull(0.12, 0.3, 0.032),
      longBone(-0.2, 0.31, -0.05, 0.32, 0.007),
      face(-0.31, -0.2, 0.255, 0.275, MARBLE, 0.9, 0, 0.1, 0),
      face(0.2, 0.31, 0.255, 0.275, MARBLE, 0.7, 0, 0.1, 0),
      // the broken lid, leaning on the side of the chest, and fallen pieces
      polyFace(broken, MARBLE, 0.68, 0.5, 0),
      (x, y) => (y < 0.2 && y > 0.02 && Math.abs(x - 0.21 - 0.17 * y) < 0.005) || (Math.abs(x - 0.34) < 0.0055 && y > 0.01 && y < 0.14) ? opaque(MARBLE[0]) : undefined,
      polyFace([[-0.36, 0], [-0.26, 0], [-0.24, 0.045], [-0.3, 0.07], [-0.35, 0.04]], MARBLE, 0.85, 0.3),
      polyFace([[-0.2, 0], [-0.13, 0], [-0.12, 0.03], [-0.17, 0.045]], MARBLE, 0.7, 0.3));
  },
  'catacomb-candelabrum': () => {
    const bar = (x0, y0, x1, y1, r, pal = IRON) => (x, y) => {
      const dx = x1 - x0, dy = y1 - y0, t = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy));
      const d = Math.hypot(x - x0 - dx * t, y - y0 - dy * t);
      return d < r ? opaque(ramp(pal, 0.75 - 0.9 * ((x - x0 - dx * t) / r) * 0.5 + grainAt(x, y))) : undefined;
    };
    const arm = (sx) => over(bar(sx * 0.01, 0.35, sx * 0.08, 0.37, 0.008), bar(sx * 0.08, 0.37, sx * 0.115, 0.41, 0.008));
    return over(
        polyFace([[-0.115, 0], [0.115, 0], [0.07, 0.03], [-0.07, 0.03]], IRON, 0.6, 0.6),
      bar(0, 0.03, 0, 0.38, 0.011),
      (x, y) => Math.hypot((x) / 0.03, (y - 0.14) / 0.022) < 1 || Math.hypot((x) / 0.026, (y - 0.27) / 0.018) < 1 ? opaque(ramp(IRON, 0.75 - x * 3)) : undefined,
      arm(-1), arm(1),
      face(-0.135, -0.095, 0.4, 0.42, IRON, 0.7), face(-0.01, 0.01 + 0.005, 0.38, 0.4, IRON, 0.7), face(0.095, 0.135, 0.4, 0.42, IRON, 0.7),
      candle(-0.115, 0.42, 0.52), candle(0.115, 0.42, 0.5), candle(0, 0.4, 0.56, 0.015, 0.08));
  },
  'catacomb-candles': () => over(
    // a puddle of wax with the stubs standing in it
    (x, y) => Math.hypot(x / 0.15, (y - 0.018) / 0.028) < 1 ? opaque(ramp(WAX, 0.55 + 0.3 * (-x / 0.15) + (y > 0.03 ? 0.2 : 0))) : undefined,
    candle(-0.1, 0.02, 0.07, 0.016, 0.05), candle(0.1, 0.02, 0.09, 0.015, 0.05), candle(-0.04, 0.02, 0.13, 0.017, 0.06),
    candle(0.04, 0.03, 0.18, 0.018, 0.065), candle(0.0, 0.015, 0.1, 0.014, 0.05)),
  'catacomb-skulls': () => {
    const rows = [[0.045, 6, 0.082, 0.042, 1], [0.105, 5, 0.082, 0.04, 0.9], [0.165, 4, 0.082, 0.039, 0.82], [0.222, 2, 0.082, 0.038, 0.75]];
    const layers = [dark((x, y) => inside([[-0.25, 0], [0.25, 0], [0.12, 0.2], [-0.12, 0.27]], x, y), [20, 15, 14])];
    for (const [cy, n, sp, r, dim] of rows.slice().reverse()) {
      for (let i = 0; i < n; i++) layers.push(skull((i - (n - 1) / 2) * sp + 0.012 * Math.sin(cy * 90 + i * 5), cy + 0.004 * Math.cos(i * 4), r, dim));
    }
    return over(...layers, longBone(-0.27, 0.02, -0.1, 0.012, 0.008, 0.85));
  },
  'catacomb-bones': () => over(
    dark((x, y) => Math.hypot(x / 0.24, (y - 0.01) / 0.06) < 1, [26, 20, 18]),
    longBone(-0.26, 0.02, 0.1, 0.07, 0.014, 0.8), longBone(-0.18, 0.075, 0.22, 0.03, 0.014, 0.9), longBone(0.0, 0.14, -0.2, 0.025, 0.013, 0.85),
    longBone(-0.05, 0.03, 0.27, 0.12, 0.012, 0.95), longBone(0.05, 0.035, 0.28, 0.02, 0.011, 1), longBone(-0.22, 0.045, -0.02, 0.15, 0.012, 0.9),
    (x, y) => { // a rib cage's curved ribs
      for (let i = 0; i < 3; i++) { const cx = -0.02 + i * 0.045, d = Math.hypot((x - cx) / 0.055, (y - 0.04) / 0.045); if (d < 1 && d > 0.65 && y > 0.05) return opaque(ramp(BONE, 0.6 + 0.3 * (1 - d))); }
    },
    skull(0.185, 0.05, 0.042), longBone(0.15, 0.013, 0.26, 0.009, 0.008, 1)),
  'catacomb-urn': () => {
    const prof = [[0, 0.055], [0.03, 0.075], [0.12, 0.118], [0.2, 0.136], [0.28, 0.12], [0.34, 0.065], [0.39, 0.045], [0.43, 0.07], [0.455, 0.078]];
    const radius = y => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) return mix(prof[i - 1][1], prof[i][1], (y - prof[i - 1][0]) / (prof[i][0] - prof[i - 1][0])); return 0; };
    const handle = sx => (x, y) => { const d = Math.hypot((x - sx * 0.09) / 0.05, (y - 0.33) / 0.06); return d < 1 && d > 0.62 && Math.abs(x) > radius(y) - 0.005 ? opaque(ramp(TERRA, 0.6 - sx * 0.25)) : undefined; };
    const body = (x, y) => {
      if (y < 0 || y > 0.455) return;
      const r = radius(y), dx = x / r;
      if (Math.abs(dx) > 1) return;
      let l = 0.18 + 0.8 * lambert(dx * 0.9, 0.15, Math.sqrt(1 - dx * dx)) + grainAt(x, y);
      const band = (y > 0.185 && y < 0.225) || (y > 0.1 && y < 0.115) || (y > 0.36 && y < 0.375);
      if (band) {
        const meander = Math.floor((x + 1) * 38 + (y > 0.2 ? 0 : 1)) % 2 === 0;
        l = meander ? l - 0.45 : l + 0.1;
      }
      if (y > 0.42 && Math.abs(dx) < 0.88 && y < 0.447) return opaque(ramp(WAX, 0.7 + 0.3 * (-dx))); // the wax seal in the mouth
      return opaque(ramp(TERRA, l));
    };
    return over(handle(-1), handle(1), body);
  },
  'catacomb-altar': () => over(
    face(-0.31, 0.31, 0, 0.035, STONE_R, 0.45, 0.2),
    face(-0.27, -0.1, 0.035, 0.29, STONE_R, 0.62, 0.3), face(0.1, 0.27, 0.035, 0.29, STONE_R, 0.5, 0.3),
    dark((x, y) => x > -0.1 && x < 0.1 && y > 0.035 && y < 0.29, [30, 24, 22]),
    face(-0.3, 0.3, 0.29, 0.355, STONE_R, 0.78, 0.25),
    face(-0.265, 0.265, 0.355, 0.405, STONE_R, 1.0, 0.2, 0.2),
    (x, y) => (Math.abs(x + 0.13) < 0.12 && Math.abs(y - 0.325) < 0.006 && hash(Math.floor(x * 40), 1, 4) > 0.2) ? opaque(STONE_R[1]) : undefined, // a carved line
    skull(-0.11, 0.455, 0.048), candle(0.15, 0.405, 0.46, 0.02, 0.075),
    longBone(-0.2, 0.41, -0.15, 0.415, 0.007, 0.9)),
};

function bakeProp(id) {
  const { w, h, assets } = books.props[id];
  const mw = Math.ceil(w * MASTER), mh = Math.ceil(h * MASTER);
  const paint = props[id]();
  const master = new Float32Array(mw * mh * 4); // premultiplied
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
    const c = paint(((x + 0.5) / mw - 0.5) * w, (1 - (y + 0.5) / mh) * h);
    if (!c) continue;
    const a = (c[3] ?? 255) / 255, i = (y * mw + x) * 4;
    master[i] = c[0] * a; master[i + 1] = c[1] * a; master[i + 2] = c[2] * a; master[i + 3] = a;
  }
  // A dark outline round the solid shapes (not the glow, nor flames), so a prop stands out of the stone behind it at every size.
  const solid = (x, y) => x >= 0 && y >= 0 && x < mw && y < mh && master[(y * mw + x) * 4 + 3] > 0.85;
  const OUT = id.includes('sarcophagus') ? 4 : 3, edge = new Uint8Array(mw * mh);
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
    if (!solid(x, y) || master[(y * mw + x) * 4] / master[(y * mw + x) * 4 + 3] > 253) continue;
    if (!solid(x - OUT, y) || !solid(x + OUT, y) || !solid(x, y - OUT) || !solid(x, y + OUT)) edge[y * mw + x] = 1;
  }
  for (let i = 0; i < edge.length; i++) if (edge[i]) for (let c = 0; c < 3; c++) master[i * 4 + c] *= id.includes('sarcophagus') ? 0.25 : 0.45;
  let count = 0;
  for (const slot of view.propSlots(w, h).list) {
    if (slot.borrows || slot.d > ART_DEPTH) continue;
    const width = Math.max(1, Math.round(slot.full.w * k)), height = Math.max(1, Math.round(slot.full.h * k));
    const png = new PNG({ width, height });
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const x0 = Math.floor(x * mw / width), x1 = Math.max(x0 + 1, Math.floor((x + 1) * mw / width));
      const y0 = Math.floor(y * mh / height), y1 = Math.max(y0 + 1, Math.floor((y + 1) * mh / height));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
        const q = (j * mw + i) * 4; r += master[q]; g += master[q + 1]; b += master[q + 2]; a += master[q + 3]; n++;
      }
      if (a / n < 0.12) continue; // hard edges, like the rest of the pixel art
      png.data.set([r / a, g / a, b / a, 255 * Math.min(1, a / n * 1.25)].map(Math.round), (y * width + x) * 4);
    }
    write(assets, slot.id, png); count++;
  }
  return count;
}
for (const id of Object.keys(props)) console.log(id, bakeProp(id), 'slot images');
