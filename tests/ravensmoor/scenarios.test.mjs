import test from 'node:test';
import assert from 'node:assert/strict';
import { createScenario, createSimulation, checkRules, ScenarioError, milestoneHelpers } from '../../engine/index.js';
import { campaign, ravensmoorCheckpoint, ravensmoorScenario } from '../support.mjs';
import { scenarios, rules } from '../../games/ravensmoor/scenarios.js';
import { milestones } from '../../games/ravensmoor/milestones.js';

const build = (scenario, name = '') => createScenario({ campaign, scenario, rules, checkpoint: ravensmoorCheckpoint, name });
const refusal = scenario => build(scenario).then(() => assert.fail('the scenario should have been refused'), error => error);

test('the rules hold in every state the walkthrough bot reaches: they describe a real game', async () => {
  for (const { id } of milestones) {
    const sim = await createSimulation({ campaign, scenario: { save: await ravensmoorCheckpoint(id, { campaign }) } });
    assert.deepEqual(checkRules(sim, rules), [], `the checkpoint "${id}"`);
  }
});

test('every named scenario is a state the rules accept', async () => {
  for (const name of Object.keys(scenarios)) await assert.doesNotReject(ravensmoorScenario(name), name);
});

test('a scenario from a checkpoint changes a few things on top of it', async () => {
  const { sim } = await build({ from: 'has-warden-key', hero: { level: 5 }, gold: 200, items: [{ item: 'torch' }], at: { x: 9, z: 3, dir: 1 } });
  assert.equal(sim.inventory.count('key'), 1, 'the checkpoint\'s own state is kept');
  assert.equal(sim.session.hero.level, 5);
  assert.equal(sim.session.wallet.amount, 200);
  assert.equal(sim.inventory.count('torch'), 2, 'one from the village chest, one from the scenario');
  assert.deepEqual([sim.position.x, sim.position.z], [9, 3]);
  const unarmed = await ravensmoorScenario('undercrypt-unarmed').then(scenario => createSimulation({ campaign, scenario }));
  assert.equal(unarmed.level, 'dungeon');
  assert.ok(!unarmed.equipment.worn.weapon, 'bare-handed');
});

test('the Raven Seal given while the reliquary still holds it is refused: it would be in two places', async () => {
  const error = await refusal({ from: 'in-undercrypt', items: [{ item: 'raven-seal' }] });
  assert.ok(error instanceof ScenarioError);
  assert.deepEqual(error.problems.map(p => p.rule), ['one-of-a-kind-items', 'warden-guards-seal']);
  assert.match(error.message, /one-of-a-kind-items .*: there is one Raven Seal and the state has 2: 1 in the pack, 1 in its unopened container seal-reliquary/);
});

test('the Raven Seal that is nowhere is refused: the quest could not be finished', async () => {
  const error = await refusal({ from: 'has-raven-seal', remove: [{ item: 'raven-seal' }] });
  assert.deepEqual(error.problems.map(p => p.rule), ['seal-exists-until-returned']);
  assert.match(error.message, /the Raven Seal is nowhere/);
  await assert.doesNotReject(build({ from: 'has-raven-seal' }), 'the seal in the pack is fine');
});

test('the returned flag without the quest being completed is refused, naming the stage', async () => {
  const error = await refusal({ from: 'accepted-quest', flags: { 'ravensmoor:seal-returned': true } });
  assert.deepEqual(error.problems.map(p => p.rule), ['quest-matches-flags']);
  assert.match(error.message, /the flag ravensmoor:seal-returned is set but the quest is at "accepted", not completed/);
});

test('a returned seal that is still in the pack is refused; the warden dead and the seal taken is accepted', async () => {
  const done = await refusal({ from: 'seal-returned', items: [{ item: 'raven-seal' }] });
  assert.deepEqual(done.problems.map(p => p.rule), ['seal-exists-until-returned']);
  assert.match(done.message, /quest is completed, so the seal went to the stranger, but there is still 1 in the pack/);
  await assert.doesNotReject(build({ from: 'has-raven-seal', gold: 10 }));
});

test('every one-of-a-kind item is checked, worn gear included: the warden\'s key, the mithril mail, the amulet', async () => {
  const key = await refusal({ from: 'accepted-quest', items: [{ item: 'key' }] });
  assert.deepEqual(key.problems.map(p => p.rule), ['one-of-a-kind-items']);
  assert.match(key.message, /1 in the pack, 1 in its unopened container warden-lockbox/);
  await assert.doesNotReject(build({ from: 'has-warden-key', remove: [{ item: 'key' }] }), 'the key spent or lost, the lockbox opened');
  const mail = await refusal({ from: 'in-undercrypt', items: [{ item: 'mithril-mail' }], equip: ['mithril-mail'] });
  assert.match(mail.message, /Mithril mail shirt and the state has 2: 1 in the worn gear, 1 in its unopened container knight-cache/i);
  await assert.doesNotReject(build({ from: 'in-undercrypt', loot: ['dungeon:knight-cache'], equip: ['mithril-mail'] }), 'taken from the strongbox, then worn');
});

test('the horn: a declined offer is a real state, a horn nobody gave is not', async () => {
  // The stranger gives the horn on the first talk, before the offer; declining leaves the horn with the quest not started.
  const sim = await createSimulation({ campaign, respawn: true });
  const p = milestoneHelpers(sim);
  p.goTo({ x: 3, z: 2 }); sim.face(2); sim.talk(); sim.choose(1);
  assert.equal(sim.session.quests.status('raven-seal'), null);
  assert.equal(sim.inventory.count('raven-horn'), 1);
  assert.deepEqual(checkRules(sim, rules), [], 'horn in the pack, quest not started');
  const declined = await createScenario({ campaign, rules, scenario: { save: sim.snapshot(), gold: 5 } });
  assert.ok(declined.sim);
  const given = await refusal({ items: [{ item: 'raven-horn' }] });
  assert.deepEqual(given.problems.map(p => p.rule), ['horn-given-by-stranger']);
  const skipped = await refusal({ from: 'accepted-quest', hero: { level: 2 }, remove: [{ item: 'raven-horn' }] }).then(e => e, () => null);
  assert.equal(skipped, null, 'a horn dropped or lost after the stranger gave it is fine');
});

test('a spec with a wrong type, an unknown key or an unknown item is refused naming the key', async () => {
  const msg = scenario => build({ from: 'in-undercrypt', ...scenario }).then(() => 'accepted', e => e.message);
  assert.match(await msg({ gold: '50' }), /"gold" must be a whole number of at least 0, not "50"/);
  assert.match(await msg({ hero: { level: '5' } }), /"hero.level" must be a whole number of at least 1/);
  assert.match(await msg({ items: [{ item: 'torch', qty: 0.5 }] }), /"items\[0\].qty" must be a whole number of at least 1, not 0.5/);
  assert.match(await msg({ hero: { xp: -3 } }), /"hero.xp" must be a whole number/);
  assert.match(await msg({ at: { x: 'a', z: 1 } }), /"at.x"/);
  assert.match(await msg({ golds: 5 }), /"golds" is not a known field \(known: save, from, level/);
  assert.match(await msg({ hero: { levl: 5 } }), /"hero.levl" is not a known field/);
  assert.match(await msg({ items: [{ item: 'constructor' }] }), /"items\[0\].item" names "constructor", which is not an item/);
  assert.match(await msg({ items: [{ item: '__proto__' }] }), /not an item/);
  assert.match(await msg(JSON.parse('{"__proto__": {"x": 1}}')), /"__proto__" is not a known field/);
  assert.match(await msg(JSON.parse('{"flags":{"__proto__":1}}')), /flags.__proto__/);
  assert.match(await msg({ level: 'nowhere' }), /"level" names "nowhere"/);
  assert.match(await msg({ loot: ['dungeon:nothing'] }), /"loot" names dungeon:nothing/);
  assert.match(await msg({ spells: ['nope'] }), /"spells\[0\]"/);
});

test('the hero is not put on a creature', async () => {
  const error = await build({ from: 'in-undercrypt', at: { x: 7, z: 3 } }).then(() => null, e => e); // the prowler snake stands there
  assert.match(error.message, /"at" \(7,3\) on "dungeon" is where .* stands/);
  await assert.doesNotReject(build({ from: 'in-undercrypt', at: { x: 7, z: 3 }, clear: true }));
});
