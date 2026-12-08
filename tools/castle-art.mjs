#!/usr/bin/env node
// Bake the castle interior procedurally: node tools/castle-art.mjs
// Nothing is painted: the ashlar, the hanging banners, the wall torches, the arrow slits, the chequered floor, the timber ceiling and the
// props are drawn here from hard-edged shapes in a few tones, projected with the scene camera like tools/catacomb-art.mjs does, and
// written at the native 320 x 180 scale to the files artSlots() lists (docs/art/rebake.md).
//   engine/assets/environments/castle/   floor.png, backdrop.png (a timber ceiling that fades into the fog)
//   engine/assets/walls/castle-wall/, castle-banner/, castle-tapestry/, castle-torch/, castle-slit/   one image per wall slot
//   engine/assets/props/castle-*/        one image per prop slot
// The five walls share one ashlar grid (courses 1/4 tile high, blocks half a tile long, running bond), so they sit side by side.
import { PNG } from 'pngjs';
import { createView } from '../engine/render/view.js';
import { ART_DEPTH } from '../engine/render/far-slots.js';
import { books } from './content.mjs';
import { mod, smooth, clamp, hash, fbm, lerpC, scale, steps, lambert, inside, write, over, ramp, opaque, grainAt, face, polyFace, flame, bar, outlined, propBaker } from './lib/art-kit.mjs';

const view = createView();
const { W, H, eye, top } = view.V;
const { f, horizon } = view;
const k = 320 / W; // The scene canvas is 320 x 180.

// ---- palettes --------------------------------------------------------------------------------------------------------
const ASHLAR = [[150, 144, 134], [164, 157, 146], [138, 134, 128], [156, 148, 136]]; // light warm grey, by block
const MORTAR = [76, 70, 64];
const WOOD = [[38, 24, 16], [80, 52, 32], [124, 82, 50], [168, 116, 70], [204, 150, 96]];
const IRON = [[24, 24, 30], [58, 58, 68], [98, 98, 112], [146, 146, 160]];
const STEEL = [[30, 34, 48], [76, 86, 110], [124, 136, 162], [178, 190, 214], [230, 236, 248]];
const GOLD = [[84, 54, 14], [146, 102, 26], [212, 162, 46], [246, 204, 90], [255, 238, 168]];
const RED = [[56, 8, 12], [104, 16, 22], [158, 28, 34], [200, 50, 48], [228, 92, 78]];
const BLUE = [[14, 22, 58], [28, 50, 116], [42, 78, 160], [68, 112, 196], [112, 152, 226]];
const CREAM = [[120, 110, 90], [176, 166, 142], [220, 212, 188], [244, 238, 218]];
const PLAIN = [[52, 50, 54], [92, 90, 94], [136, 132, 130], [182, 176, 166], [222, 214, 198]]; // the pillar: pale, with real shadow
const HERALDRY = { cloth: RED, field: BLUE }; // every banner is red with gold and a blue-field crowned shield

// ---- dressed stone -----------------------------------------------------------------------------------------------------
// `tu` runs along a wall in tiles with the tile edges at whole numbers, `v` up from the floor in tiles.
const COURSE = 0.25, BLOCK = 0.5;
function ashlarAt(tu, v, lod, seed) {
  const course = Math.floor(v / COURSE + 1e-9), cv = v - course * COURSE;
  const q = tu - ((course & 1) ? BLOCK / 2 : 0), idx = Math.floor(q / BLOCK), bx = q - idx * BLOCK;
  const mw = Math.max(0.014, lod * 0.9), hh = hash(idx, course, seed);
  const grit = clamp(1.6 - lod / 0.012); // detail finer than a pixel is left out
  if (cv < mw * 0.8 || bx < mw) return scale(MORTAR, 0.85 + 0.3 * hash(Math.floor(tu * 40), course, seed + 1));
  let shade = 1;
  if (cv > COURSE - 0.02) shade = 1.16; // a lit top edge
  else if (cv < mw * 0.8 + 0.02) shade = 0.76; // a shadowed lower edge
  else if (bx < mw + 0.018) shade = 1.08;
  else if (bx > BLOCK - 0.018) shade = 0.82;
  else {
    // the dressed face is slightly proud of its margin: a lit lip along the top and left, and tooling marks on some blocks
    const inner = cv > 0.03 && cv < COURSE - 0.045 && bx > 0.035 && bx < BLOCK - 0.035;
    if (!inner) shade *= 0.97;
    else if (hh > 0.55 && grit > 0 && Math.floor((bx + cv) * 38) % 3 === 0) shade *= 0.955; // chisel strokes
  }
  const base = ASHLAR[Math.floor(hh * 4)];
  const stain = steps(smooth(clamp((fbm(tu * 0.7, v * 1.1, seed + 5) - 0.55) * 4)), 3);
  shade *= 1 - 0.14 * stain;
  shade *= 0.8 + 0.2 * clamp(v / 0.3);
  if (grit > 0) shade *= 1 + grit * 0.09 * (hash(Math.floor(tu * 64), Math.floor(v * 64), seed + 2) - 0.5);
  // The odd block is cracked, or chipped at its corner.
  if (hh > 0.96 && Math.abs((bx - 0.25) - (cv - 0.12) * 1.5 + 0.012 * Math.sin(cv * 50)) < 0.005) return scale(MORTAR, 0.9);
  if (hh < 0.07 && bx < 0.06 && cv > COURSE - 0.05 && (bx / 0.06 + (COURSE - cv) / 0.05 < 1)) return scale(MORTAR, 1.1);
  return scale(base, steps(shade, 9));
}
// How far in from its tile's edge (in u) a point is, 0 .. 0.5: what the glow and the cloth fade out by.
const edgeOf = tu => { const fr = mod(tu, 1); return Math.min(fr, 1 - fr); };

// ---- heraldry ------------------------------------------------------------------------------------------------------------
// A crowned shield centred at (0, 0), about 0.3 tile across, returning a colour or nothing. `field` is the shield's own colour.
function crest(x, y, s, field) {
  const u = x / s, w = y / s;
  const gold = (l, hi) => ramp(GOLD, 0.55 + 0.35 * l + (hi ? 0.2 : 0));
  // the crown: a band with three points and a jewel in it
  if (w >= 0.125 && w < 0.152 && Math.abs(u) < 0.088) return Math.abs(u) < 0.014 ? ramp(RED, 0.6) : gold(-u * 2, w > 0.145);
  for (const px of [-0.066, 0, 0.066]) {
    const t = (w - 0.152) / 0.07;
    if (t >= 0 && t < 1 && Math.abs(u - px) < 0.026 * (1 - t)) return gold(-(u - px) * 8, false);
  }
  // the shield: a gold rim, a field with a gold chevron and a gold pellet above it
  const half = w > -0.03 ? 0.115 : 0.115 * (w + 0.17) / 0.14;
  if (w < 0.11 && w > -0.17 && Math.abs(u) < half) {
    if (Math.abs(u) > half - 0.02 || w > 0.09 || (w < -0.03 && half - Math.abs(u) < 0.026)) return gold(-u * 3, u < 0 && w > -0.03);
    if (Math.abs(w - (0.015 - 0.85 * Math.abs(u))) < 0.02 && w > -0.14) return gold(-u * 2, false);
    if (Math.hypot(u, w - 0.062) < 0.02) return gold(0, true);
    return ramp(field, 0.45 - u * 0.4);
  }
}
// A banner of cloth with a swallowtail foot, a gold border and a crest. `dx` across from its middle, `v` up. `o`: half width, top, foot
// height at the edge and the depth of the swallowtail, the crest's height and size, and the scheme (cloth and field ramps).
function cloth(dx, v, o) {
  const adx = Math.abs(dx), foot = o.foot + o.tail * (1 - adx / o.half);
  if (adx > o.half || v > o.top || v < foot) return;
  if (v > o.top - 0.03) return ramp(o.scheme.cloth, 0.25 - dx * 0.2); // the loop over the rod, in shadow
  const trim = adx > o.half - 0.026 || v < foot + 0.03;
  if (v < foot + 0.012) return ramp(GOLD, Math.floor(dx * 55 + 100) % 2 ? 0.55 : 0.8); // fringe
  if (trim) return ramp(GOLD, 0.62 + 0.25 * (-dx / o.half) * 0.8);
  const c = crest(dx, v - o.crestY, o.crestS, o.scheme.field);
  if (c) return c;
  const fold = steps(0.5 + 0.5 * Math.sin(dx * 31 + 0.5), 3);
  return ramp(o.scheme.cloth, 0.5 - dx * 0.5 / o.half * 0.35 + 0.18 * (fold - 0.5) + 0.12 * (v - o.crestY) * 0.3);
}

// ---- the four walls ---------------------------------------------------------------------------------------------------
const BANNER = { half: 0.22, top: 1.26, foot: 0.3, tail: 0.14, crestY: 0.82, crestS: 1.1 };
function bannerAt(tu, v, lod, seed) {
  const dx = tu - Math.floor(tu) - 0.5, o = { ...BANNER, scheme: HERALDRY };
  const base = ashlarAt(tu, v, lod, seed);
  // the rod, with a gold knob at each end
  if (Math.abs(v - 1.285) < 0.02 && Math.abs(dx) < 0.255) return ramp(WOOD, 0.35 + 0.3 * (v - 1.285) / 0.02);
  if (Math.hypot(Math.abs(dx) - 0.265, (v - 1.285) * 1.2) < 0.03) return ramp(GOLD, 0.75);
  const c = cloth(dx, v, o);
  if (c) return c;
  // the banner throws a shadow to the right and below it onto the stone
  if (cloth(dx - 0.03, v + 0.025, o) || (Math.abs(dx - 0.01) < 0.255 && Math.abs(v - 1.285) < 0.026)) return scale(base, 0.62);
  return base;
}
// A tapestry: a wide woven hanging on a rod, with a border, tassels along its foot and a scene in a few tones: a stag in front of a tree
// under a gold sun, hills behind. `dx` across from its middle, `v` up. Returns a colour or nothing; it stays inside its tile.
const TAP = { half: 0.43, top: 1.3, foot: 0.3, sceneLo: 0.42, sceneHi: 1.14, sceneHalf: 0.345 };
function tapestry(dx, v, lod) {
  const adx = Math.abs(dx);
  if (adx > TAP.half || v > TAP.top || v < TAP.foot - 0.06) return;
  if (v < TAP.foot) { // tassels: a gold knot and tail every 0.1
    const f1 = mod(dx + 0.05, 0.1) - 0.05;
    return Math.abs(f1) < 0.016 * (1 - (TAP.foot - v) / 0.07) && adx < TAP.half - 0.012 ? ramp(GOLD, 0.45 + 0.3 * (v - TAP.foot + 0.06) / 0.06 - f1 * 8) : undefined;
  }
  if (v > TAP.top - 0.03) return ramp(RED, 0.2 - dx * 0.2); // the loop over the rod
  const sx = dx / TAP.sceneHalf, w = (v - TAP.sceneLo) / (TAP.sceneHi - TAP.sceneLo);
  const inScene = Math.abs(sx) < 1 && w > 0 && w < 1;
  const thread = lod < 0.01 && Math.floor(v * 90) % 2 ? 0.93 : 1; // the weave, where it can be seen
  if (!inScene) { // the border: a dark red band between two gold lines, then the red ground
    const edge = Math.min(TAP.half - adx, v - TAP.foot, TAP.top - 0.03 - v);
    if (edge < 0.014 || (edge > 0.04 && edge < 0.054)) return ramp(GOLD, 0.62 - dx * 0.3);
    return ramp(RED, (edge < 0.04 ? 0.35 : 0.55) * thread - dx * 0.15);
  }
  const gold = (t) => ramp(GOLD, t);
  const SKY = [[84, 116, 132], [124, 158, 172], [170, 196, 196]], GREEN = [[26, 52, 38], [48, 82, 56], [78, 110, 64]], BROWN = [[44, 28, 20], [78, 50, 32], [112, 74, 44]];
  // the sun, with a ring
  const sun = Math.hypot(sx - 0.45, (w - 0.8) * 1.15);
  if (sun < 0.12) return gold(0.85);
  if (sun < 0.16) return gold(0.45);
  // the stag: body, legs, neck, head and antlers, dark against the hills
  const px = sx - 0.28, py = w - 0.3;
  const body = Math.hypot(px / 0.2, (py - 0.02) / 0.08) < 1;
  const legs = py > -0.1 && py < 0.0 && [-0.14, -0.07, 0.08, 0.15].some(l => Math.abs(px - l) < 0.014);
  const neck = Math.abs(px + 0.17 - (py - 0.02) * 0.4) < 0.045 && py > 0.0 && py < 0.2;
  const head = Math.hypot((px + 0.25) / 0.06, (py - 0.21) / 0.035) < 1;
  const antler = (py > 0.22 && py < 0.34 && (Math.abs(px + 0.24 - (py - 0.22) * 0.5) < 0.008 || Math.abs(px + 0.19 - (py - 0.22) * 0.6) < 0.008 || (Math.abs(py - 0.29) < 0.007 && px > -0.3 && px < -0.16)));
  if (body || legs || neck || head || antler) return BROWN[py > 0.1 ? 0 : 1];
  // the tree: a trunk and a round crown
  const tx = sx + 0.55;
  if (Math.abs(tx) < 0.035 && w < 0.5) return BROWN[1];
  if (Math.hypot(tx / 0.22, (w - 0.62) / 0.2) < 1) return GREEN[Math.hypot(tx + 0.06, w - 0.66) < 0.1 ? 2 : 1];
  // the hills: two ridges, then the ground in front
  if (w < 0.2 + 0.04 * Math.cos(sx * 5)) return GREEN[2];
  if (w < 0.38 + 0.07 * Math.sin(sx * 3 + 1)) return GREEN[1];
  return SKY[w > 0.7 ? 0 : w > 0.5 ? 1 : 2].map(c => c * thread);
}
function tapestryAt(tu, v, lod, seed) {
  const dx = tu - Math.floor(tu) - 0.5, base = ashlarAt(tu, v, lod, seed);
  if (Math.abs(v - 1.32) < 0.02 && Math.abs(dx) < 0.46) return ramp(WOOD, 0.35 + 0.3 * (v - 1.32) / 0.02);
  if (Math.hypot(Math.abs(dx) - 0.47, (v - 1.32) * 1.2) < 0.026) return ramp(GOLD, 0.75);
  const c = tapestry(dx, v, lod);
  if (c) return c;
  if (tapestry(dx - 0.03, v + 0.025, lod) || (Math.abs(dx - 0.01) < 0.46 && Math.abs(v - 1.32) < 0.026)) return scale(base, 0.62);
  return base;
}
// A wall torch: a wood-and-iron brand in a ring on the wall, with its flame, soot above it and warm light on the stone round it. It
// hangs low (flame at 0.8 tile), so the flame is in view even from the next tile.
function torchAt(tu, v, lod, seed) {
  const cell = Math.floor(tu), dx = tu - cell - 0.5, adx = Math.abs(dx), y = v + 0.2; // `y`: the shapes are drawn 0.2 higher
  let c = ashlarAt(tu, v, lod, seed);
  const d = Math.hypot(dx, (v - 0.82) * 0.9), glow = steps(Math.exp(-d * d / 0.06) * smooth(clamp(edgeOf(tu) / 0.28)), 8);
  const soot = steps(clamp(1 - adx / 0.06) * clamp((y - 1.15) / 0.12) * clamp(1.5 - y), 3);
  c = scale(c, 1 - 0.3 * soot);
  c = c.map((x, i) => clamp(x * (1 + 0.6 * glow * [1, 0.72, 0.36][i]) + glow * [44, 20, 0][i], 0, 255));
  // the iron backplate and rings, then the brand and the flame
  if (adx < 0.07 && y > 0.55 && y < 0.62) return ramp(IRON, 0.5 + (y - 0.58) * 6 - dx * 1.5);
  if (adx < 0.034 && ((y > 0.66 && y < 0.71) || (y > 0.8 && y < 0.85))) return ramp(IRON, 0.7 - dx * 6);
  if (adx < 0.026 && y > 0.58 && y < 0.87) return ramp(WOOD, 0.6 - dx * 12 + (hash(Math.floor(y * 90), 3, 5) - 0.5) * 0.3);
  if (adx < 0.02 + 0.05 * clamp((y - 0.86) / 0.07) && y >= 0.86 && y < 0.93) return ramp(IRON, 0.55 - dx * 4);
  if (adx < 0.035 && y >= 0.93 && y < 0.95) return [20, 14, 12];
  const fl = flame(0, 0.93, 0.26)(dx, y);
  if (fl) return fl.slice(0, 3);
  // a halo round the flame
  if (Math.hypot(dx, (y - 1.02) * 0.8) < 0.1) return c.map((x, i) => clamp(x * 1.15 + [38, 20, 0][i], 0, 255));
  return c;
}
// A cruciform arrow slit in a splayed recess, daylight in it.
function slitAt(tu, v, lod, seed) {
  const cell = Math.floor(tu), dx = tu - cell - 0.5, adx = Math.abs(dx), c = ashlarAt(tu, v, lod, seed);
  const lo = 0.3, hi = 0.95, tipH = 0.1, rec = 0.1 * (v > hi ? clamp(1 - (v - hi) / tipH) : 1);
  if (v < lo || v > hi + tipH || adx > rec) return c;
  if (adx > rec - 0.014 || v < lo + 0.014) return scale(MORTAR, 0.8); // the frame's edge
  const open = adx < 0.026 * (v > hi ? clamp(1 - (v - hi) / tipH) : 1) && v > lo + 0.06;
  const cross = Math.abs(v - 0.68) < 0.016 && adx < 0.082;
  if (open || cross) return lerpC([156, 196, 232], [214, 232, 248], clamp((v - lo) / 0.7)).map(Math.round);
  // the splayed sides of the recess: the left one catches the light, the right is in shadow; a sloped sill below
  if (v < lo + 0.07) return scale(c, 1.22);
  return scale(ASHLAR[2], dx < 0 ? 0.92 : 0.55);
}
const WALLS = {
  'castle-wall': (tu, v, lod) => ashlarAt(tu, v, lod, 5),
  'castle-banner': (tu, v, lod) => bannerAt(tu, v, lod, 5),
  'castle-tapestry': (tu, v, lod) => tapestryAt(tu, v, lod, 5),
  'castle-torch': (tu, v, lod) => torchAt(tu, v, lod, 5),
  'castle-slit': (tu, v, lod) => slitAt(tu, v, lod, 5),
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

// ---- the floor, and the ceiling ------------------------------------------------------------------------------------------
// Flagstones half a tile square laid as a chequerboard of pale warm grey and darker cool slate, worn in the middle, an odd one cracked. The floor
// is one picture of the ground ahead of the camera, so it does not need to repeat; its joints fall on the tile edges.
const PALE = [[152, 146, 134], [166, 158, 144], [144, 138, 128]], SLATE = [[74, 78, 92], [84, 88, 102], [66, 70, 84]];
function floorAt(x, s, lod) {
  const sv = s + 0.1, row = Math.floor(sv / 0.5), q = x + 40, col = Math.floor(q / 0.5), fx = q - col * 0.5, fz = sv - row * 0.5;
  const mw = Math.max(0.016, lod * 0.9), hh = hash(col, row, 71);
  if (fx < mw || fz < mw) return scale(MORTAR, 0.7 + 0.3 * hash(Math.floor(x * 30), Math.floor(s * 30), 4));
  let shade = fz < mw + 0.022 ? 0.8 : fz > 0.5 - 0.02 ? 1.16 : fx < mw + 0.022 ? 1.1 : 1; // bevels: the near edge dark, the far lip lit
  const worn = smooth(clamp(1 - Math.hypot(fx - 0.25, fz - 0.25) / 0.3));
  shade *= 0.96 + 0.06 * worn;
  const pal = ((col + row) & 1) ? SLATE : PALE;
  const c = pal[(hh * 3) | 0];
  if (hh > 0.9 && Math.abs((fx - 0.25) * 0.8 - (fz - 0.25) + 0.04 * Math.sin(fx * 40)) < 0.006) return scale(MORTAR, 0.7);
  const grit = clamp(1.6 - lod / 0.02);
  if (grit > 0) shade *= 1 + grit * 0.08 * (hash(Math.floor(x * 50), Math.floor(s * 50), 13) - 0.5);
  return scale(c, steps(shade * (0.8 + 0.28 * clamp(1 - s * 0.05)), 9));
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
write(books.environments.castle.assets, 'floor', floorPng);

// The ceiling: a heavy tie beam across every tile, with planking running between, lit from the front.
const TIMBER = [[44, 28, 18], [74, 48, 30], [102, 68, 42], [130, 90, 56]];
function ceilingAt(u, s, lod) {
  const tu = u + 0.5 + 40, sv = s + 0.1, rf = mod(sv, 1), band = Math.min(rf, 1 - rf);
  if (band < 0.1) { // a tie beam: its near face lit, its far face in shadow, and a dark line where it meets the planks
    if (band < 0.014) return scale(TIMBER[0], 0.8);
    const grain = hash(Math.floor(tu * 30), Math.floor(sv * 4), 3) * 0.14;
    return scale(TIMBER[rf < 0.5 ? 2 : 1], steps(0.95 + grain - (band > 0.085 ? 0.1 : 0), 8));
  }
  const plank = Math.floor((tu + 0.5) * 4), pf = mod((tu + 0.5) * 4, 1);
  if (pf < 0.05 || pf > 0.97) return scale(TIMBER[0], 0.9);
  return scale(TIMBER[1 + (hash(plank, Math.floor(sv / 2), 6) * 2 | 0)], steps(0.78 + 0.12 * hash(Math.floor(tu * 8), Math.floor(sv * 2), 5) - 0.1 * clamp(1 - band / 0.3), 8));
}
const fog = books.environments.castle.atmosphere;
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
write(books.environments.castle.assets, 'backdrop', ceilingPng);

console.log('walls:', Object.keys(WALLS).map(bakeWalls).reduce((a, b) => a + b, 0), 'slot images');

// ---- props ---------------------------------------------------------------------------------------------------------
// A prop is a function of its position in tiles: x across from the centre, y up from the ground (see tools/lib/art-kit.mjs).
const MASTER = 240; // pixels per tile
// A cylinder: x0..x1 by y0..y1, shaded across like a rounded surface lit from the left.
const column = (x0, x1, y0, y1, pal, bias = 0, grain = 1) => (x, y) => {
  if (x < x0 || x >= x1 || y < y0 || y >= y1) return;
  const nx = ((x - x0) / (x1 - x0)) * 2 - 1;
  return opaque(ramp(pal, bias + 0.15 + 0.85 * lambert(nx * 0.95, 0.1, Math.sqrt(Math.max(0, 1 - nx * nx))) + grain * grainAt(x, y)));
};
const disc = (cx, cy, rx, ry, pal, t, lean = 0.5) => (x, y) => {
  const dx = (x - cx) / rx, dy = (y - cy) / ry;
  if (dx * dx + dy * dy > 1) return;
  return opaque(ramp(pal, t - lean * dx * 0.5 - lean * dy * 0.3));
};
const props = {
  'castle-torch-stand': () => {
    const leg = sx => polyFace([[sx * 0.025, 0.2], [sx * 0.045, 0.2], [sx * 0.135, 0], [sx * 0.105, 0]], IRON, 0.7 - sx * 0.2, 0);
    return over(
      (x, y) => Math.hypot(x / 0.1, (y - 0.82) / 0.12) < 1 ? [255, 170, 70, 66] : undefined,
      leg(-1), leg(1), leg(0.001),
      column(-0.045, 0.045, 0.14, 0.2, IRON, 0.1),
      bar(0, 0.2, 0, 0.7, 0.016, IRON),
      column(-0.03, 0.03, 0.34, 0.37, IRON, 0.2), column(-0.03, 0.03, 0.55, 0.58, IRON, 0.2),
      // the cresset: a bowl, flared, with a rim, and coals in it
      polyFace([[-0.095, 0.8], [0.095, 0.8], [0.05, 0.7], [-0.05, 0.7]], IRON, 0.65, 0.4),
      face(-0.1, 0.1, 0.79, 0.815, IRON, 0.85, 0, 0.1, 0),
      (x, y) => (Math.abs(x) < 0.085 && y > 0.8 && y < 0.82) ? [120, 40, 14, 255] : undefined,
      flame(0, 0.81, 0.28));
  },
  'castle-standard': () => {
    const o = { half: 0.17, top: 0.9, foot: 0.4, tail: 0.1, crestY: 0.62, crestS: 0.82, scheme: HERALDRY };
    return over(
      face(-0.11, 0.11, 0, 0.05, WOOD, 0.45, 0.3), face(-0.07, 0.07, 0.05, 0.09, WOOD, 0.6, 0.3),
      column(-0.014, 0.014, 0.08, 0.97, WOOD, 0.1),
      // a gold spearhead on the pole
      polyFace([[-0.028, 0.95], [0.028, 0.95], [0, 1.0]], GOLD, 0.8, 0.5),
      face(-0.2, 0.2, 0.9, 0.925, WOOD, 0.5, 0.3, 0.3, 0),
      (x, y) => Math.hypot(Math.abs(x) - 0.205, (y - 0.912) * 1.1) < 0.026 ? opaque(ramp(GOLD, 0.75 - x * 2)) : undefined,
      (x, y) => { const c = cloth(x, y, o); return c && [...c, 255]; });
  },
  'castle-table': () => { // drawn 0.9 wide and 0.5 high, then scaled to fit the 0.76 a prop may be to stand against a side
    const leg = x0 => over(face(x0, x0 + 0.05, 0, 0.3, WOOD, 0.4, 0.3), face(x0 - 0.01, x0 + 0.06, 0, 0.03, WOOD, 0.55, 0.2));
    const goblet = x => over(
      polyFace([[x - 0.022, 0.43], [x + 0.022, 0.43], [x + 0.014, 0.4], [x - 0.014, 0.4]], GOLD, 0.8, 0.5),
      column(x - 0.004, x + 0.004, 0.38, 0.4, GOLD, 0.1), face(x - 0.016, x + 0.016, 0.375, 0.385, GOLD, 0.7, 0.3, 0.2, 0));
    const plate = (x, w) => disc(x, 0.385, w, 0.018, STEEL, 0.8);
    const table = over(
      leg(-0.38), leg(0.33), face(-0.4, 0.4, 0.08, 0.1, WOOD, 0.3, 0.2, 0.3, 0),
      // the top slab, seen a little from above, then the white cloth hanging down the front
      polyFace([[-0.45, 0.34], [0.45, 0.34], [0.42, 0.385], [-0.42, 0.385]], WOOD, 0.75, 0.3),
      face(-0.45, 0.45, 0.3, 0.34, WOOD, 0.5, 0.35, 0.5, 0),
      face(-0.3, 0.3, 0.17, 0.345, CREAM, 0.85, 0.3, 0.2, 0.3),
      ...[-0.24, -0.12, 0, 0.12, 0.24].map(px => (x, y) => (Math.abs(x - px) < 0.006 && y > 0.17 && y < 0.34) ? opaque(CREAM[1]) : undefined),
      face(-0.3, 0.3, 0.17, 0.185, GOLD, 0.55, 0.2, 0.3, 0),
      // the feast: a roast on a dish, bread, goblets, a jug and a candlestick
      plate(-0.14, 0.12), disc(-0.14, 0.41, 0.075, 0.035, [[90, 40, 16], [150, 78, 30], [196, 112, 46], [226, 150, 70]], 0.65),
      disc(-0.19, 0.44, 0.02, 0.012, [[120, 60, 20], [200, 130, 50]], 0.7),
      plate(0.1, 0.07), disc(0.1, 0.402, 0.05, 0.026, WOOD, 0.9), disc(0.09, 0.402, 0.045, 0.01, [[220, 170, 100], [240, 200, 140]], 0.5),
      goblet(0.2), goblet(0.27), goblet(-0.32),
      over(column(0.33, 0.395, 0.385, 0.46, [[64, 52, 46], [150, 120, 96], [208, 172, 140]], 0.2), disc(0.362, 0.46, 0.03, 0.012, [[64, 52, 46], [150, 120, 96]], 0.7)),
      bar(-0.02, 0.385, -0.02, 0.5, 0.009, GOLD), flame(-0.02, 0.5, 0.08));
    return (x, y) => table(x / (0.74 / 0.9), y / (0.74 / 0.9));
  },
  'castle-throne': () => {
    const back = [[-0.2, 0.34], [0.2, 0.34], [0.2, 0.84], [0.1, 0.93], [0, 0.9], [-0.1, 0.93], [-0.2, 0.84]];
    return over(
      face(-0.22, 0.22, 0, 0.04, WOOD, 0.35, 0.3),
      face(-0.2, 0.2, 0.04, 0.3, WOOD, 0.5, 0.3),
      // carved panels on the front and a gold band along its top
      face(-0.16, -0.02, 0.08, 0.26, WOOD, 0.3, 0.3, 0.3, 0.3), face(0.02, 0.16, 0.08, 0.26, WOOD, 0.3, 0.3, 0.3, 0.3),
      face(-0.2, 0.2, 0.275, 0.3, GOLD, 0.6, 0.3, 0.3, 0),
      polyFace(back, WOOD, 0.45, 0.4, 0.6),
      // a gold edge round the back, and the red cushion set into it
      (x, y) => (inside(back, x, y) && !inside([[-0.17, 0.37], [0.17, 0.37], [0.17, 0.83], [0.09, 0.9], [0, 0.87], [-0.09, 0.9], [-0.17, 0.83]], x, y) && y > 0.34) ? opaque(ramp(GOLD, 0.45 - x * 1.6)) : undefined,
      (x, y) => inside([[-0.14, 0.4], [0.14, 0.4], [0.14, 0.78], [0.07, 0.84], [0, 0.82], [-0.07, 0.84], [-0.14, 0.78]], x, y) ? opaque(ramp(RED, 0.5 - x * 1.2 + 0.2 * Math.sin(y * 40) * 0.3)) : undefined,
      (x, y) => (Math.hypot(Math.abs(x) - 0.07, Math.abs(y - 0.62) - 0.06) < 0.012) ? opaque(GOLD[3]) : undefined,
      // armrests, and the seat cushion
      face(-0.245, -0.19, 0.3, 0.48, WOOD, 0.55, 0.3), face(0.19, 0.245, 0.3, 0.48, WOOD, 0.45, 0.3),
      face(-0.255, -0.18, 0.47, 0.5, GOLD, 0.7, 0.3, 0.2, 0), face(0.18, 0.255, 0.47, 0.5, GOLD, 0.6, 0.3, 0.2, 0),
      face(-0.19, 0.19, 0.3, 0.38, RED, 0.6, 0.35, 0.4, 0.3),
      (x, y) => (Math.hypot(x / 0.021, (y - 0.945) / 0.021) < 1 || Math.hypot((Math.abs(x) - 0.2) / 0.02, (y - 0.86) / 0.02) < 1) ? opaque(ramp(GOLD, 0.8 - x * 3)) : undefined);
  },
  'castle-armour': () => {
    const arm = sx => over(
      column(sx * 0.15 - 0.03, sx * 0.15 + 0.03, 0.46, 0.68, STEEL, -0.1, 0.3),
      disc(sx * 0.15, 0.45, 0.032, 0.03, STEEL, 0.6));
    return over(
      face(-0.14, 0.14, 0, 0.04, WOOD, 0.45, 0.3),
      column(-0.012, 0.012, 0.04, 0.2, IRON, 0.1),
      (x, y) => (Math.abs(x) < 0.02 && y > 0.05 && y < 0.37) ? opaque(IRON[0]) : undefined,
      column(-0.1, -0.02, 0.05, 0.37, STEEL, -0.1, 0.3), column(0.02, 0.1, 0.05, 0.37, STEEL, -0.15, 0.3),
      face(-0.1, -0.02, 0.17, 0.2, STEEL, 0.7, 0.3, 0.3, 0.2), face(0.02, 0.1, 0.17, 0.2, STEEL, 0.65, 0.3, 0.3, 0.2), // knee plates
      // the tassets: overlapping plates under the breastplate
      polyFace([[-0.115, 0.5], [0.115, 0.5], [0.105, 0.42], [-0.105, 0.42]], STEEL, 0.4, 0.5, 0.3),
      polyFace([[-0.105, 0.42], [0.105, 0.42], [0.095, 0.36], [-0.095, 0.36]], STEEL, 0.32, 0.5, 0.3),
      arm(-1), arm(1),
      // the breastplate with a ridge, and the gorget above it
      polyFace([[-0.115, 0.5], [0.115, 0.5], [0.105, 0.7], [0.07, 0.74], [-0.07, 0.74], [-0.105, 0.7]], STEEL, 0.5, 0.7, 0.3),
      (x, y) => (Math.abs(x + 0.01) < 0.005 && y > 0.52 && y < 0.72) ? opaque(STEEL[4]) : undefined,
      (x, y) => (Math.abs(x) < 0.103 && Math.abs(y - 0.56) < 0.004) ? opaque(STEEL[1]) : undefined,
      disc(-0.135, 0.71, 0.05, 0.034, STEEL, 0.62), disc(0.135, 0.71, 0.05, 0.034, STEEL, 0.7),
      column(-0.045, 0.045, 0.72, 0.76, STEEL, 0.1),
      // the helm: a rounded dome, a visor with slits, a crest of red feathers
      disc(0, 0.8, 0.062, 0.072, STEEL, 0.55, 0.8),
      face(-0.052, 0.052, 0.775, 0.79, IRON, 0.1, 0, 0, 0), face(-0.056, 0.056, 0.805, 0.812, STEEL, 0.9, 0, 0, 0),
      (x, y) => (Math.abs(x + 0.015) < 0.004 && y > 0.745 && y < 0.775) ? opaque(IRON[0]) : undefined,
      polyFace([[-0.012, 0.865], [0.012, 0.865], [0.035, 0.9], [0.03, 0.88], [-0.045, 0.83], [-0.02, 0.86]], RED, 0.65, 0.6),
      // a halberd standing at its side: a long pole with an axe blade and a spike
      bar(0.2, 0.0, 0.2, 0.88, 0.009, WOOD),
      polyFace([[0.2, 0.86], [0.285, 0.84], [0.28, 0.76], [0.2, 0.77]], STEEL, 0.7, 0.8),
      polyFace([[0.192, 0.86], [0.2, 0.9], [0.208, 0.86]], STEEL, 0.9, 0.5));
  },
  'castle-weapon-rack': () => {
    const spear = (x, h) => over(bar(x, 0.02, x, h, 0.008, WOOD), polyFace([[x - 0.017, h - 0.01], [x + 0.017, h - 0.01], [x, h + 0.06]], STEEL, 0.8, 0.6));
    const sword = (x, tilt) => over(
      polyFace([[x - 0.015, 0.22], [x + 0.015, 0.22], [x + 0.012 + tilt, 0.46], [x + tilt, 0.5], [x - 0.012 + tilt, 0.46]], STEEL, 0.75, 0.9),
      face(x - 0.045 + tilt * 0.3, x + 0.045 + tilt * 0.3, 0.2, 0.225, GOLD, 0.65, 0.3, 0.3, 0),
      bar(x + tilt * 0.1, 0.1, x + tilt * 0.1, 0.2, 0.011, [[40, 20, 14], [90, 50, 30], [130, 80, 50]]),
      disc(x + tilt * 0.1, 0.09, 0.017, 0.017, GOLD, 0.75));
    return over(
      // the frame
      face(-0.33, -0.29, 0, 0.42, WOOD, 0.4, 0.3), face(0.29, 0.33, 0, 0.42, WOOD, 0.35, 0.3),
      face(-0.34, -0.28, 0.4, 0.43, WOOD, 0.6, 0.3), face(0.28, 0.34, 0.4, 0.43, WOOD, 0.55, 0.3),
      spear(-0.2, 0.5), spear(-0.12, 0.46), spear(0.2, 0.49),
      sword(-0.03, 0.0), sword(0.05, 0.01),
      // an axe with a double blade, leaning in the rack
      bar(0.13, 0.03, 0.13, 0.44, 0.009, WOOD),
      polyFace([[0.13, 0.43], [0.19, 0.46], [0.19, 0.36], [0.13, 0.38]], STEEL, 0.7, 0.8),
      polyFace([[0.13, 0.43], [0.07, 0.46], [0.07, 0.36], [0.13, 0.38]], STEEL, 0.6, 0.8),
      // the rails the weapons rest on
      face(-0.3, 0.3, 0.14, 0.17, WOOD, 0.5, 0.3, 0.4, 0.3), face(-0.3, 0.3, 0.3, 0.325, WOOD, 0.55, 0.3, 0.4, 0.3),
      // a round shield leaning against the foot of the rack, with a boss
      disc(-0.2, 0.11, 0.095, 0.095, RED, 0.6, 0.6), disc(-0.2, 0.11, 0.07, 0.07, RED, 0.8, 0.6),
      (x, y) => { const d = Math.hypot(x + 0.2, y - 0.11); return d > 0.088 && d < 0.1 ? opaque(ramp(GOLD, 0.6 - (x + 0.2) * 3)) : undefined; },
      disc(-0.2, 0.11, 0.03, 0.03, GOLD, 0.85, 0.7));
  },
  'castle-pillar': () => {
    const flute = (x, y) => (y > 0.14 && y < 1.26 && Math.floor((x + 0.5) * 36) % 3 === 0 && Math.abs(x) < 0.13) ? opaque(ramp(PLAIN, 0.2 + 0.3 * lambert(x * 6, 0, 1))) : undefined;
    return over(
      face(-0.2, 0.2, 0, 0.06, PLAIN, 0.6, 0.35), face(-0.17, 0.17, 0.06, 0.1, PLAIN, 0.7, 0.35),
      column(-0.145, 0.145, 0.1, 1.26, PLAIN, 0.05, 0.4), flute,
      column(-0.16, 0.16, 0.1, 0.15, PLAIN, 0.1, 0.2), column(-0.16, 0.16, 1.2, 1.26, PLAIN, 0.1, 0.2),
      polyFace([[-0.16, 1.26], [0.16, 1.26], [0.21, 1.34], [-0.21, 1.34]], PLAIN, 0.7, 0.5),
      face(-0.22, 0.22, 1.34, 1.4, PLAIN, 0.8, 0.35, 0.4));
  },
  'castle-lectern': () => over(
    face(-0.13, 0.13, 0, 0.04, WOOD, 0.4, 0.3), face(-0.095, 0.095, 0.04, 0.075, WOOD, 0.55, 0.3),
    column(-0.032, 0.032, 0.07, 0.42, WOOD, 0.05),
    column(-0.045, 0.045, 0.2, 0.235, WOOD, 0.3), column(-0.04, 0.04, 0.37, 0.4, WOOD, 0.3),
    // the sloped desk, with an open ledger on it: two pages, lines of writing, a red ribbon
    polyFace([[-0.17, 0.46], [0.17, 0.46], [0.14, 0.4], [-0.14, 0.4]], WOOD, 0.7, 0.4),
    face(-0.15, 0.15, 0.39, 0.42, WOOD, 0.4, 0.3, 0.4, 0),
    polyFace([[-0.15, 0.45], [-0.005, 0.46], [-0.005, 0.57], [-0.14, 0.555]], CREAM, 0.9, 0.2, 0.3),
    polyFace([[0.005, 0.46], [0.15, 0.45], [0.14, 0.555], [0.005, 0.57]], CREAM, 0.8, 0.2, 0.3),
    ...[0.485, 0.505, 0.525, 0.545].flatMap(y => [(x, yy) => (Math.abs(yy - y - (x < 0 ? -0.1 * (x + 0.07) : 0.1 * (x - 0.07)) * 0.1) < 0.0035 && Math.abs(Math.abs(x) - 0.075) < 0.055 && hash(Math.floor(x * 80), Math.floor(y * 300), 2) > 0.25) ? [44, 34, 30, 255] : undefined]),
    (x, y) => (Math.abs(x - 0.09) < 0.006 && y > 0.4 && y < 0.5) ? opaque(RED[3]) : undefined,
    face(-0.004, 0.004, 0.455, 0.568, WOOD, 0.1, 0, 0, 0)),
};

const baker = propBaker({ view, books, artDepth: ART_DEPTH, k, master: MASTER });
// A prop is cut off by the edge of its box, so nothing opaque may touch it: a check on the master grid before it is reduced.
const notCropped = id => (master, mw, mh) => {
  for (let x = 0; x < mw; x++) if (master[x * 4 + 3] > 0.5) throw new Error(`${id} touches the top edge of its box: raise h`);
  for (let y = 0; y < mh; y++) for (const x of [0, mw - 1]) if (master[(y * mw + x) * 4 + 3] > 0.5) throw new Error(`${id} touches a side edge of its box: widen w`);
};
const prepare = id => (master, mw, mh) => { notCropped(id)(master, mw, mh); outlined(3, 0.4)(master, mw, mh); };
for (const id of Object.keys(props)) console.log(id, baker(id, props[id](), prepare(id)), 'slot images');
