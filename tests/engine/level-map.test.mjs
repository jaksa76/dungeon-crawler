import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveLevel } from '../../engine/index.js';
import { levelMap, campaignMaps, hoverInfo, startScenario, thingsAt, sideVector, dirVector, LAYERS } from '../../engine/dev/level-map.js';
import { campaign, books, engineBooks } from '../support.mjs';

const maps = campaignMaps(campaign, books);

test('every level of the campaign becomes a map of its tiles', () => {
  assert.deepEqual(Object.keys(maps), Object.keys(campaign.levels));
  for (const [id, map] of Object.entries(maps)) {
    assert.equal(map.height, campaign.levels[id].tiles.length);
    assert.equal(map.tiles.length, map.height);
    assert.ok(map.tiles.every(row => row.length === map.width));
    assert.equal(map.counts.start, 1);
  }
});

test('the Undercrypt shows its ids, doors, traps, monsters, triggers and exit', () => {
  const map = maps.dungeon;
  const byId = id => map.things.find(t => t.id === id);
  assert.equal(byId('seal-gate').layer, 'doors');
  assert.match(byId('seal-gate').label, /warded gate/);
  assert.ok(byId('seal-gate').lines.includes('state: locked'));
  assert.ok(byId('seal-gate').lines.includes('key: key'));
  assert.equal(byId('warden-lockbox').layer, 'entities');
  assert.equal(byId('warden-lockbox').side, 'E');
  assert.equal(byId('seal-warden').layer, 'monsters');
  assert.equal(map.counts.monsters, campaign.levels.dungeon.monsters.length);
  assert.equal(map.counts.traps, 1);
  assert.equal(map.counts.triggers, campaign.levels.dungeon.triggers.length);
  assert.equal(map.counts.exits, 1);
  assert.deepEqual(map.things.find(t => t.layer === 'exits').lines.slice(0, 2), ['to: village', 'facing: west']);
  assert.deepEqual(LAYERS.filter(layer => !map.counts[layer]), []);
});

test('hover text names every thing on the tile with its id', () => {
  const gate = hoverInfo(maps.dungeon, 15, 16);
  assert.equal(gate.title, '(15, 16) door');
  assert.match(gate.lines.join('\n'), /id: seal-gate/);
  const lockbox = hoverInfo(maps.dungeon, 11, 1).lines.join('\n');
  assert.match(lockbox, /entity: a lockbox[^]*id: warden-lockbox/);
  assert.match(lockbox, /id: kobold-1/, 'two things on one tile are both listed');
  assert.match(hoverInfo(maps.dungeon, 14, 15).lines.join('\n'), /dart trap[^]*id: \(none; trap 0\)/);
  assert.match(hoverInfo(maps.dungeon, 0, 0).title, /wall: dungeon-stone/);
  assert.equal(hoverInfo(maps.dungeon, 99, 99), null);
  assert.deepEqual(hoverInfo(maps.dungeon, 15, 16, ['monsters']).lines, [], 'a hidden layer is left out');
});

test('a click starts the game on a floor tile, facing the first open way, and never on a wall', () => {
  assert.deepEqual(startScenario(maps.dungeon, 1, 3), { level: 'dungeon', at: { x: 1, z: 3, dir: 0 } });
  assert.deepEqual(startScenario(maps.dungeon, 3, 3, 'in-undercrypt'), { from: 'in-undercrypt', level: 'dungeon', at: { x: 3, z: 3, dir: 1 } });
  assert.equal(startScenario(maps.dungeon, 0, 0), null);
  assert.equal(startScenario(maps.dungeon, 50, 50), null);
});

test('a level made by code reads like a written one', () => {
  const tiles = ['###', '#.#', '###'].map(row => row);
  const def = { name: 'Generated', environment: 'dungeon', legend: { '.': 'floor', '#': 'dungeon-stone' }, start: { x: 1, z: 1, dir: 2 }, tiles,
    triggers: [{ on: 'flagSet', flag: 'x', effect() {} }, { on: 'enterTile', x: 1, z: 1, effect() {} }], exits: [{ x: 1, z: 1, dir: 0, worldMap: true }] };
  const map = levelMap('gen', resolveLevel('gen', def, engineBooks), engineBooks);
  assert.equal(map.name, 'Generated');
  assert.equal(map.unplaced.length, 1, 'a flag trigger stands on no tile');
  assert.deepEqual(thingsAt(map, 1, 1).map(t => t.layer), ['triggers', 'exits', 'start']);
  assert.match(hoverInfo(map, 1, 1).lines.join('\n'), /opens the world map/);
});

const make = def => {
  const full = { name: 'Made', environment: 'dungeon', legend: { '.': 'floor', '#': 'dungeon-stone' }, start: { x: 1, z: 1, dir: 2 }, ...def };
  return levelMap('made', resolveLevel('made', full, engineBooks), engineBooks);
};

test('a doorway is a door tile: not floor, not a start, not an open way to face', () => {
  assert.equal(maps.dungeon.tiles[16][15].kind, 'door');
  assert.equal(maps.dungeon.tiles[16][3].kind, 'door', 'a hidden door too');
  assert.match(hoverInfo(maps.dungeon, 15, 16).title, /^\(15, 16\) door$/);
  assert.equal(startScenario(maps.dungeon, 15, 16), null);
  assert.equal(startScenario(maps.dungeon, 3, 16), null);
  const hall = make({ tiles: ['#####', '#...#', '#####'], doors: [{ door: 'iron-door', x: 2, z: 1 }], start: { x: 1, z: 1 } });
  assert.deepEqual(startScenario(hall, 1, 1).at, { x: 1, z: 1, dir: 0 }, 'the neighbouring door is not an open way, so the hero faces north');
  assert.equal(hall.tiles[1][3].kind, 'floor');
});

test('a creature tile is still a floor tile: the engine, not the map, refuses it', async () => {
  const { scenarioSave } = await import('../../engine/sim/scenario.js');
  assert.equal(maps.dungeon.tiles[1][11].kind, 'floor');
  assert.ok(startScenario(maps.dungeon, 11, 1));
  await assert.rejects(scenarioSave(campaign, JSON.stringify(startScenario(maps.dungeon, 11, 1))), /where kobold stands/);
  await assert.rejects(scenarioSave(campaign, JSON.stringify({ level: 'dungeon', at: { x: 15, z: 16, dir: 0 } })), /not a floor tile/);
  await scenarioSave(campaign, JSON.stringify(startScenario(maps.dungeon, 3, 3)));
});

test('hidden doors read the placement as the engine does', () => {
  const doors = [{ door: 'iron-door', x: 1, z: 1, id: 'a', hidden: true }, { door: 'secret-door', x: 2, z: 1, id: 'b', hidden: false }, { door: 'secret-door', x: 3, z: 1, id: 'c' }, { door: 'iron-door', x: 4, z: 1, id: 'd' }];
  const map = make({ tiles: ['######', '#....#', '######'], start: { x: 0, z: 0 }, doors });
  const hidden = id => map.things.find(t => t.id === id).lines.includes('hidden until found');
  assert.deepEqual(['a', 'b', 'c', 'd'].map(hidden), [true, false, true, false]);
});

test('direction helpers: sides and facings step the way the map reads', () => {
  assert.deepEqual(['N', 'E', 'S', 'W'].map(sideVector), [[0, -1], [1, 0], [0, 1], [-1, 0]]);
  assert.deepEqual([0, 1, 2, 3].map(dirVector), [[0, -1], [1, 0], [0, 1], [-1, 0]]);
  assert.deepEqual([sideVector(null), dirVector(undefined)], [[0, 0], [0, 0]]);
});

test('odd levels still map: ragged rows, no tiles, an exit with no direction, a trigger on no tile', () => {
  const ragged = make({ tiles: ['#####', '#..', '#####'], start: { x: 1, z: 1 }, exits: [{ x: 2, z: 1, to: 'elsewhere' }],
    triggers: [{ on: 'enterTile', effect() {} }, { on: 'flagSet', flag: 'f', effect() {} }] });
  assert.equal(ragged.width, 5);
  assert.equal(hoverInfo(ragged, 4, 1), null, 'past the end of a short row');
  assert.equal(startScenario(ragged, 4, 1), null);
  assert.match(hoverInfo(ragged, 2, 1).lines.join('\n'), /facing: no direction/);
  assert.equal(ragged.unplaced.length, 2);
  const empty = make({ tiles: [] });
  assert.deepEqual([empty.width, empty.height, empty.tiles.length], [0, 0, 0]);
  assert.equal(hoverInfo(empty, 0, 0), null);
});

test('a level that does not resolve is listed with its error and does not stop the others', () => {
  const bad = { ...campaign, levels: { ...campaign.levels, broken: { ...campaign.levels.village, environment: 'nowhere' }, headless: { name: 'x' } } };
  const all = campaignMaps(bad, books);
  assert.deepEqual(Object.keys(all), [...Object.keys(campaign.levels), 'broken', 'headless']);
  assert.match(all.broken.error, /unknown environment "nowhere"/);
  assert.ok(all.headless.error);
  assert.equal(all.broken.tiles.length, 0);
  assert.equal(all.village.error, null);
  assert.equal(all.dungeon.counts.doors, 4);
  assert.equal(hoverInfo(all.broken, 0, 0), null);
  assert.equal(startScenario(all.broken, 0, 0), null);
});
