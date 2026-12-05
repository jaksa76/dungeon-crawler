import test from 'node:test';
import assert from 'node:assert/strict';
import { createFade, FADE_MS } from '../../engine/ui/fade.js';

// A canvas and a context that only note what is drawn, each with its alpha: 'shot' (the kept picture) or 'black'.
function setup() {
  let now = 1000, drawn = [], taken = 0;
  const canvas = { width: 320, height: 240 };
  const shot = { width: 0, height: 0, getContext: () => ({ fillRect() {}, drawImage() { taken++; } }) };
  const fade = createFade(canvas, { clock: () => now, makeCanvas: () => shot });
  const g = { globalAlpha: 1, save() {}, restore() { this.globalAlpha = 1; },
    drawImage() { drawn.push(['shot', round(this.globalAlpha)]); }, fillRect() { drawn.push(['black', round(this.globalAlpha)]); } };
  const round = a => Math.round(a * 100) / 100;
  // Draw a frame `ms` later and say what went over the picture.
  const frame = (ms = 0) => { now += ms; drawn = []; fade.draw(g); return drawn; };
  return { fade, canvas, frame, wait: ms => { now += ms; }, taken: () => taken };
}

test('a cross fade dissolves the old picture away and holds no input', () => {
  const { fade, frame, taken } = setup();
  assert.deepEqual([fade.kind, fade.dark, frame()], [null, false, []]);
  fade.cut('cross');
  assert.deepEqual([fade.kind, fade.dark, taken()], ['cross', false, 1]);
  assert.deepEqual(frame(), [['shot', 1]]);
  assert.deepEqual(frame(FADE_MS.cross / 2), [['shot', 0.5]]);
  assert.deepEqual(frame(FADE_MS.cross / 2), []);
  assert.equal(fade.kind, null);
});

test('a black fade goes down on the old picture and up on the new one, dark all the way', () => {
  const { fade, frame, wait } = setup();
  fade.cut('black');
  wait(5000); // a slow first frame does not swallow the fade: it starts when first drawn
  assert.equal(fade.dark, true);
  assert.deepEqual(frame(), [['shot', 1], ['black', 0]]);
  assert.deepEqual(frame(FADE_MS.black / 4), [['shot', 1], ['black', 0.5]]);
  assert.deepEqual(frame(FADE_MS.black / 4), [['black', 1]]);
  assert.deepEqual(frame(FADE_MS.black / 4), [['black', 0.5]]);
  wait(FADE_MS.black / 4);
  assert.equal(fade.dark, false, 'over by the clock, drawn or not');
  assert.deepEqual(frame(), []);
  assert.equal(fade.kind, null);
});

test('a cross fade does not replace a black one; once that is over it does', () => {
  const { fade, frame, taken, wait } = setup();
  fade.cut('black'); frame();
  fade.cut('cross'); fade.cut('slow');
  assert.deepEqual([fade.kind, taken()], ['black', 1]);
  wait(FADE_MS.black);
  fade.cut('cross');
  assert.deepEqual([fade.kind, taken()], ['cross', 2]);
  fade.cut('black');
  assert.deepEqual([fade.kind, taken()], ['black', 3], 'black replaces a cross fade');
});

test('a held picture stays until it is cut to black, and is not taken again', () => {
  const { fade, frame, taken } = setup();
  fade.hold();
  assert.equal(fade.dark, true);
  assert.deepEqual(frame(10000), [['shot', 1]]);
  fade.hold(); fade.cut('cross');
  assert.deepEqual([fade.kind, taken()], ['hold', 1]);
  fade.cut('black');
  assert.deepEqual([fade.kind, taken()], ['black', 1]);
  assert.deepEqual(frame(), [['shot', 1], ['black', 0]]);
});

test('fading out stays black and calls back', async () => {
  const { fade, frame } = setup();
  await new Promise(resolve => {
    fade.out(resolve);
    assert.deepEqual(frame(), [['black', 0]]);
  });
  assert.deepEqual(frame(FADE_MS.out * 3), [['black', 1]]);
  fade.cut('black'); fade.cut('cross'); fade.hold();
  assert.deepEqual([fade.kind, fade.dark], ['out', true]);
  fade.clear();
  assert.deepEqual([fade.kind, fade.dark], [null, false]);
});

test('a canvas that changed size drops the fade', () => {
  const { fade, canvas, frame } = setup();
  fade.cut('black'); frame();
  canvas.width = 400;
  assert.deepEqual(frame(), []);
  assert.deepEqual([fade.kind, fade.dark], [null, false]);
});
