import test from 'node:test';
import assert from 'node:assert/strict';
import { createScenario, checkRules, ScenarioError } from '../../engine/index.js';
import { campaign } from '../support.mjs';

// The scenario builder with a stand-in checkpoint (a new game saved) and toy rules: how Ravensmoor's own rules and
// checkpoints behave is in tests/ravensmoor/scenarios.test.mjs.
const checkpoint = async (id, { campaign: c }) => {
  if (id !== 'new') throw new Error(`no milestone "${id}"`);
  const { createSimulation } = await import('../../engine/index.js');
  return (await createSimulation({ campaign: c })).snapshot();
};
const noGold = { id: 'no-gold-in-pack', name: 'gold is never an item in the pack', check: sim => sim.inventory.count('gold') ? 'gold is in the pack' : null };

test('a scenario from a checkpoint applies the changes: level, place, hero level, gold, items, flags, removed items', async () => {
  const { sim, scenario } = await createScenario({ campaign, checkpoint, rules: [noGold], scenario: {
    from: 'new', level: 'dungeon', at: { x: 1, z: 1, dir: 2 }, hero: { level: 3 }, gold: 75,
    items: [{ item: 'torch' }], remove: [{ item: 'mana-potion' }], flags: { 'ravensmoor:test': 'yes' } } });
  assert.equal(sim.level, 'dungeon');
  assert.deepEqual({ x: sim.position.x, z: sim.position.z, dir: sim.position.dir }, { x: 1, z: 1, dir: 2 });
  assert.equal(sim.session.hero.level, 3);
  assert.equal(sim.session.wallet.amount, 75);
  assert.equal(sim.inventory.count('torch'), 1);
  assert.equal(sim.inventory.count('mana-potion'), 0);
  assert.equal(sim.flags.get('ravensmoor:test'), 'yes');
  assert.ok(scenario.save && !('from' in scenario), 'the result is a scenario with the checkpoint as its save, ready for runBot');
});

test('a state that breaks a rule is refused, and the error names the rule and what is wrong', async () => {
  const error = await createScenario({ campaign, checkpoint, rules: [noGold, { id: 'always', name: 'always fine', check: () => null }], name: 'rich',
    scenario: { from: 'new', items: [{ item: 'gold' }] } }).then(() => null, e => e);
  assert.ok(error instanceof ScenarioError);
  assert.match(error.message, /scenario "rich" is not a state the game can reach/);
  assert.match(error.message, /no-gold-in-pack \(gold is never an item in the pack\): gold is in the pack/);
  assert.doesNotMatch(error.message, /always/);
  assert.deepEqual(error.problems.map(p => p.rule), ['no-gold-in-pack']);
});

test('changes the game itself cannot make are errors with a plain message', async () => {
  const make = scenario => createScenario({ campaign, checkpoint, scenario: { from: 'new', ...scenario } });
  await assert.rejects(make({ hero: { xp: 100, level: 2 } }), /cannot lower/);
  await assert.rejects(make({ hero: { level: 99 } }), /highest level/);
  await assert.rejects(make({ remove: [{ item: 'torch' }] }), /cannot remove 1 torch/);
  await assert.rejects(make({ gold: -5 }), /"gold" must be/);
  await assert.rejects(make({ level: 'nowhere' }), /"level" names "nowhere"/);
  await assert.rejects(make({ level: 'dungeon', at: { x: 0, z: 0 } }), /scenario:/);
  await assert.rejects(createScenario({ campaign, scenario: { from: 'new' } }), /no way to find checkpoints/);
  await assert.rejects(createScenario({ campaign, checkpoint, scenario: { from: 'new', save: {} } }), /both a checkpoint/);
});

test('rules are plain functions of the simulation: a failing one is reported, not thrown', async () => {
  const { sim } = await createScenario({ campaign });
  assert.deepEqual(checkRules(sim, [{ id: 'boom', check() { throw new Error('bad'); } }]).map(p => p.message), ['the rule itself failed: bad']);
  assert.deepEqual(checkRules(sim, [{ id: 'many', check: () => ['a', 'b'] }]).map(p => p.message), ['a', 'b']);
  assert.throws(() => checkRules(sim, [{ check() {} }]), /needs an id/);
});
