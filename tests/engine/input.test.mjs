import test from 'node:test';
import assert from 'node:assert/strict';
import { createInput } from '../../engine/ui/input.js';

// A canvas that only keeps its listeners, and a kit with one region everywhere.
function setup(region) {
  const listeners = {}, on = { now: true };
  const canvas = { addEventListener: (type, fn) => { listeners[type] = fn; } };
  const kit = { state: {}, at: (x, y, want) => (!want || want(region) ? region : null) };
  createInput(canvas, kit, { toLogical: (x, y) => ({ x, y }), enabled: () => on.now });
  const send = (type, x = 0) => listeners[type]({ pointerId: 1, pointerType: 'touch', clientX: x, clientY: 0, preventDefault() {} });
  return { on, send };
}

test('a press begun before the input is disabled does not tap', () => {
  let taps = 0;
  const { on, send } = setup({ tap: () => taps++ });
  send('pointerdown'); on.now = false; send('pointerup');
  assert.equal(taps, 0);
  on.now = true;
  send('pointerdown'); send('pointerup');
  assert.equal(taps, 1);
});

test('nor does it hold or drop', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const done = [];
  const region = { hold: () => done.push('hold'), drag: () => ({ dropAway: () => done.push('away') }), drop: () => done.push('drop') };
  const { on, send } = setup(region);
  send('pointerdown'); on.now = false; t.mock.timers.tick(1000); send('pointerup');
  on.now = true;
  send('pointerdown'); send('pointermove', 20); on.now = false; send('pointerup', 20);
  assert.deepEqual(done, []);
});

test('a widget that took the pointer over still follows it and is told when it lifts', () => {
  const seen = [];
  const { on, send } = setup({ press: () => ({ move: () => seen.push('move'), up: () => seen.push('up') }) });
  send('pointerdown'); on.now = false; send('pointermove', 20); send('pointerup', 20);
  assert.deepEqual(seen, ['move', 'up']);
});
