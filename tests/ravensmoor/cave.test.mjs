import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../../engine/sim/simulation.js';
import { campaign, levels } from '../support.mjs';

test('the cave sample is one connected cavern of walkable floor', () => {
  const { tiles, start } = campaign.levels.cave;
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

test('cave rock blocks a step with its own message, and crystal veins and fog are part of the level', async () => {
  const sim = await createSimulation({ campaign, scenario: { level: 'cave' } });
  assert.equal(sim.forward().ok, true);
  assert.deepEqual(sim.strafeLeft(), { ok: false, reason: 'wall' });
  assert.equal(sim.messages.at(-1), 'Cold, wet rock blocks your way.');
  assert.ok(Object.values(levels.cave.tileTypes).some(t => t.building === 'cave-crystal-rock'));
  assert.equal(levels.cave.level.atmosphere.showBackdrop, true);
});
