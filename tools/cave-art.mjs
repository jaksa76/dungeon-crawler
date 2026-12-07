#!/usr/bin/env node
// Bake the cave environment procedurally: node tools/cave-art.mjs
// No painting is needed: the rock, the floor, the ceiling and the props are drawn here from noise and simple shapes, projected
// with the scene camera like tools/forest-art.mjs does, and written at the native 320 x 180 scale (docs/art/rebake.md).
//   engine/assets/environments/cave/   floor.png, backdrop.png (a rock ceiling that fades into the fog)
//   engine/assets/walls/cave-rock/, cave-crystal-rock/   one image per wall slot
//   engine/assets/props/cave-*/        one image per prop slot
import fs from 'node:fs';
import { PNG } from 'pngjs';
import { createView } from '../engine/render/view.js';
import { ART_DEPTH } from '../engine/render/far-slots.js';
import { books } from './content.mjs';

const view = createView();
const { W, H, eye, top } = view.V;
const { f, horizon } = view;
const k = 320 / W; // The scene canvas is 320 x 180.

// ---- noise ---------------------------------------------------------------------------------------------------------
const mod = (a, n) => ((a % n) + n) % n;
const smooth = t => t * t * (3 - 2 * t);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
function hash(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Value noise in lattice units; `n` wraps the lattice so a texture can repeat.
function vnoise(x, y, s, n = 4096) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi);
  const h = (i, j) => hash(mod(xi + i, n), mod(yi + j, n), s);
  return mix(mix(h(0, 0), h(1, 0), fx), mix(h(0, 1), h(1, 1), fx), fy);
}
function fbm(x, y, s, n = 4096, octaves = 4) {
  let sum = 0, amp = 0.5, total = 0;
  for (let o = 0; o < octaves; o++) { sum += amp * vnoise(x, y, s + o * 7, n); total += amp; x *= 2; y *= 2; n *= 2; amp /= 2; }
  return sum / total;
}
// Cellular noise: distance to the nearest and second nearest feature point, and the vector to the nearest.
function worley(x, y, s, n = 4096) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let f1 = 9, f2 = 9, dx = 0, dy = 0, cx = 0, cy = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const gx = mod(xi + i, n), gy = mod(yi + j, n);
    const px = xi + i + 0.15 + 0.7 * hash(gx, gy, s), py = yi + j + 0.15 + 0.7 * hash(gx, gy, s + 1);
    const d = Math.hypot(x - px, y - py);
    if (d < f1) { f2 = f1; f1 = d; dx = x - px; dy = y - py; cx = gx; cy = gy; } else if (d < f2) f2 = d;
  }
  return { f1, f2, dx, dy, cx, cy };
}
// Lambert light from the upper left, for a surface normal (nx, ny, nz).
const LIGHT = (() => { const l = [-0.45, 0.6, 0.66], m = Math.hypot(...l); return l.map(v => v / m); })();
function lambert(nx, ny, nz) {
  const m = Math.hypot(nx, ny, nz) || 1;
  return Math.max(0, (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / m);
}
const tint = (c, m) => c.map(v => clamp(v * m, 0, 255));
const lerpC = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

// ---- the rock ------------------------------------------------------------------------------------------------------
const SLATE = [60, 68, 84], WARM = [88, 76, 68], DAMP = [38, 52, 66];
// The rock's relief at (u, v): rounded lumps split by cracks, ridged ledges and grit. Taller is nearer the viewer. `lod` is the
// size of one output pixel in tiles: detail finer than that is faded out (it would only shimmer), and detail finer than the
// coarse grit is added where the rock is close enough to show it.
function relief(u, v, seed, lod = 0) {
  const wu = u + 0.42 * (fbm(u * 1.1, v * 1.1, seed + 1) - 0.5) + 0.1 * (fbm(u * 4.5, v * 4.5, seed + 2) - 0.5) + 0.04 * (fbm(u * 13, v * 13, seed + 12) - 0.5);
  const wv = v + 0.42 * (fbm(u * 1.1 + 9, v * 1.1, seed + 3) - 0.5) + 0.1 * (fbm(u * 4.5 + 5, v * 4.5, seed + 4) - 0.5) + 0.04 * (fbm(u * 13 + 7, v * 13, seed + 13) - 0.5);
  const big = worley(wu * 1.25, wv * 1.6, seed), small = worley(wu * 4.2 + 30, wv * 3.8, seed + 5);
  const dome = 1 - smooth(clamp(big.f1 / 0.85)), chip = 1 - smooth(clamp(small.f1 / 0.8));
  const crack = 1 - smooth(clamp((big.f2 - big.f1) / 0.13)), crack2 = 1 - smooth(clamp((small.f2 - small.f1) / 0.1));
  const ledge = 1 - Math.abs(2 * fbm(u * 2.2 + 3 * fbm(u * 0.7, v * 0.7, seed + 11), v * 4.5, seed + 6, 4096, 4) - 1);
  const grit = clamp(1.7 - lod / 0.025), fine = clamp(1.5 - lod / 0.01);
  let h = 0.42 * dome + 0.2 * chip + 0.26 * ledge - 0.17 * crack - 0.12 * crack2 + grit * 0.14 * (fbm(u * 20, v * 20, seed + 7, 4096, 3) - 0.5);
  if (fine > 0) { // close up: pits and flakes a few pixels across
    const tiny = worley(wu * 9 + 70, wv * 9, seed + 14);
    h += fine * (0.07 * (fbm(u * 46, v * 46, seed + 15, 4096, 2) - 0.5) - 0.06 * (1 - smooth(clamp((tiny.f2 - tiny.f1) / 0.12))));
  }
  return h;
}
const steps = (value, n) => Math.round(value * n) / n; // a few tones, like the posterised art of the dungeon and the forest
// Rock at (u, v): u along the wall in tiles, v up from the floor in tiles. Returns [r, g, b]. `phase` places the edges of the
// wall's tile in u, for the crystals.
function rock(u0, v, seed, crystals = false, lod = 0, phase = 0) {
  const u = u0 + 40; // keep the lattice coordinates positive
  const e = Math.max(0.006, lod * 0.8), h = relief(u, v, seed, lod);
  const gx = (relief(u + e, v, seed, lod) - relief(u - e, v, seed, lod)) / (2 * e), gy = (relief(u, v + e, seed, lod) - relief(u, v - e, seed, lod)) / (2 * e);
  const l = lambert(-gx * 0.38, -gy * 0.38, 1);
  let shade = 0.2 + 1.05 * l;
  shade *= 0.62 + 0.75 * clamp(h + 0.15); // hollows are in shadow
  shade *= 1 + 0.07 * Math.sin(v * 9 + 4 * fbm(u * 0.9, v * 0.6, seed + 8));
  const warm = steps(smooth(clamp((fbm(u * 0.8, v * 0.8, seed + 9) - 0.38) * 3.2)), 3);
  // Seeping water: darker, bluer streaks running down the rock, with a wet sheen.
  const streak = fbm(u * 5, v * 0.7, seed + 10, 4096, 3);
  const wet = steps(smooth(clamp((streak - 0.56) * 6)) * clamp(1.7 - v * 0.45, 0, 1), 3);
  const c = lerpC(lerpC(SLATE, WARM, warm * 0.85), DAMP, wet * 0.7);
  // Ambient occlusion where the rock meets the floor and the ceiling.
  const dark = clamp(0.5 + v * 2.2, 0, 1) * clamp(1.15 - 0.55 * Math.max(0, v - 1.7) / 0.7, 0.5, 1);
  let out = tint(c, steps(shade * (1 - 0.15 * wet) * dark, 9));
  if (wet > 0 && l > 0.62) out = lerpC(out, [150, 190, 225], 0.4 * wet);
  if (crystals) out = addCrystals(out, u, v, seed, phase);
  return out;
}
// Glowing blue crystals growing out of some of the blocks, and the light they throw on the rock around them. Both stay inside
// the wall's tile: the glow fades out towards its edges, so neighbouring slots meet without a seam.
const CRYSTAL_CELLS = 2.1; // clusters per tile
const edgeOf = (u, phase) => { const fr = mod(u - 40 + phase, 1); return Math.min(fr, 1 - fr); };
function addCrystals(base, u, v, seed, phase) {
  const x = u * CRYSTAL_CELLS, y = v * CRYSTAL_CELLS;
  const xi = Math.floor(x), yi = Math.floor(y), edge = edgeOf(u, phase);
  let out = base;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const gx = xi + i, gy = yi + j;
    if (hash(gx, gy, seed + 20) < 0.55) continue;
    const cx = gx + 0.2 + 0.6 * hash(gx, gy, seed + 21), cy = gy + 0.2 + 0.6 * hash(gx, gy, seed + 22);
    if (edgeOf(cx / CRYSTAL_CELLS, phase) < 0.22) continue; // no cluster near the edge of the tile
    const dx = (x - cx) / CRYSTAL_CELLS, dy = (y - cy) / CRYSTAL_CELLS; // tiles from the crystal root
    const glow = Math.exp(-(dx * dx + dy * dy) / 0.05) * smooth(clamp(edge / 0.3));
    out = out.map((c, n) => c + glow * [20, 70, 110][n] * 0.9);
    if (edge < 0.03) continue;
    let hit = null;
    for (let n = 0; n < 3; n++) {
      const a = Math.PI / 2 + (hash(gx, gy, seed + 30 + n) - 0.5) * 2.0, len = 0.14 + 0.2 * hash(gx, gy, seed + 40 + n), hw = 0.03 + 0.02 * hash(gx, gy, seed + 50 + n);
      const ax = Math.cos(a), ay = Math.sin(a);
      const along = dx * ax + dy * ay, across = -dx * ay + dy * ax;
      if (along < -0.01 || along > len) continue;
      const half = hw * Math.pow(1 - along / len, 0.65);
      if (Math.abs(across) > half) continue;
      const side = across / Math.max(half, 0.001); // -1 .. 1 over the crystal's width
      const light = steps(clamp(0.62 - side * 0.5 + (Math.abs(side) < 0.12 ? 0.35 : 0)), 5);
      const t = along / len;
      hit = lerpC(lerpC([60, 110, 190], [150, 230, 255], light), [210, 245, 255], t * t * 0.7 * light);
    }
    if (hit) return hit;
  }
  return out;
}

// ---- projection of a wall slot -------------------------------------------------------------------------------------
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
function bakeWalls(id, crystals) {
  const dir = books.buildings[id].assets;
  let count = 0;
  for (const slot of view.wallSlots) {
    if (slot.d > ART_DEPTH) continue;
    const width = Math.max(1, Math.round(slot.w * k)), height = Math.max(1, Math.round(slot.h * k));
    const png = new PNG({ width, height });
    const seed = slot.kind === 'front' ? 11 : 37, front = slot.kind === 'front';
    // Where the wall plane is at a point of the screen: u along it, v up it, and the size of a pixel there, in tiles.
    const at = (X, Y) => {
      const s = front ? view.near(slot.d) : f * (slot.l - 0.5) / Math.max(1, X - W / 2);
      const u = front ? (X - W / 2) * s / f : s;
      const along = front ? s / f : s * s / (f * (slot.l - 0.5));
      return { u, v: clamp(eye - (Y - H / 2) * s / f, 0, top), lod: Math.max(s / f, along) / k };
    };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const X = slot.x + (x + 0.5) * slot.w / width, Y = slot.y + (y + 0.5) * slot.h / height;
      if (!inside(slot.poly, X, Y)) continue;
      // Near the camera one sample per pixel keeps the rock crisp; farther away several are averaged, against shimmer.
      const centre = at(X, Y), n = centre.lod > 0.008 ? 3 : 1;
      let r = 0, g = 0, b = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const p = at(X + ((i + 0.5) / n - 0.5) * slot.w / width, Y + ((j + 0.5) / n - 0.5) * slot.h / height);
        const c = rock(p.u, p.v, seed, crystals, p.lod, front ? 0.5 : 0.1);
        r += c[0]; g += c[1]; b += c[2];
      }
      png.data.set([r / n / n, g / n / n, b / n / n, 255].map(Math.round), (y * width + x) * 4);
    }
    write(dir, slot.id, png); count++;
  }
  return count;
}

// ---- the ground, and the ceiling that fades into the dark ------------------------------------------------------------
// The floor is the same rubble as the walls seen from above: flat slabs and heaps, gravel on top, a few wet patches. It is
// one picture of the ground ahead of the camera, so it does not need to repeat.
function floorAt(x, s, lod) {
  const u = x * 1.25 + 60, v = s * 1.25 + 60, e = Math.max(0.02, lod);
  const h = relief(u, v, 77, lod);
  const gx = (relief(u + e, v, 77, lod) - relief(u - e, v, 77, lod)) / (2 * e), gy = (relief(u, v + e, 77, lod) - relief(u, v - e, 77, lod)) / (2 * e);
  const b = worley(x * 6 + 80, s * 6 + 80, 5);
  const tone = fbm(x * 0.9 + 30, s * 0.9 + 30, 9, 4096, 3);
  let shade = 0.38 + 0.8 * lambert(-gx * 0.3, -gy * 0.3 - 0.2, 1);
  shade *= 0.7 + 0.55 * clamp(h + 0.2);
  const pebble = lambert(b.dx * 1.6, -b.dy * 1.6, 0.8);
  shade *= 0.78 + 0.4 * pebble;
  shade *= 0.9 + 0.2 * smooth(clamp((b.f2 - b.f1) / 0.1));
  const wetness = steps(smooth(clamp((0.45 - tone) * 6)), 3);
  let c = lerpC([74, 76, 90], [96, 82, 70], steps(smooth(clamp((tone - 0.42) * 4)), 3) * 0.75);
  c = lerpC(c, [30, 50, 72], wetness * 0.75);
  let out = tint(c, steps(shade * (1 - 0.2 * wetness), 9));
  if (wetness > 0.35 && pebble > 0.95) out = lerpC(out, [150, 190, 225], 0.55); // glints on the wet stone
  return out;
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
write(books.environments.cave.assets, 'floor', floorPng);

const fog = books.environments.cave.atmosphere;
const fogColor = fog.color.slice(1).match(/../g).map(hex => parseInt(hex, 16));
const ceilingPng = new PNG({ width: floorW, height: floorH });
for (let y = 0; y < floorH; y++) for (let x = 0; x < floorW; x++) {
  const Y = (y + 0.5) / k, X = (x + 0.5) / k, dy = horizon - Y;
  let c = fogColor;
  if (dy > 0) {
    const s = f * (top - eye) / dy, u = (X - W / 2) * s / f, lod = Math.max(s / f, s * s / (f * (top - eye))) / k;
    // The rock ceiling, dimly lit and only partly lost in the fog; it meets the fog at the horizon, where the floor does.
    const haze = Math.max(0.2 + 0.4 * smooth(clamp((s - 2) / 8)), 1 - clamp(dy / 12));
    c = lerpC(tint(rock(u, s * 0.9, 61, false, lod), 0.95), fogColor, haze);
  }
  ceilingPng.data.set([...c.map(Math.round), 255], (y * floorW + x) * 4);
}
write(books.environments.cave.assets, 'backdrop', ceilingPng);

console.log('walls:', bakeWalls('cave-rock', false) + bakeWalls('cave-crystal-rock', true), 'slot images');

// ---- props ---------------------------------------------------------------------------------------------------------
// A prop is a function of its position in tiles: x across from the centre, y up from the ground. It returns [r, g, b, a]
// or nothing. It is drawn on a master grid, then reduced to each slot's size with a box filter.
const MASTER = 240; // pixels per tile

const LIMESTONE = [158, 146, 132], LIMESTONE_DARK = [74, 66, 72];
// A cone-shaped stalagmite: base radius r, height h, root at (cx, 0).
function stalagmite(cx, r, h, seed) {
  return (x, y) => {
    if (y < 0 || y > h) return;
    const t = y / h, wob = 1 + 0.5 * (fbm(y * 7, seed, seed) - 0.5) + 0.12 * Math.sin(y * 31 + seed);
    const half = r * Math.pow(1 - t, 0.85) * wob + (t < 0.05 ? r * 0.08 : 0);
    const dx = (x - cx) / Math.max(half, 0.004);
    if (Math.abs(dx) > 1) return;
    const nz = Math.sqrt(1 - dx * dx), l = lambert(dx * 0.9, 0.25, nz);
    const bands = 0.88 + 0.24 * (fbm(x * 40, y * 14, seed, 4096, 3) - 0.5);
    let c = tint(lerpC(LIMESTONE_DARK, LIMESTONE, clamp(0.2 + l * 1.1)), (0.55 + 0.6 * l) * bands * (0.8 + 0.4 * t * 0.5));
    if (dx > -0.5 && dx < -0.28 && t > 0.1 && t < 0.8) c = lerpC(c, [215, 225, 235], 0.4); // wet highlight
    if (t < 0.12) c = tint(c, 0.7 + 0.3 * t / 0.12); // dark where it meets the floor
    return [...c, 255];
  };
}
const over = (...layers) => (x, y) => { // the last layer that has a pixel wins: later layers are in front
  let found;
  for (const layer of layers) { const c = layer(x, y); if (c) found = c; }
  return found;
};
// A lumpy ellipse (a stone) centred at (cx, cy) with radii rx, ry.
function stone(cx, cy, rx, ry, seed, palette = [[48, 54, 68], [118, 118, 126]]) {
  return (x, y) => {
    const dx = (x - cx) / rx, dy = (y - cy) / ry;
    const ang = Math.atan2(dy, dx), lump = 1 + 0.16 * Math.sin(ang * 3 + seed * 7) + 0.1 * Math.sin(ang * 5 + seed * 3);
    const d = Math.hypot(dx, dy);
    if (d > lump) return;
    const nz = Math.sqrt(Math.max(0, 1 - (d / lump) ** 2));
    const l = lambert(dx * 0.9, dy * 0.9, nz + 0.2);
    const speck = fbm(x * 70, y * 70, seed) - 0.5;
    const c = tint(lerpC(palette[0], palette[1], clamp(l * 1.1)), 0.65 + 0.5 * l + speck * 0.5);
    return [...(d > lump * 0.9 ? tint(c, 0.7) : c), 255];
  };
}

const props = {
  'cave-stalagmites': (w, h) => over(
    stalagmite(-0.13, 0.085, h * 0.5, 1), stalagmite(0.16, 0.07, h * 0.42, 2), stalagmite(0.02, 0.13, h * 0.98, 3)),
  'cave-rubble': (w, h) => over(
    ...[[-0.2, 0.05, 0.1, 0.07], [0.18, 0.045, 0.11, 0.065], [-0.02, 0.08, 0.14, 0.1], [-0.1, 0.12, 0.1, 0.07], [0.09, 0.13, 0.09, 0.06], [0.23, 0.1, 0.05, 0.04], [-0.27, 0.025, 0.05, 0.03]]
      .map(([x, y, rx, ry], i) => stone(x, y, rx, ry, i + 4))),
  'cave-pool': (w, h) => (x, y) => {
    // A shallow pool seen from low down: a flat ellipse of black water in a ring of stones.
    const rx = 0.31, ry = 0.075, cy = 0.085, dx = x / rx, dy = (y - cy) / ry, d = Math.hypot(dx, dy);
    if (d > 1.22) {
      const sx = ((hash(Math.floor((x + 0.5) * 9), 5, 6) - 0.5) * 0.1), ang = Math.atan2(dy, dx);
      const rimR = 1.22 + 0.2 * Math.abs(Math.sin(ang * 4.5 + 1));
      if (d > rimR || y < 0) return;
      const l = clamp(0.35 + 0.5 * (dy > 0 ? -dx * 0.3 + 0.7 : 0.2) + sx);
      const c = tint(lerpC([40, 46, 60], [112, 112, 122], l), 0.75 + 0.45 * (fbm(x * 40, y * 40, 5) - 0.5) + 0.3 * l);
      return [...(d > rimR - 0.08 ? tint(c, 0.7) : c), 255];
    }
    if (d > 1) return [...tint([70, 72, 82], 0.8 + 0.2 * (fbm(x * 50, y * 50, 3))), 255]; // wet lip of the pool
    // Water: dark teal, a pale sheen toward the far side, ripple rings and a few glints.
    const deep = clamp(1 - d * d);
    let c = lerpC([22, 54, 72], [8, 22, 38], deep);
    c = lerpC(c, [90, 150, 175], clamp((dy + 0.2) * 0.45) * 0.35);
    const ripple = Math.sin(d * 24 - 1.2) * 0.5 + 0.5;
    if (ripple > 0.9 && d < 0.8) c = lerpC(c, [120, 180, 200], 0.4);
    if (Math.abs(dy - 0.15) < 0.07 && dx > -0.55 && dx < -0.1 && hash(Math.floor(x * 70), 1, 2) > 0.3) c = lerpC(c, [190, 225, 235], 0.8);
    return [...c.map(Math.round), 255];
  },
  'cave-crystals': (w, h) => {
    const crystal = (cx, tilt, hw, ch, shade) => (x, y) => {
      const t = y / ch, bx = cx + tilt * y;
      if (y < 0 || t > 1) return;
      const half = t < 0.72 ? hw : hw * (1 - (t - 0.72) / 0.28);
      const dx = (x - bx) / half;
      if (Math.abs(dx) > 1) return;
      const face = dx < -0.15 ? 0.95 : dx > 0.45 ? 0.45 : 0.75; // facets: lit, middle, shadowed
      let c = lerpC([60, 80, 200], [150, 235, 255], clamp(face * shade * (0.55 + 0.6 * t)));
      if (Math.abs(dx + 0.15) < 0.05) c = lerpC(c, [235, 252, 255], 0.7);
      if (t < 0.12) c = tint(c, 0.6 + 0.4 * t / 0.12);
      return [...c.map(Math.round), 255];
    };
    const glow = (x, y) => {
      const d = Math.hypot(x / 0.3, (y - 0.15) / 0.28);
      if (d > 1 || y < 0) return;
      return [90, 170, 255, Math.round(70 * (1 - d) ** 2)];
    };
    return over(glow, crystal(-0.12, -0.18, 0.045, 0.22, 0.8), crystal(0.13, 0.2, 0.05, 0.27, 0.85),
      crystal(-0.02, -0.04, 0.07, h * 0.9, 1), crystal(0.06, 0.1, 0.045, 0.3, 0.95), crystal(-0.07, -0.25, 0.04, 0.2, 0.9));
  },
  'cave-brazier': (w, h) => {
    const iron = (x, y) => {
      const dark = [30, 28, 32], mid = [78, 72, 70];
      const bowlY = h * 0.58;
      if (y > bowlY - 0.08 && y < bowlY + 0.01) {
        const half = 0.15 - Math.max(0, bowlY - 0.025 - y) * 0.5;
        if (Math.abs(x) < half) return [...lerpC(dark, mid, clamp(0.45 - x * 2 + (y - bowlY) * 3)), 255];
      }
      // three legs and a stem
      const spread = (bowlY - y) / bowlY;
      if (y >= 0 && y < bowlY - 0.04) {
        for (const lean of [-1, 0, 1]) {
          const lx = lean === 0 ? 0 : lean * (0.02 + 0.115 * spread);
          if (Math.abs(x - lx) < 0.016 - (lean === 0 ? 0 : 0.002)) return [...lerpC(dark, mid, x < lx ? 0.7 : 0.25), 255];
        }
        if (y < 0.04 && Math.abs(x) < 0.15) return [...lerpC(dark, mid, 0.2), 255];
      }
    };
    const fireTop = h * 0.58, flameLayer = (scale, c1, c2, wob) => (x, y) => {
      const t = (y - fireTop + 0.02) / (h * 0.36 * scale);
      if (t < 0 || t > 1) return;
      const half = 0.12 * scale * Math.sin(Math.PI * Math.pow(1 - t, 0.75)) * (1 - 0.3 * t);
      const sway = wob * t * t;
      if (Math.abs(x - sway) > half) return;
      return [...lerpC(c1, c2, t).map(Math.round), 255];
    };
    const halo = (x, y) => {
      const d = Math.hypot(x / 0.34, (y - fireTop - 0.07) / 0.34);
      if (d > 1) return;
      return [255, 150, 60, Math.round(60 * (1 - d) ** 2)];
    };
    return over(halo, iron, flameLayer(1, [255, 70, 20], [255, 150, 40], 0.05), flameLayer(0.75, [255, 150, 30], [255, 220, 90], 0.035),
      flameLayer(0.45, [255, 225, 120], [255, 250, 200], 0.02));
  },
  'cave-bones': (w, h) => {
    const bone = (x, y, shade = 1) => [...tint([214, 204, 182], 0.8 * shade + 0.25 * lambert(0.3, y * 6, 1)), 255];
    const line = (x0, y0, x1, y1, r) => (x, y) => {
      const dx = x1 - x0, dy = y1 - y0, t = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy));
      const d = Math.hypot(x - (x0 + dx * t), y - (y0 + dy * t));
      const knob = (t < 0.07 || t > 0.93) ? 1.7 : 1;
      if (d > r * knob) return;
      return [...tint([216, 206, 184], 0.7 + 0.5 * (1 - d / (r * knob))), 255];
    };
    const skull = (x, y) => {
      const cx = 0.07, cy = 0.1, dx = (x - cx) / 0.085, dy = (y - cy) / 0.075;
      const jaw = Math.abs(x - cx) < 0.045 && y > 0.015 && y < 0.055;
      if (Math.hypot(dx, dy) > 1 && !jaw) return;
      const eye = [-0.4, 0.4].some(e => Math.hypot((x - cx - e * 0.085) / 0.022, (y - cy + 0.005) / 0.026) < 1);
      const nose = Math.abs(x - cx) < 0.009 && y > 0.06 && y < 0.082;
      if (eye || nose) return [28, 24, 26, 255];
      if (jaw && Math.hypot(dx, dy) > 1) return [...tint([190, 180, 160], 0.75 + 0.1 * Math.sin((x - cx) * 300)), 255];
      return bone(x, y, clamp(0.7 + 0.5 * (-dx * 0.4 + dy * 0.3)));
    };
    const ribs = [0, 1, 2].map(i => (x, y) => {
      const cx = -0.14, cy = 0.012 + i * 0.002, a = (x - cx - i * 0.03) / (0.1 - i * 0.012), b = (y - cy) / (0.08 - i * 0.01);
      const d = Math.hypot(a, b);
      if (y < 0 || d > 1 || d < 0.8 || y < cy) return;
      return bone(x, y, 0.85);
    });
    return over(...ribs, line(-0.24, 0.03, 0.2, 0.012, 0.014), line(-0.05, 0.02, 0.22, 0.05, 0.012), skull);
  },
};

function bakeProp(id) {
  const { w, h, assets } = books.props[id];
  const mw = Math.ceil(w * MASTER), mh = Math.ceil(h * MASTER);
  const paint = props[id](w, h);
  const master = new Float32Array(mw * mh * 4); // premultiplied
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
    const c = paint(((x + 0.5) / mw - 0.5) * w, (1 - (y + 0.5) / mh) * h);
    if (!c) continue;
    const a = (c[3] ?? 255) / 255, i = (y * mw + x) * 4;
    master[i] = c[0] * a; master[i + 1] = c[1] * a; master[i + 2] = c[2] * a; master[i + 3] = a;
  }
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
