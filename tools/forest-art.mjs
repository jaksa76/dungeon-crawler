#!/usr/bin/env node
// Bake the forest's ground texture and sprite sheets: node tools/forest-art.mjs
import fs from 'node:fs';
import { PNG } from 'pngjs';
import { createView } from '../engine/render/view.js';
import { books } from './content.mjs';

const view = createView();
const { W, H, eye } = view.V;
const { f, horizon } = view;
const scale = 320 / W; // The scene canvas is 320 × 180.
const source = id => PNG.sync.read(fs.readFileSync(new URL(`../art/engine/painted/${id}.png`, import.meta.url)));

function sample(image, u, v, crop = image) {
  const x = Math.max(0, Math.min(crop.width - 1, Math.floor(u * crop.width))) + (crop.x ?? 0);
  const y = Math.max(0, Math.min(crop.height - 1, Math.floor(v * crop.height))) + (crop.y ?? 0);
  const start = (y * image.width + x) * 4;
  return image.data.subarray(start, start + 4);
}

function bake(folder, name, width, height, pixelAt) {
  const output = new PNG({ width, height });
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const color = pixelAt((x + 0.5) / width, (y + 0.5) / height);
    if (color) output.data.set(color, (y * width + x) * 4);
  }
  const dir = new URL(folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(new URL(name + '.png', dir), PNG.sync.write(output));
}

const ground = source('forest-soil');
const repeat = (n) => n - Math.floor(n);
bake(books.environments.forest.assets, 'floor', W * scale, H * scale, (u, v) => {
  const y = v * H - horizon;
  if (y <= 0) return;
  const s = f * eye / y;
  // Repeat a patch of dirt over the plane at the same scale as the wall geometry.
  return sample(ground, repeat((u - 0.5) * W * s / f / 2), repeat(s / 2));
});

// Reuse the experimental night sky. Leave the lower sky the same color as the distant woods.
const sky = PNG.sync.read(fs.readFileSync(new URL('../experiments/game-1/assets/backdrop/sky.png', import.meta.url)));
const fog = books.environments.forest.atmosphere.color.slice(1).match(/../g).map(hex => parseInt(hex, 16));
bake(books.environments.forest.assets, 'backdrop', W * scale, H * scale, (u, v) => {
  const skyRow = Math.min(1, v * H / horizon);
  const color = sample(sky, u, 0.12 + skyRow * 0.42);
  const fade = Math.max(0, Math.min(1, (0.66 - skyRow) / 0.42));
  const blend = 0.85 * fade * fade * (3 - 2 * fade);
  return [...fog.map((value, i) => Math.round(value + (color[i] - value) * blend)), 255];
});

function keyedBounds(image, column, first = 0, last = image.height) {
  const from = Math.floor(column * image.width / 2), to = Math.floor((column + 1) * image.width / 2);
  let left = to, right = from, top = last, bottom = first - 1;
  for (let y = first; y < last; y++) for (let x = from; x < to; x++) {
    const i = (y * image.width + x) * 4;
    const [r, g, b, a] = image.data.subarray(i, i + 4);
    const key = r - g > 30 && b - g > 28;
    const fringe = r - g > 12 && b - g > 10 && r > b * 0.9;
    if (!a || key || fringe) { image.data.fill(0, i, i + 4); continue; }
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  if (bottom < first) throw new Error(`Missing forest sprite in column ${column + 1}, starting at row ${first}`);
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

const scenery = source('forest-scenery');
// The trees extend below the midpoint of this sheet. Row 600 is in the magenta gutter.
const gutter = 600;
for (const [column, id] of ['forest-trees', 'forest-thicket'].entries()) {
  for (const [row, billboard] of books.buildings[id].billboards.entries()) {
    const crop = row === 0 ? keyedBounds(scenery, column, 0, gutter) : keyedBounds(scenery, column, gutter);
    const height = row === 0 ? 256 : 96;
    bake(books.buildings[id].assets, billboard.image.slice(0, -4), Math.round(height * crop.width / crop.height), height,
      (u, v) => sample(scenery, u, v, crop));
  }
}

const understory = source('forest-understory');
for (const [column, id] of ['woodland-fern', 'glowcap-cluster'].entries()) {
  const crop = keyedBounds(understory, column);
  const { w, h, assets } = books.props[id];
  for (const slot of view.propSlots(w, h).list) {
    if (slot.borrows) continue;
    const { w: width, h: height } = slot.full;
    bake(assets, slot.id, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)),
      (u, v) => sample(understory, u, v, crop));
  }
}
