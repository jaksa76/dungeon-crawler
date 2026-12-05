// Bake the engine's townsfolk sheet into scene slots and dialogue portraits.
// Run with: node tools/townsfolk-art.mjs
import fs from 'node:fs';
import { PNG } from 'pngjs';
import { npcs } from '../engine/content/npcs.js';
import { ART_DEPTH } from '../engine/render/far-slots.js';
import { createView } from '../engine/render/view.js';

const sheet = PNG.sync.read(fs.readFileSync(new URL('../art/engine/painted/townsfolk.png', import.meta.url)));
const output = new URL('../engine/assets/npcs/', import.meta.url);
const view = createView({ maxDepth: ART_DEPTH });
const characters = [
  { id: 'blacksmith', headX: 210, headY: 86 },
  { id: 'herbalist', headX: 581, headY: 107 },
  { id: 'peddler', headX: 951, headY: 86 },
  { id: 'healer', headX: 1346, headY: 102 },
];

for (let i = 0; i < sheet.data.length; i += 4) {
  const r = sheet.data[i], g = sheet.data[i + 1], b = sheet.data[i + 2];
  const brightKey = r - g > 90 && b - g > 80;
  const darkFringe = g < 25 && r - g > 20 && b - g > 20;
  if ((brightKey || darkFringe) && b > r * 0.7) sheet.data.fill(0, i, i + 4);
}

function boundsOfColumn(column) {
  const start = column * sheet.width / characters.length;
  const end = (column + 1) * sheet.width / characters.length;
  let left = end, right = start, top = sheet.height, bottom = -1;
  for (let y = 0; y < sheet.height; y++) for (let x = start; x < end; x++) {
    if (!sheet.data[(y * sheet.width + x) * 4 + 3]) continue;
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  if (bottom < 0) throw new Error(`No sprite in column ${column + 1}`);
  return { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

function writeCrop(url, crop, width, height, background = [0, 0, 0, 0]) {
  const image = new PNG({ width, height });
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const sx = crop.x + Math.floor((x + 0.5) * crop.w / width);
    const sy = crop.y + Math.floor((y + 0.5) * crop.h / height);
    const start = (sy * sheet.width + sx) * 4;
    const colour = sheet.data[start + 3] ? sheet.data.subarray(start, start + 4) : background;
    image.data.set(colour, (y * width + x) * 4);
  }
  fs.writeFileSync(url, PNG.sync.write(image));
}

for (const [column, { id, headX, headY }] of characters.entries()) {
  const folder = new URL(`${id}/`, output);
  fs.mkdirSync(folder, { recursive: true });
  const body = boundsOfColumn(column);
  const { w, h, sideW } = npcs[id];
  for (const { id: slot, full, borrows } of view.propSlots(w, h, sideW).list) {
    if (borrows) continue;
    writeCrop(new URL(`${slot}.png`, folder), body, Math.round(full.w), Math.round(full.h));
  }
  const portrait = { x: headX - 112, y: headY, w: 224, h: 224 };
  writeCrop(new URL(npcs[id].portrait, folder), portrait, 64, 64, [26, 18, 24, 255]);
}
