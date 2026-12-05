import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSimulation } from '../../engine/sim/simulation.js';
import { campaign, levels } from '../support.mjs';

test('solid forest tiles use transparent scenery PNGs', () => {
  for (const tile of Object.values(levels.forest.tileTypes).filter(t => t.wall)) {
    assert.ok(tile.billboards.length > 0);
    for (const { sprite } of tile.billboards) {
      const png = fs.readFileSync(new URL(sprite));
      assert.equal(png.toString('ascii', 1, 4), 'PNG');
      assert.equal(png[25], 6, 'the PNG stores an RGBA image');
    }
  }
});

test('the forest thicket blocks a step and the fork leads into the clearing', async () => {
  const sim = await createSimulation({ campaign, scenario: { level: 'forest' } });
  assert.deepEqual(sim.strafeLeft(), { ok: false, reason: 'wall' });
  assert.equal(sim.messages.at(-1), 'Dense brush blocks your way.');
  assert.equal(sim.forward().ok, true);
  assert.equal(sim.forward().ok, true);
  assert.deepEqual(sim.forward(), { ok: false, reason: 'wall' });
  assert.equal(sim.messages.at(-1), 'Thorns block your way.');
  assert.deepEqual(sim.position, { x: 7, z: 9, dir: 0 });
  assert.equal(sim.strafeLeft().ok, true);
  for (let z = 8; z >= 5; z--) assert.equal(sim.forward().ok, true);
  assert.equal(sim.strafeRight().ok, true);
  assert.deepEqual(sim.position, { x: 7, z: 5, dir: 0 });
});
