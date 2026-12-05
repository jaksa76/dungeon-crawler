// The events a front end gives feedback on that are not combat's: quests moving and gold arriving.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../../engine/sim/simulation.js';
import { campaign } from '../support.mjs';

const quests = { errand: { title: 'The Errand', start: 'one', stages: { one: 'Go.', two: 'Come back.' }, completed: 'Done.', reward: game => game.gainGold(40) } };

async function start() {
  const sim = await createSimulation({ campaign: { ...campaign, quests }, seed: 3, scenario: { level: 'dungeon', clear: true, grace: 0 } });
  const events = [];
  for (const type of ['quest', 'gold']) sim.on(type, ({ type: _, t, level, ...details }) => events.push([type, details]));
  return { sim, events, game: sim.session.api };
}

test('a quest says when it starts, advances and completes, before what its reward brings', async () => {
  const { events, game } = await start();
  game.quests.start('errand'); game.quests.start('errand');
  game.quests.advance('errand', 'one'); // the stage it is at: nothing changed
  game.quests.advance('errand', 'two'); game.quests.advance('errand', 'none');
  game.quests.complete('errand'); game.quests.complete('errand');
  const quest = (change, stage) => ['quest', { id: 'errand', title: 'The Errand', change, stage }];
  assert.deepEqual(events, [quest('started', 'one'), quest('advanced', 'two'), quest('completed', 'completed'), ['gold', { amount: 40, total: 40 }]]);
});

test('gold is heard however it arrives, and a restored save says nothing', async () => {
  const { sim, events, game } = await start();
  game.gainGold(5); game.gainGold(0);
  game.openContainer({ name: 'a coffer', x: 1, z: 1, side: 'N' }, { contents: [{ item: 'gold', qty: 7 }] });
  sim.session.takeAll();
  assert.deepEqual(events, [['gold', { amount: 5, total: 5 }], ['gold', { amount: 7, total: 12 }]]);
  game.quests.start('errand');
  const snapshot = sim.session.persistence.snapshot();
  events.length = 0;
  await sim.session.load(snapshot);
  assert.equal(game.quests.status('errand'), 'one');
  assert.deepEqual(events, []);
});

test('loading a save on another level announces nothing its onEnter does on the way', async () => {
  const dungeon = { ...campaign.levels.dungeon, onEnter(game) { game.quests.start('errand'); game.gainGold(3); } };
  const other = { ...campaign, quests, levels: { ...campaign.levels, dungeon } };
  const there = await createSimulation({ campaign: other, seed: 3, scenario: { level: 'dungeon', clear: true, grace: 0 } });
  const snapshot = there.session.persistence.snapshot();
  const here = await createSimulation({ campaign: other, seed: 3, scenario: { level: 'village', clear: true, grace: 0 } });
  const events = [];
  for (const type of ['quest', 'gold']) here.on(type, () => events.push(type));
  await here.session.load(snapshot);
  assert.equal(here.session.levelId, 'dungeon');
  assert.deepEqual(events, []);
  here.session.api.gainGold(1);
  assert.deepEqual(events, ['gold'], 'heard again once the load is over');
});
