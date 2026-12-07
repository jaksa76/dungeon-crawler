// What the defeat screen says about each kind of death (ui/defeat-text.js), and what the session's death event carries.
import test from 'node:test';
import assert from 'node:assert/strict';
import { defeatText } from '../../engine/ui/defeat-text.js';
import { effects } from '../../engine/content/magic.js';

test('the text fits the source', () => {
  assert.equal(defeatText({ type: 'creature', name: 'goblin' }, effects), 'The goblin overcame you in the dark.');
  assert.equal(defeatText({ type: 'creature' }, effects), 'The creature overcame you in the dark.');
  assert.equal(defeatText({ type: 'effect', id: 'poisoned', name: 'Poisoned' }, effects), 'The poison overcame you.');
  assert.equal(defeatText({ type: 'trap', name: 'dart trap' }, effects), 'A dart trap struck you down.');
  assert.equal(defeatText({ type: 'trap', name: 'Elf trap' }, effects), 'An Elf trap struck you down.');
  assert.equal(defeatText({ type: 'trap' }, effects), 'A trap struck you down.');
  assert.equal(defeatText(undefined, effects), 'You fell in the dark.');
});

test('a campaign words it itself, as text or from the source', () => {
  assert.equal(defeatText({ type: 'creature', name: 'goblin' }, effects, 'Your tale ends.'), 'Your tale ends.');
  assert.equal(defeatText({ type: 'creature', name: 'goblin' }, effects, s => `${s.name} wins.`), 'goblin wins.');
  assert.equal(defeatText({ type: 'trap' }, effects, () => ''), 'A trap struck you down.', 'an empty answer falls back');
});

test('names are cleaned, a throwing campaign text falls back, an unknown effect still reads', () => {
  assert.equal(defeatText({ type: 'creature', name: ' The Skeleton Lord. ' }, effects), 'The Skeleton Lord overcame you in the dark.');
  assert.equal(defeatText({ type: 'creature', name: '   ' }, effects), 'The creature overcame you in the dark.');
  const warn = console.warn; console.warn = () => {};
  try { assert.equal(defeatText({ type: 'trap', name: 'spike trap' }, effects, s => s.nope.x), 'A spike trap struck you down.'); } finally { console.warn = warn; }
  assert.equal(defeatText({ type: 'effect', id: 'toString', name: 'Rot' }, effects), 'The Rot overcame you.', 'no prototype lookups');
  assert.equal(defeatText({ type: 'effect', id: 'unknown' }, effects), 'The sickness overcame you.');
});

// The wiring: what the session's death event carries for each way to die.
import { createSimulation } from '../../engine/sim/simulation.js';
import { campaign } from '../support.mjs';

const deathOf = async scenario => {
  const sim = await createSimulation({ campaign, seed: 1, scenario });
  return { sim, death: () => sim.drain().find(e => e.type === 'death') };
};

test('a creature\'s blow and a trap each say what they are in the death event', async () => {
  const duel = await deathOf({ level: 'dungeon', at: { x: 1, z: 1, dir: 2 }, clear: true, grace: 0, hero: { hp: 1 },
    spawn: [{ kind: 'goblin', id: 'g', x: 1, z: 2, dir: 0 }] });
  duel.sim.wait(30_000);
  const blow = duel.death();
  assert.equal(blow.source.type, 'creature');
  assert.equal(blow.source.kind, 'goblin');
  const trapped = await deathOf({ level: 'dungeon', at: { x: 15, z: 15, dir: 3 }, clear: true, grace: 0, hero: { hp: 1 } });
  trapped.sim.forward();
  const dart = trapped.death();
  assert.equal(dart.source.type, 'trap');
  assert.equal(dart.source.name, 'dart trap');
});
