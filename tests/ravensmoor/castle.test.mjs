import test from 'node:test';
import assert from 'node:assert/strict';
import { engineContent } from '../../engine/index.js';
import { createSimulation } from '../../engine/sim/simulation.js';
import { campaign, levels } from '../support.mjs';

test('the castle sample is one connected set of vaults of walkable floor', () => {
  const { tiles, start } = campaign.levels.castle;
  const open = (x, z) => tiles[z]?.[x] === '.';
  const seen = new Set([`${start.x},${start.z}`]), todo = [[start.x, start.z]];
  while (todo.length) {
    const [x, z] = todo.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (open(x + dx, z + dz) && !seen.has(`${x + dx},${z + dz}`)) { seen.add(`${x + dx},${z + dz}`); todo.push([x + dx, z + dz]); }
    }
  }
  assert.equal(seen.size, tiles.join('').split('.').length - 1, 'every floor tile can be reached from the start');
});

test('castle walls block a step with their own messages, and the level uses every wall and prop of the kit', async () => {
  const { tiles, legend } = campaign.levels.castle;
  // measured against the engine's book, not the level's own tables: every castle wall in the book must be in the level, and block with its message
  const kitWalls = Object.keys(engineContent.buildings).filter(id => id.startsWith('castle-'));
  assert.equal(kitWalls.length, 5);
  for (const id of kitWalls) {
    const ch = Object.keys(legend).find(c => legend[c] === id);
    assert.ok(ch, `${id} is in the legend`);
    let found = null;
    for (let z = 0; z < tiles.length && !found; z++) for (let x = 0; x < tiles[z].length && !found; x++) {
      if (tiles[z][x] !== '.') continue;
      const dir = [[0, -1], [1, 0], [0, 1], [-1, 0]].findIndex(([dx, dz]) => tiles[z + dz]?.[x + dx] === ch);
      if (dir >= 0) found = { x, z, dir };
    }
    assert.ok(found, `${id} stands next to a floor tile`);
    const sim = await createSimulation({ campaign, scenario: { level: 'castle', at: found } });
    assert.deepEqual(sim.forward(), { ok: false, reason: 'wall' });
    assert.equal(sim.messages.at(-1), engineContent.buildings[id].blockMessage);
  }
  // measured against the engine's book, not the level's own tables: a prop or wall the sample forgets fails here
  const used = new Set(campaign.levels.castle.entities.map(e => e.prop));
  const kitProps = Object.keys(engineContent.props).filter(id => id.startsWith('castle-'));
  assert.equal(kitProps.length, 8);
  assert.deepEqual([...used].sort(), kitProps.sort());
  const placed = new Set(campaign.levels.castle.tiles.join('').split(''));
  for (const [ch, id] of Object.entries(campaign.levels.castle.legend)) if (id.startsWith('castle-')) assert.ok(placed.has(ch), `${id} is on the map`);
  assert.equal(levels.castle.level.atmosphere.showBackdrop, true);
});
