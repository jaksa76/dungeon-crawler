// artSlots: the table of image files an entry's art folder needs. The loaders must ask for exactly these; the art check uses it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { artSlots, resolveLevel, campaignChecks, engineContent, mergeContent, defineContent } from '../../engine/index.js';
import { loadSlotImages } from '../../engine/render/compositor.js';
import { createView } from '../../engine/render/view.js';

const { loadCampaign, artProblems, nodeFiles } = await campaignChecks();
const books = mergeContent(engineContent);

// What loadSlotImages asks the browser for, with `Image` stood in for.
async function requested(view, want) {
  const urls = [];
  globalThis.Image = class { set src(url) { urls.push(url); setTimeout(() => this.onerror?.()); } };
  try { await loadSlotImages(view, want); } finally { delete globalThis.Image; }
  return urls.sort();
}
const env0 = books.environments.town;
const urlsOf = (assets, slots, optional = true) => slots.filter(s => optional || s.required).map(s => new URL(s.file, assets).href).sort();

test('the table lists what loadSlotImages requests for each kind of entry', async () => {
  for (const options of [undefined, { maxDepth: 6 }, { maxDepth: 2 }]) {
    const view = createView(options);
    const npc = { ...books.npcs.blacksmith, category: 'npc' }, prop = books.props.stall, wall = books.buildings['house-a'];
    const forest = { ...books.buildings['forest-thicket'], assets: books.buildings['forest-thicket'].assets };
    assert.deepEqual(await requested(view, { props: [npc] }), urlsOf(npc.assets, artSlots('npc', npc, options)));
    assert.deepEqual(await requested(view, { props: [prop] }), urlsOf(prop.assets, artSlots('prop', prop, options)));
    assert.deepEqual(await requested(view, { walls: [wall] }), urlsOf(wall.assets, artSlots('building', wall, options)));
    for (const monster of [books.monsters.rat, { ...books.monsters.troll, animations: {} }]) {
      const actor = { art: monster.art, assets: monster.assets, animated: !!monster.animations };
      assert.deepEqual(await requested(view, { actors: [actor] }), urlsOf(monster.assets, artSlots('monster', monster, options)));
    }
    // a door is a wall tile: levels.js gives it the building's art folder, and it loads like any wall
    const { tileTypes } = resolveLevel('t', { environment: 'dungeon', legend: { '.': 'floor', '#': 'dungeon-stone', T: 'forest-thicket' }, tiles: ['####', '#..#', '####', 'TTTT'], start: { x: 1, z: 1, dir: 0 },
      doors: [{ door: 'iron-door', x: 2, z: 1 }] }, books);
    const door = Object.values(tileTypes).find(t => t.door);
    assert.deepEqual(await requested(view, { walls: [door] }), urlsOf(door.assets, artSlots('door', books.buildings['dungeon-door'], options)));
    // billboard buildings load as scenery sprites by full URL: the table names the same files levels.js resolves
    const thicket = tileTypes.T;
    assert.deepEqual(await requested(view, { scenery: thicket.billboards.map(b => b.sprite) }), urlsOf(thicket.assets, artSlots('building', forest, options)));
    // a string backdrop is one URL for all directions (named in the data, so checked as a file: URL): the table lists the floor only
    const sky = { assets: env0.assets, backdrop: new URL('sky.png', env0.assets).href };
    assert.deepEqual(await requested(view, { environment: sky }), [new URL('floor.png', env0.assets).href, sky.backdrop].sort());
    assert.deepEqual(artSlots('environment', sky, options).map(s => s.file), ['floor.png']);
    const env = { assets: env0.assets, backdrop: true };
    assert.deepEqual(await requested(view, { environment: env }), urlsOf(env.assets, artSlots('environment', env, options)));
  }
});

test('slot sizes are the pixels the view paints each slot at, and a monster animation sheet is optional', () => {
  const [first] = artSlots('prop', books.props.well);
  assert.equal(first.file, 'prop-far-d0-l0.png');
  assert.ok(first.width > 0 && first.height > 0 && first.required);
  const view = createView(), slot = view.wallSlots.find(s => s.id === 'front-d1-l0');
  assert.deepEqual(artSlots('building', books.buildings['house-a']).find(s => s.file === 'front-d1-l0.png'), { file: 'front-d1-l0.png', width: slot.w, height: slot.h, required: true, native: { width: slot.w / 2, height: slot.h / 2 } });
  const still = artSlots('monster', books.monsters.rat), animated = artSlots('monster', { ...books.monsters.rat, animations: {} });
  assert.equal(still.length, 16); assert.ok(still.every(s => s.required));
  assert.deepEqual(animated.filter(s => !s.required).map(s => s.file), [0, 1, 2, 3].map(d => `animation-d${d}.png`));
  assert.throws(() => artSlots('item', {}), /unknown kind "item"/);
});

// The engine's own art, placed one of each (a level per environment so every environment and wall set is covered).
const engineLevels = () => {
  const entities = [...Object.keys(books.props).map(prop => ({ prop })), ...Object.keys(books.npcs).map(npc => ({ npc }))].map((e, i) => ({ ...e, x: 1 + i, z: 1, side: 'N' }));
  const legend = { '.': 'floor', '#': 'dungeon-stone', ...Object.fromEntries(Object.keys(books.buildings).map((id, i) => [String.fromCharCode(65 + i), id])) };
  return Object.fromEntries(Object.keys(books.environments).map(environment => [environment, {
    name: environment, shortName: environment, journal: '', environment, legend, tiles: ['#'.repeat(entities.length + 2), '#' + '.'.repeat(entities.length) + '#', '#'.repeat(entities.length + 2), '#' + Object.keys(legend).join('').padEnd(entities.length, '#') + '#'],
    start: { x: 1, z: 1, dir: 0 }, entities, monsters: Object.keys(books.monsters).map(monster => ({ monster, x: 1, z: 1 })),
  }]));
};

test('the engine’s own content has every image the loaders ask for, at slot size or native scale', () => {
  const problems = artProblems(loadCampaign({ title: 'Engine', saveKey: 'engine', start: 'town', levels: engineLevels() }));
  assert.deepEqual(problems, []);
});

test('the art check names a missing required slot and a wrong-sized image', () => {
  const campaign = { title: 'T', saveKey: 't', start: 'room', levels: { room: {
    name: 'R', shortName: 'R', journal: '', environment: 'dungeon', legend: { '.': 'floor', '#': 'dungeon-stone' },
    tiles: ['###', '#.#', '###'], start: { x: 1, z: 1, dir: 0 }, entities: [{ prop: 'well', x: 1, z: 1, side: 'N' }], monsters: [{ monster: 'rat', x: 1, z: 1 }],
  } } };
  const loaded = loadCampaign(campaign);
  assert.deepEqual(artProblems(loaded), []);
  const well = loaded.levels.room.props.well, wanted = artSlots('prop', well)[0];
  assert.deepEqual(nodeFiles.size(new URL(wanted.file, well.assets).href), { width: wanted.width, height: wanted.height });
  // A stand-in file system: one image gone, one the wrong size, and (not a problem) no animation sheet to find.
  const files = { ...nodeFiles,
    exists: url => !/prop-far-d1-l0\.png$|rat\/front-d0\.png$/.test(url) && nodeFiles.exists(url),
    size: url => /prop-far-d0-l0\.png$/.test(url) ? { width: 7, height: 9 } : nodeFiles.size(url) };
  assert.deepEqual(artProblems(loaded, { files }), [
    `room: prop "well": prop-far-d0-l0.png is 7x9, should be ${wanted.width}x${wanted.height} (or ${wanted.width / 2}x${wanted.height / 2} at the native scale)`,
    `room: prop "well" lacks prop-far-d1-l0.png in ${nodeFiles.show(well.assets)}`,
    `room: monster "rat" lacks front-d0.png in ${nodeFiles.show(loaded.books.monsters.rat.assets)}`,
  ]);
  // without `size` on the file system, sizes are not checked
  const { size: _, ...noSize } = files;
  assert.ok(!artProblems(loaded, { files: noSize }).some(p => /should be/.test(p)));
});

test('an image is right at the slot size or at the native scale, and wrong at any other size, or when it is not a PNG', () => {
  const loaded = loadCampaign({ title: 'T', saveKey: 't', start: 'room', levels: { room: {
    name: 'R', shortName: 'R', journal: '', environment: 'dungeon', legend: { '.': 'floor', '#': 'dungeon-stone' },
    tiles: ['###', '#.#', '###'], start: { x: 1, z: 1, dir: 0 }, entities: [{ prop: 'well', x: 1, z: 1, side: 'N' }] } } });
  const well = loaded.levels.room.props.well, [slot] = artSlots('prop', well);
  const sized = size => ({ ...nodeFiles, size: url => url.endsWith(slot.file) ? size : nodeFiles.size(url) });
  assert.deepEqual(artProblems(loaded, { files: sized({ width: slot.width, height: slot.height }) }), []);
  assert.deepEqual(artProblems(loaded, { files: sized({ width: Math.floor(slot.width / 2), height: Math.floor(slot.height / 2) }) }), []);
  assert.match(artProblems(loaded, { files: sized({ width: slot.width * 2, height: slot.height * 2 }) })[0], new RegExp(`${slot.file} is ${slot.width * 2}x${slot.height * 2}, should be ${slot.width}x${slot.height} \\(or`));
  assert.deepEqual(artProblems(loaded, { files: sized(null) }), [`room: prop "well": ${slot.file} is not a readable PNG`]);
  // the real thing: an empty file and a text file are not PNGs
  const dir = mkdtempSync(join(tmpdir(), 'art-')); writeFileSync(join(dir, 'empty.png'), ''); writeFileSync(join(dir, 'text.png'), 'not a png at all, but long enough');
  assert.equal(nodeFiles.size(pathToFileURL(join(dir, 'empty.png')).href), null);
  assert.equal(nodeFiles.size(pathToFileURL(join(dir, 'text.png')).href), null);
  assert.equal('pngs' in nodeFiles, false);
});
