import test from 'node:test';
import assert from 'node:assert/strict';
import { engineContent } from '../../engine/index.js';
import { createSimulation } from '../../engine/sim/simulation.js';
import { campaign, levels } from '../support.mjs';

test('the catacomb sample is one connected set of vaults of walkable floor', () => {
  const { tiles, start } = campaign.levels.catacomb;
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

test('catacomb walls block a step with their own messages, and the level uses every wall and prop of the kit', async () => {
  const sim = await createSimulation({ campaign, scenario: { level: 'catacomb' } });
  assert.equal(sim.forward().ok, true);
  assert.deepEqual(sim.strafeLeft(), { ok: false, reason: 'wall' });
  assert.match(sim.messages.at(-1), /^(Cold, dry stone|Skulls and old bones|A stone sarcophagus)/);
  // measured against the engine's book, not the level's own tables: a prop or wall the sample forgets fails here
  const used = new Set(campaign.levels.catacomb.entities.map(e => e.prop));
  const kitProps = Object.keys(engineContent.props).filter(id => id.startsWith('catacomb-'));
  assert.equal(kitProps.length, 8);
  assert.deepEqual([...used].sort(), kitProps.sort());
  const walls = new Set(Object.values(campaign.levels.catacomb.legend));
  const kitWalls = Object.keys(engineContent.buildings).filter(id => id.startsWith('catacomb-'));
  assert.equal(kitWalls.length, 3);
  for (const id of kitWalls) assert.ok(walls.has(id), `${id} is in the legend`);
  const placed = new Set(campaign.levels.catacomb.tiles.join('').split(''));
  for (const [ch, id] of Object.entries(campaign.levels.catacomb.legend)) if (id.startsWith('catacomb-')) assert.ok(placed.has(ch), `${id} is on the map`);
  assert.equal(levels.catacomb.level.atmosphere.showBackdrop, true);
});
