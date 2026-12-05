import test from 'node:test';
import assert from 'node:assert/strict';
import { createKeyBindings, bindable } from '../../engine/core/keybindings.js';
import { createKeysScreen } from '../../engine/ui/keys-screen.js';
import { helpSections } from '../../engine/ui/help-screen.js';

const memory = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k), data };
};

test('the defaults are the keys the game has always had, none used twice', () => {
  const b = createKeyBindings();
  for (const [code, action] of [['KeyW', 'forward'], ['ArrowUp', 'forward'], ['KeyA', 'strafeLeft'], ['ArrowRight', 'right'], ['Space', 'interact'],
    ['Enter', 'attack'], ['KeyX', 'attack'], ['F1', 'help'], ['KeyH', 'help'], ['Digit1', 'quick1'], ['Digit8', 'quick8'], ['KeyO', 'outlines']]) assert.equal(b.actionFor(code), action, code);
  assert.equal(b.actionFor('Digit9'), null);
  assert.equal(b.actionFor('Escape'), null);
  const all = b.actions.flatMap(a => a.defaults.filter(Boolean));
  assert.equal(new Set(all).size, all.length);
  assert.ok(all.every(bindable));
  assert.equal(b.isDefault, true);
});

test('Escape, the clearing keys, the browser keys and modifiers cannot be bound', () => {
  const b = createKeyBindings();
  for (const code of ['Escape', 'Tab', 'Backspace', 'Delete', 'F5', 'F11', 'F12', 'ControlLeft', 'AltRight', 'MetaLeft', 'CapsLock', '', undefined]) {
    assert.equal(bindable(code), false, String(code));
    assert.deepEqual(b.assign('forward', 0, code), { ok: false });
  }
  assert.equal(b.isDefault, true);
});

test('assigning a key in use swaps it, clearing takes it off, reset brings the defaults back', () => {
  const b = createKeyBindings();
  assert.deepEqual(b.assign('forward', 0, 'KeyR'), { ok: true, from: null, got: null });
  assert.equal(b.actionFor('KeyR'), 'forward');
  assert.equal(b.actionFor('KeyW'), null);
  assert.deepEqual(b.assign('forward', 0, 'Space'), { ok: true, from: 'interact', got: 'KeyR' });
  assert.deepEqual(b.keys('interact'), ['KeyR', null]);
  assert.deepEqual(b.assign('cast', 1, 'KeyI'), { ok: true, from: 'inventory', got: null }, 'an empty slot gives nothing back');
  assert.deepEqual(b.keys('inventory'), [null, null]);
  assert.deepEqual(b.assign('attack', 0, 'Enter'), { ok: true, from: 'attack', got: 'KeyX' }, 'within one action the two swap');
  assert.deepEqual(b.keys('attack'), ['Enter', 'KeyX']);
  b.clear('attack', 0);
  assert.deepEqual(b.keys('attack'), [null, 'KeyX']);
  assert.equal(b.name('attack'), 'X');
  assert.equal(b.name('inventory'), 'an unset key');
  assert.equal(b.all('inventory'), '--');
  assert.equal(b.short('inventory'), '--');
  b.reset();
  assert.equal(b.isDefault, true);
});

test('changes are saved and read back; reset forgets them; bad data is ignored', () => {
  const storage = memory();
  const b = createKeyBindings({ storage });
  let told = 0; b.onChange(() => told++);
  b.assign('forward', 0, 'KeyI');
  b.clear('help', 1);
  assert.equal(told, 2);
  assert.deepEqual(JSON.parse(storage.data.get('keyBindings')).keys, { forward: ['KeyI', 'ArrowUp'], inventory: ['KeyW', null], help: ['KeyH', null] });
  const again = createKeyBindings({ storage });
  assert.deepEqual(again.keys('forward'), ['KeyI', 'ArrowUp']);
  assert.deepEqual(again.keys('inventory'), ['KeyW', null]);
  assert.deepEqual(again.keys('help'), ['KeyH', null]);
  again.reset();
  assert.equal(storage.data.has('keyBindings'), false);
  for (const bad of ['{', 'null', '{"keys":5}', '{"keys":{"forward":"KeyZ"}}']) assert.equal(createKeyBindings({ storage: memory({ keyBindings: bad }) }).isDefault, true, bad);
  const odd = createKeyBindings({ storage: memory({ keyBindings: JSON.stringify({ keys: { forward: ['Escape', 'Space'], back: ['Space', 'KeyZ'], nothing: ['KeyY', null] } }) }) });
  assert.deepEqual(odd.keys('forward'), [null, 'Space']);
  assert.deepEqual(odd.keys('back'), [null, 'KeyZ'], 'a key counts once');
  assert.deepEqual(odd.keys('interact'), [null, null], 'a stored key wins over another action\'s default');
});

test('a blocked or missing storage still lets the keys change', () => {
  const broken = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
  const b = createKeyBindings({ storage: broken });
  b.assign('forward', 0, 'KeyR');
  assert.equal(b.actionFor('KeyR'), 'forward');
  b.reset();
  assert.equal(b.isDefault, true);
});

test('names follow the layout, but digits stay digits and characters the font lacks fall back', () => {
  const b = createKeyBindings();
  assert.deepEqual([b.name('forward'), b.all('attack'), b.name('quick1'), b.keyName('Numpad4'), b.keyName('Semicolon')], ['W', 'X / Enter', '1', 'Num 4', ';']);
  assert.deepEqual([b.short('interact'), b.short('quick1')], ['Spc', '1']);
  b.setLayout([['KeyW', 'z'], ['Digit1', '&'], ['Semicolon', 'ö']]);
  assert.deepEqual([b.name('forward'), b.name('quick1'), b.keyName('Semicolon')], ['Z', '1', ';']);
  b.learn({ code: 'KeyA', key: 'Q' });
  b.learn({ code: 'KeyS', key: 'X', shiftKey: true });
  assert.deepEqual([b.name('strafeLeft'), b.name('back')], ['Q', 'S']);
  for (const a of b.actions) assert.ok(b.short(a.id).length <= 3);
});

test('help, journal text and the page line name the keys as they are bound', () => {
  const b = createKeyBindings();
  assert.equal(b.fill('press {key:attack}, drink ({key:quick1}), {key:unknown}'), 'press X, drink (1), {key:unknown}');
  assert.deepEqual(b.line().map(e => `${e.keys.join(' or ')} ${e.label}`).slice(0, 4), ['W/S or ↑/↓ move', 'A/D strafe', 'Q/E or ←/→ turn', 'Space use']);
  assert.equal(createKeyBindings({ magic: false }).line().some(e => e.label === 'cast'), false);
  b.assign('interact', 0, 'KeyR'); b.assign('attack', 0, 'KeyT'); b.assign('quick1', 0, 'KeyZ'); b.clear('journal', 0);
  assert.equal(b.fill('press {key:attack} ({key:quick1})'), 'press T (Z)');
  assert.equal(b.line().some(e => e.label === 'journal'), false);
  const sections = helpSections({ magic: true, bindings: b });
  assert.match(sections.find(s => s.title === 'Using things').text[0], /press R to use/);
  assert.match(sections.find(s => s.title === 'Fighting').text[0], /press T or Enter/);
  const keys = Object.fromEntries(sections.find(s => s.title === 'All the keys').keys.map(([k, what]) => [what, k]));
  assert.deepEqual([keys.use, keys.attack, keys['quick bar'], keys.journal, keys.step], ['R', 'T / Enter', 'Z 2 3 4 5 6 7 8', '--', 'W S A D']);
  assert.equal(keys['slot outlines'], 'O');
  assert.equal(Object.fromEntries(helpSections().find(s => s.title === 'All the keys').keys.map(([k, what]) => [what, k]))['quick bar'], '1 - 8');
});

test('the marker for no key is not the name of any key', () => {
  const b = createKeyBindings();
  b.assign('quick1', 0, 'Minus');
  b.clear('quick2', 0);
  assert.deepEqual([b.short('quick1'), b.short('quick2')], ['-', '--']);
});

test('an unbound action reads as words in journal and help text, without doubled brackets', () => {
  const b = createKeyBindings();
  b.clear('quick1', 0); b.clear('attack', 0); b.clear('attack', 1); b.clear('forward', 0); b.clear('forward', 1);
  assert.equal(b.fill('press {key:attack}), drink ({key:quick1})'), 'press an unset key), drink (an unset key)');
  const sections = helpSections({ magic: true, bindings: b });
  assert.doesNotMatch(JSON.stringify(sections), /\(\(|no key/);
  assert.match(sections.find(s => s.title === 'Fighting').text[0], /press an unset key\./);
  const keys = Object.fromEntries(sections.find(s => s.title === 'All the keys').keys.map(([k, what]) => [what, k]));
  assert.deepEqual([keys.step, keys.attack, keys['quick bar']], ['-- S A D', '--', '-- 2 3 4 5 6 7 8']);
});

test('a name is not learned from an AltGr press', () => {
  const b = createKeyBindings();
  b.learn({ code: 'KeyQ', key: '@', getModifierState: m => m === 'AltGraph' });
  assert.equal(b.name('left'), 'Q');
  b.learn({ code: 'KeyQ', key: 'a', getModifierState: () => false });
  assert.equal(b.name('left'), 'A');
});

test('without magic there are no cast or spells keys to swap with, and what was saved for them is kept', () => {
  const storage = memory({ keyBindings: JSON.stringify({ keys: { cast: ['KeyR', null] } }) });
  const b = createKeyBindings({ storage, magic: false });
  assert.equal(b.actions.some(a => a.id === 'cast' || a.id === 'spells'), false);
  assert.equal(b.actionFor('KeyR'), null);
  assert.deepEqual(b.assign('forward', 0, 'KeyB'), { ok: true, from: null, got: null });
  assert.deepEqual(JSON.parse(storage.data.get('keyBindings')).keys, { forward: ['KeyB', 'ArrowUp'], cast: ['KeyR', null] });
  assert.deepEqual(createKeyBindings({ storage }).keys('cast'), ['KeyR', null]);
});

test('the page line never puts a key beside the wrong word after one is taken off', () => {
  const line = b => b.line().map(e => `${e.keys.join(' or ')} ${e.label}`).filter(t => /move|step|strafe|turn/.test(t));
  const b = createKeyBindings();
  b.clear('forward', 0);
  assert.deepEqual(line(b), ['↑ step forward', 'S or ↓ step back', 'A/D strafe', 'Q/E or ←/→ turn']);
  b.clear('back', 0);
  assert.equal(line(b)[0], '↑/↓ move', 'both have only their other key: a pair again');
  b.clear('left', 1); b.clear('strafeRight', 0);
  assert.deepEqual(line(b).slice(1), ['A step left', 'Q turn left', 'E or → turn right']);
});

test('the Keys screen says that a modifier cannot be used, and goes on waiting', () => {
  const drawn = [], taps = new Map();
  const kit = { state: { now: 0 }, text: t => drawn.push(t), scroll: (key, x, y, w, h, draw) => draw(w - 4), button: (x, y, w, h, label, o = {}) => taps.set(o.key ?? label, o.tap) };
  const b = createKeyBindings(), screen = createKeysScreen({ kit, bindings: b, back() {} });
  screen.draw();
  taps.get('bind:forward:0')();
  screen.key({ code: 'ControlLeft', key: 'Control' });
  screen.draw();
  assert.ok(screen.waiting && drawn.includes('That key cannot be used. Try another.'));
  assert.deepEqual(b.keys('forward'), ['KeyW', 'ArrowUp']);
});
