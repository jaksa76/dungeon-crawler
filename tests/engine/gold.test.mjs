// The engine's own gold: a campaign with no item definitions can put it in a chest, and taking it fills the purse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation, engineContent, mergeContent, defineContent } from '../../engine/index.js';

const bare = {
  title: 'Bare', saveKey: 'bare', start: 'room',
  levels: { room: {
    name: 'The room', shortName: 'Room', journal: 'A room.', environment: 'dungeon',
    legend: { '.': 'floor', '#': 'dungeon-stone' },
    tiles: ['###', '#.#', '###'],
    start: { x: 1, z: 1, dir: 0 },
    entities: [{ id: 'purse-chest', prop: 'chest', name: 'a chest', x: 1, z: 1, side: 'N',
      behavior: { type: 'open', title: 'Chest', contents: [{ item: 'gold', qty: 25 }, { item: 'torch' }] } }],
  } },
};

test('the engine defines gold as a currency item, so a campaign need not', () => {
  const gold = mergeContent(engineContent).items.gold;
  assert.equal(gold.currency, true);
  assert.equal(gold.icon, 'gold-coin');
  assert.equal(gold.drop, false);
  const house = mergeContent(engineContent, defineContent('file:///x/', { items: { gold: { description: 'Coins.' } } })).items.gold;
  assert.equal(house.description, 'Coins.');
  assert.equal(house.currency, true, 'a description-only override keeps it a currency');
});

test('gold in a chest of a campaign with no items goes into the purse, not the pack', async () => {
  const sim = await createSimulation({ campaign: bare, scenario: { level: 'room', clear: true } });
  assert.ok(sim.interact().container, 'the chest opens');
  assert.equal(sim.takeAll().ok, true);
  assert.equal(sim.session.wallet.amount, 25);
  assert.equal(sim.inventory.count('gold'), 0);
  assert.equal(sim.inventory.count('torch'), 1);
});
