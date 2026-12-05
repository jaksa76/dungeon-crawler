import test from 'node:test';
import { ART_DEPTH } from '../../engine/render/far-slots.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { levels } from '../support.mjs';
import { campaign } from '../../games/ravensmoor/campaign.js';
import { createExploration } from '../../engine/core/exploration.js';
import { createView } from '../../engine/render/view.js';

const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const floor = (def, x, z) => def.tileTypes[def.level.tiles[z]?.[x]]?.floor === true;

test('the dungeon is enclosed and every corridor is reachable from its entrance', () => {
  const def = levels.dungeon, rows = def.level.tiles, start = def.level.start;
  const width = rows[0].length;
  assert(rows.every(row => row.length === width));
  assert(floor(def, start.x, start.z));
  for (let z = 0; z < rows.length; z++) for (let x = 0; x < width; x++) {
    assert(def.tileTypes[rows[z][x]], `unknown tile at ${x},${z}`);
    if (x === 0 || z === 0 || x === width - 1 || z === rows.length - 1) assert(!floor(def, x, z));
  }
  const queue = [[start.x, start.z]], visited = new Set();
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i], key = `${x},${z}`;
    if (visited.has(key)) continue;
    visited.add(key);
    for (const [dx, dz] of directions) if (floor(def, x + dx, z + dz)) queue.push([x + dx, z + dz]);
  }
  assert.equal(visited.size, rows.join('').split('').filter(t => def.tileTypes[t].floor).length);
  assert(visited.size > 100, 'a labyrinth should contain substantial exploration space');
});

test('level and world map exits have valid gateways and landing tiles', () => {
  const checkLanding = (destination, spawn = destination?.level.start) => {
    assert(destination);
    assert(floor(destination, spawn.x, spawn.z));
    assert(spawn.dir >= 0 && spawn.dir < 4);
  };
  for (const def of Object.values(levels)) for (const exit of def.level.exits ?? []) {
    assert(floor(def, exit.x, exit.z));
    const [dx, dz] = directions[exit.dir];
    assert(def.tileTypes[def.level.tiles[exit.z + dz]?.[exit.x + dx]]?.wall);
    if (exit.worldMap) assert(campaign.worldMap.locations.length);
    else checkLanding(levels[exit.to], exit.spawn);
  }
  for (const { level, spawn } of campaign.worldMap.locations) checkLanding(levels[level], spawn);
});

test('discovery stops at walls and keeps previously explored corridors', () => {
  const def = levels.dungeon;
  const cell = (x, z) => {
    const tile = def.tileTypes[def.level.tiles[z]?.[x]];
    return tile ? tile.wall ? { wall: tile.art } : {} : null;
  };
  const map = createExploration(def.level, cell);
  map.reveal(def.level.start);
  assert(map.isKnown(1, 1)); assert(map.isKnown(0, 1), 'entrance door should be recorded');
  assert(!map.isKnown(3, 1), 'the corridor behind a solid wall should remain hidden');
  assert(!map.isKnown(15, 15), 'distant passages should remain hidden');
  map.reveal({ x: 1, z: 3 });
  assert(map.isKnown(2, 3)); assert(map.isKnown(0, 1), 'previous discoveries are retained');
});

test('every wall, floor and sky the campaign’s levels use has baked artwork', () => {
  for (const def of Object.values(levels)) {
    // Painted up to ART_DEPTH; rows beyond are made from those at load (engine/render/far-slots.js, tests/browser/far-view).
    for (const tile of Object.values(def.tileTypes).filter(t => t.wall && !t.billboards)) for (const slot of createView(def.level.view).wallSlots.filter(s => s.d <= ART_DEPTH)) {
      const data = fs.readFileSync(new URL(`${slot.id}.png`, tile.assets));
      assert.equal(data.toString('ascii', 1, 4), 'PNG');
      assert(data.readUInt32BE(16) > 0 && data.readUInt32BE(20) > 0);
    }
    assert(fs.existsSync(new URL('floor.png', def.environment.assets)));
    if (typeof def.environment.backdrop === 'string') assert(fs.existsSync(new URL(def.environment.backdrop)));
    else if (def.environment.backdrop) for (const dir of 'NESW') assert(fs.existsSync(new URL(`backdrop-${dir}.png`, def.environment.assets)));
  }
});
