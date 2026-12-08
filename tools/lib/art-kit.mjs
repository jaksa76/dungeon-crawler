// Shared by the procedural environment bakers (cave-art.mjs, catacomb-art.mjs, castle-art.mjs, sewer-art.mjs): the small maths and noise
// helpers, the point-in-polygon test, the PNG writer, the prop painter's shapes and its master grid reduced to every prop slot. Everything
// here is unchanged by the scripts that import it (the cave uses the maths and the baker; the catacomb, castle and sewer also the noise and
// prop shapes; the castle and sewer the box-edge check `prepare`), so moving it changed no output byte. Noise that differs between scripts, like the cave's wrapped lattice, stays in them.
import fs from 'node:fs';
import { PNG } from 'pngjs';

export const mod = (a, n) => ((a % n) + n) % n;
export const smooth = t => t * t * (3 - 2 * t);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export function hash(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Plain value noise (not wrapped) and its fractal sum; the cave's own noise wraps its lattice, so it keeps its own.
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi);
  const h = (i, j) => hash(xi + i, yi + j, s);
  return mix(mix(h(0, 0), h(1, 0), fx), mix(h(0, 1), h(1, 1), fx), fy);
}
export function fbm(x, y, s, octaves = 3) {
  let sum = 0, amp = 0.5, total = 0;
  for (let o = 0; o < octaves; o++) { sum += amp * vnoise(x, y, s + o * 7); total += amp; x *= 2; y *= 2; amp /= 2; }
  return sum / total;
}
export const lerpC = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export const scale = (c, m) => c.map(v => clamp(v * m, 0, 255)); // a colour times a brightness
export const steps = (value, n) => Math.round(value * n) / n; // a few tones, like the posterised art of the dungeon and the forest
// Lambert light from the upper left, for a surface normal (nx, ny, nz).
export const LIGHT = (() => { const l = [-0.45, 0.6, 0.66], m = Math.hypot(...l); return l.map(v => v / m); })();
export function lambert(nx, ny, nz) {
  const m = Math.hypot(nx, ny, nz) || 1;
  return Math.max(0, (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / m);
}
export function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
export function write(folder, name, png) {
  const dir = new URL(folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(new URL(name + '.png', dir), PNG.sync.write(png));
}
export const over = (...layers) => (x, y) => { // the last layer that has a pixel wins: later layers are in front
  let found;
  for (const layer of layers) { const c = layer(x, y); if (c) found = c; }
  return found;
};

// ---- the prop painter's shapes ----
export const ramp = (r, t) => r[Math.max(0, Math.min(r.length - 1, Math.round(clamp(t) * (r.length - 1))))];
export const opaque = c => c && [...c.map(Math.round), 255];
export const grainAt = (x, y, a = 0.03) => (hash(Math.floor(x * 70), Math.floor(y * 70), 3) - 0.5) * a;
// A box face: x0..x1 by y0..y1, a tone from the ramp that brightens to the left (the light), with an edge line on the shadow side.
export const face = (x0, x1, y0, y1, pal, t, lean = 0.2, edge = 0.5, grain = 1) => (x, y) => {
  if (x < x0 || x >= x1 || y < y0 || y >= y1) return;
  const px = (x1 - x0) * 0.05;
  let l = t - lean * ((x - x0) / (x1 - x0) - 0.5) + grain * grainAt(x, y);
  if (x > x1 - px * 0.5 || y < y0 + 0.005) l -= edge * 0.5;
  if (x < x0 + px * 0.4 || y > y1 - 0.004) l += 0.18;
  return opaque(ramp(pal, l));
};
export const polyFace = (pts, pal, t, lean = 0, grain = 1) => {
  const xs = pts.map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
  return (x, y) => inside(pts, x, y) ? opaque(ramp(pal, t - lean * ((x - x0) / (x1 - x0) - 0.5) + grain * grainAt(x, y))) : undefined;
};
// A cylinder: x0..x1 by y0..y1, shaded across like a rounded surface lit from the left. `bias` raises or lowers the whole tone.
export const column = (x0, x1, y0, y1, pal, bias = 0, grain = 1) => (x, y) => {
  if (x < x0 || x >= x1 || y < y0 || y >= y1) return;
  const nx = ((x - x0) / (x1 - x0)) * 2 - 1;
  return opaque(ramp(pal, bias + 0.15 + 0.85 * lambert(nx * 0.95, 0.1, Math.sqrt(Math.max(0, 1 - nx * nx))) + grain * grainAt(x, y)));
};
// A flat ellipse at (cx, cy), radii rx and ry, from the ramp at `t`, lit from the upper left.
export const disc = (cx, cy, rx, ry, pal, t, lean = 0.5) => (x, y) => {
  const dx = (x - cx) / rx, dy = (y - cy) / ry;
  if (dx * dx + dy * dy > 1) return;
  return opaque(ramp(pal, t - lean * dx * 0.5 - lean * dy * 0.3));
};
export const dark = (test, c) => (x, y) => test(x, y) ? [...c, 255] : undefined;
export const flame = (cx, cy, h) => over(
  (x, y) => { const t = (y - cy) / h; if (t < 0 || t > 1) return; const hw = 0.3 * h * Math.sin(Math.PI * Math.pow(1 - t, 0.7)) * (1 - 0.2 * t); return Math.abs(x - cx - 0.1 * h * t * t) < hw ? [255, 120, 30, 255] : undefined; },
  (x, y) => { const t = (y - cy - 0.1 * h) / (h * 0.7); if (t < 0 || t > 1) return; const hw = 0.2 * h * Math.sin(Math.PI * Math.pow(1 - t, 0.7)); return Math.abs(x - cx - 0.06 * h * t * t) < hw ? [255, 205, 80, 255] : undefined; },
  (x, y) => { const t = (y - cy - 0.15 * h) / (h * 0.4); if (t < 0 || t > 1) return; const hw = 0.1 * h * Math.sin(Math.PI * Math.pow(1 - t, 0.7)); return Math.abs(x - cx) < hw ? [255, 246, 210, 255] : undefined; });
// A round rod from (x0, y0) to (x1, y1), radius r, lit from the left.
export const bar = (x0, y0, x1, y1, r, pal) => (x, y) => {
  const dx = x1 - x0, dy = y1 - y0, t = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy));
  const d = Math.hypot(x - x0 - dx * t, y - y0 - dy * t);
  return d < r ? opaque(ramp(pal, 0.75 - 0.9 * ((x - x0 - dx * t) / r) * 0.5 + grainAt(x, y))) : undefined;
};

// A dark outline round the solid shapes (not the glow, nor flames), so a prop stands out of the stone behind it at every size.
// `reach` is its width in master pixels, `tone` how much it darkens the edge.
export const outlined = (reach, tone) => (master, mw, mh) => {
  const solid = (x, y) => x >= 0 && y >= 0 && x < mw && y < mh && master[(y * mw + x) * 4 + 3] > 0.85;
  const edge = new Uint8Array(mw * mh);
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
    if (!solid(x, y) || master[(y * mw + x) * 4] / master[(y * mw + x) * 4 + 3] > 253) continue;
    if (!solid(x - reach, y) || !solid(x + reach, y) || !solid(x, y - reach) || !solid(x, y + reach)) edge[y * mw + x] = 1;
  }
  for (let i = 0; i < edge.length; i++) if (edge[i]) for (let c = 0; c < 3; c++) master[i * 4 + c] *= tone;
};

// A prop is a function of its position in tiles: x across from the centre, y up from the ground. It returns [r, g, b, a] or
// nothing. It is drawn on a master grid of `master` pixels a tile, then reduced to each slot's size with a box filter.
// `bakeProp(id, paint, prepare?)` writes every slot image of the prop `id`; `prepare(grid, mw, mh)` may change the premultiplied
// master (the catacomb and the castle draw an outline) before it is reduced.
export function propBaker({ view, books, artDepth, k, master: MASTER = 240 }) {
  return function bakeProp(id, paint, prepare) {
    const { w, h, assets } = books.props[id];
    const mw = Math.ceil(w * MASTER), mh = Math.ceil(h * MASTER);
    const grid = new Float32Array(mw * mh * 4); // premultiplied
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
      const c = paint(((x + 0.5) / mw - 0.5) * w, (1 - (y + 0.5) / mh) * h);
      if (!c) continue;
      const a = (c[3] ?? 255) / 255, i = (y * mw + x) * 4;
      grid[i] = c[0] * a; grid[i + 1] = c[1] * a; grid[i + 2] = c[2] * a; grid[i + 3] = a;
    }
    if (prepare) prepare(grid, mw, mh);
    let count = 0;
    for (const slot of view.propSlots(w, h).list) {
      if (slot.borrows || slot.d > artDepth) continue;
      const width = Math.max(1, Math.round(slot.full.w * k)), height = Math.max(1, Math.round(slot.full.h * k));
      const png = new PNG({ width, height });
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const x0 = Math.floor(x * mw / width), x1 = Math.max(x0 + 1, Math.floor((x + 1) * mw / width));
        const y0 = Math.floor(y * mh / height), y1 = Math.max(y0 + 1, Math.floor((y + 1) * mh / height));
        let r = 0, g = 0, b = 0, a = 0, n = 0;
        for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
          const q = (j * mw + i) * 4; r += grid[q]; g += grid[q + 1]; b += grid[q + 2]; a += grid[q + 3]; n++;
        }
        if (a / n < 0.12) continue; // hard edges, like the rest of the pixel art
        png.data.set([r / a, g / a, b / a, 255 * Math.min(1, a / n * 1.25)].map(Math.round), (y * width + x) * 4);
      }
      write(assets, slot.id, png); count++;
    }
    return count;
  };
}

// A prop is cut off by the edge of its box, so nothing opaque may touch it: a check on the master grid before it is reduced, then the outline.
export const notCropped = id => (master, mw, mh) => {
  for (let x = 0; x < mw; x++) if (master[x * 4 + 3] > 0.5) throw new Error(`${id} touches the top edge of its box: raise h`);
  for (let y = 0; y < mh; y++) for (const x of [0, mw - 1]) if (master[(y * mw + x) * 4 + 3] > 0.5) throw new Error(`${id} touches a side edge of its box: widen w`);
};
export const prepare = id => (master, mw, mh) => { notCropped(id)(master, mw, mh); outlined(3, 0.4)(master, mw, mh); };
