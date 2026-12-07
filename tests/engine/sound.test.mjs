// The sound's two buses and their levels (ui/sound.js), with a stand-in for Web Audio that only remembers what is
// connected to what.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSound, volumeLevel } from '../../engine/ui/sound.js';

const made = []; // every node of the latest context, in the order made
let clock; // the latest context, to move its time on
const param = value => ({ value, setValueAtTime(v) { this.value = v; }, setTargetAtTime(v) { this.value = v; },
  exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
const node = kind => {
  const n = { kind, to: null, gain: param(1), frequency: param(0), pan: param(0), playbackRate: param(1),
    connect(target) { n.to = target; return target; }, start() {}, stop() {} };
  made.push(n); return n;
};
class Context {
  constructor() { made.length = 0; clock = this; this.state = 'running'; this.currentTime = 1; this.sampleRate = 8; this.destination = { kind: 'out' }; }
  createGain() { return node('gain'); }
  createBiquadFilter() { return node('filter'); }
  createOscillator() { return node('oscillator'); }
  createBufferSource() { return node('source'); }
  createStereoPanner() { return node('panner'); }
  createMediaElementSource() { return node('media'); }
  createBuffer() { return { getChannelData: () => new Float32Array(16) }; }
  decodeAudioData(data) { return Promise.resolve({ data }); }
}
class Element {
  constructor() { this.paused = true; }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  addEventListener() {}
}
globalThis.AudioContext = Context;
globalThis.Audio = Element;

// A started sound; `recorded` events get a sample. The context makes the master gain first, then the music and effects buses.
async function start(options = {}, recorded = []) {
  const fetched = globalThis.fetch;
  globalThis.fetch = url => (recorded.some(kind => url === kind) ? Promise.resolve({ ok: true, arrayBuffer: () => url }) : Promise.reject(new Error('none')));
  const samples = { step: [], door: [], hit: [], hurt: [], pickup: [], gold: [], ...Object.fromEntries(recorded.map(kind => [kind, [kind]])) };
  const sound = createSound({ ...options, samples });
  sound.unlock();
  await new Promise(resolve => setImmediate(resolve));
  globalThis.fetch = fetched;
  const [master, music, effects] = made;
  return { sound, master, music, effects };
}
// The bus the nodes made by `act` end in.
function busesOf({ master, music, effects }, act) {
  const from = made.length;
  act();
  const ends = made.slice(from).filter(n => ['oscillator', 'source', 'media'].includes(n.kind)).map(n => {
    while (n && n !== music && n !== effects && n !== master) n = n.to;
    return n === music ? 'music' : n === effects ? 'effects' : 'neither';
  });
  return [...new Set(ends)];
}

test('both buses go through the master gain', async () => {
  const s = await start();
  assert.equal(s.music.to, s.master);
  assert.equal(s.effects.to, s.master);
  assert.equal(s.master.to.kind, 'out');
});

test('the track and the synthesised notes are music; the wind, creatures, effects and jingles are effects', async () => {
  const s = await start({}, ['gold', 'questStart']);
  const wind = made.find(n => n.kind === 'source');
  assert.equal(wind.to.to.to, s.effects, 'wind -> filter -> its gain -> effects');
  assert.deepEqual(busesOf(s, () => s.sound.setLevel({ track: 'town.mp3', windVolume: .1 })), ['music'], 'a recorded track');
  s.sound.setLevel({ music: [60], interval: 60, creatureRange: 6 });
  const player = { x: 0, z: 0, dir: 0 };
  assert.deepEqual(busesOf(s, () => s.sound.update(player, [], false)), ['music'], 'the notes of a level without a track');
  clock.currentTime += 10;
  assert.deepEqual(busesOf(s, () => s.sound.update(player, [{ x: 1, z: 0, hp: 1 }], false)), ['effects'], 'a creature, to one side');
  for (const kind of ['gold', 'questStart', 'step', 'door', 'hit', 'hurt', 'pickup', 'ache', 'levelUp', 'questAdvance', 'questComplete']) {
    assert.deepEqual(busesOf(s, () => s.sound.effect(kind)), ['effects'], kind);
  }
});

test('a stored level is read back; nothing stored, or nonsense, is full volume', () => {
  for (const missing of [null, undefined, '', 'loud']) assert.equal(volumeLevel(missing), 100);
  assert.equal(volumeLevel('0'), 0);
  assert.equal(volumeLevel('70'), 70);
  assert.equal(volumeLevel(74), 70);
  assert.equal(volumeLevel(-20), 0);
  assert.equal(volumeLevel(250), 100);
});

test('with nothing stored the buses leave the sound as it was', async () => {
  const s = await start();
  assert.deepEqual([s.sound.volume('music'), s.sound.volume('effects')], [100, 100]);
  assert.deepEqual(s.sound.status().gains, { music: 1, effects: 1 });
});

test('stored levels apply when the sound starts, and each changes on its own', async () => {
  const saved = [];
  const s = await start({ initialVolumes: { music: '50', effects: '0' }, saveVolume: (...a) => saved.push(a) });
  assert.deepEqual(s.sound.status().gains, { music: .25, effects: 0 });
  s.sound.setVolume('effects', 100);
  assert.deepEqual(s.sound.status().gains, { music: .25, effects: 1 });
  s.sound.setVolume('music', -10);
  assert.deepEqual([s.sound.volume('music'), s.sound.status().gains.music], [0, 0]);
  s.sound.setVolume('wind', 10);
  assert.deepEqual(saved, [['effects', 100], ['music', 0]]);
});

test('muting leaves the levels, and a level can be set before the sound starts', () => {
  const sound = createSound({ initiallyMuted: true });
  sound.unlock(); // muted: nothing starts
  sound.setVolume('music', 30);
  assert.equal(sound.status().gains, null);
  sound.setMuted(false);
  assert.equal(sound.volume('music'), 30);
  assert.ok(Math.abs(sound.status().gains.music - .09) < 1e-9);
});

test('effects play on a level without a `sound`, and music stays off', async () => {
  const s = await start({}, ['gold']);
  s.sound.setLevel(undefined);
  assert.deepEqual(busesOf(s, () => s.sound.effect('gold')), ['effects'], 'a recorded effect');
  assert.deepEqual(busesOf(s, () => s.sound.effect('step')), ['effects'], 'a synthesised effect');
  assert.deepEqual(busesOf(s, () => s.sound.effect('levelUp')), ['effects'], 'a jingle');
  assert.deepEqual(busesOf(s, () => s.sound.update({ x: 0, z: 0, dir: 0 }, [{ x: 1, z: 0, hp: 1 }], false)), [], 'no music or creatures');
  assert.deepEqual(s.sound.status().played, ['gold', 'step', 'levelUp']);
  s.sound.setMuted(true);
  assert.deepEqual(busesOf(s, () => s.sound.effect('gold')), [], 'muted stays silent');
});
