// Bake a townsfolk sheet into scene slots and dialogue portraits.
// Run with: node tools/townsfolk-art.mjs [engine|ravensmoor|barbarian]
import fs from 'node:fs';
import { PNG } from 'pngjs';
import { ART_DEPTH } from '../engine/render/far-slots.js';
import { createView } from '../engine/render/view.js';
import { books } from './content.mjs';

const sheets = {
  engine: {
    source: 'engine/painted/townsfolk.png',
    characters: [
      { id: 'blacksmith', headX: 210, headY: 86 },
      { id: 'herbalist', headX: 581, headY: 107 },
      { id: 'peddler', headX: 951, headY: 86 },
      { id: 'healer', headX: 1346, headY: 102 },
    ],
  },
  ravensmoor: {
    source: 'ravensmoor/painted/townsfolk.png',
    characters: [
      { id: 'eleanor', headX: 221, headY: 43 },
      { id: 'sera-vale', headX: 587, headY: 30 },
      { id: 'anja-rook', headX: 947, headY: 44 },
      { id: 'veska-bracken', headX: 1320, headY: 26 },
    ],
  },
  barbarian: {
    source: 'ravensmoor/painted/barbarian.png',
    characters: [{ id: 'barbarian', headX: 505, headY: 4, headSize: 360 }],
  },
};

const [name = 'engine'] = process.argv.slice(2);
if (!Object.hasOwn(sheets, name)) throw new Error(`Usage: node tools/townsfolk-art.mjs [${Object.keys(sheets).join('|')}]`);
const { source, characters } = sheets[name];
const sheet = PNG.sync.read(fs.readFileSync(new URL(`../art/${source}`, import.meta.url)));
const view = createView({ maxDepth: ART_DEPTH });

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

for (const [column, { id, headX, headY, headSize = 224 }] of characters.entries()) {
  const { assets, portrait, w, h, sideW } = books.npcs[id];
  const folder = new URL(assets);
  fs.mkdirSync(folder, { recursive: true });
  const body = boundsOfColumn(column);
  for (const { id: slot, full, borrows } of view.propSlots(w, h, sideW).list) {
    if (borrows) continue;
    writeCrop(new URL(`${slot}.png`, folder), body, Math.round(full.w), Math.round(full.h));
  }
  const face = { x: headX - headSize / 2, y: headY, w: headSize, h: headSize };
  writeCrop(new URL(portrait), face, 64, 64, [26, 18, 24, 255]);
}
