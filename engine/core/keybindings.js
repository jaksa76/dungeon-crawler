// Which keys do what. Every game action has two key slots (a key and an alternate), which the player changes on the Keys
// screen (ui/keys-screen.js). Keys are KeyboardEvent codes (the physical key), so the defaults sit in the same place on
// any layout; only their names follow the layout. Saved in the browser for every game, not in a save slot. No DOM.
//
//   const bindings = createKeyBindings({ storage, slots: 8, magic: true }) // without magic there is no cast or spells action
//   bindings.actionFor(ev.code)          // 'forward' | ... | 'quick1' | null
//   bindings.assign(action, 0 | 1, code) // { ok, from, got } (from: who had the key; got: what they have instead)
//   bindings.clear(action, i) / reset()
//   bindings.name(action) / all(action) / short(action) / fill('press {key:attack}')
//
// Escape, Tab and the browser's own keys cannot be bound (see `bindable`); menus, story pages and the screens before the
// game keep their own fixed keys.

const STORAGE_KEY = 'keyBindings';
// What stands where a key would, when there is none. Two hyphens: one is the name of the Minus key.
export const NO_KEY = '--';
const MAGIC = ['cast', 'spells'];

const ACTIONS = [
  ['forward', 'Step forward', 'Moving', ['KeyW', 'ArrowUp']],
  ['back', 'Step back', 'Moving', ['KeyS', 'ArrowDown']],
  ['strafeLeft', 'Step left', 'Moving', ['KeyA']],
  ['strafeRight', 'Step right', 'Moving', ['KeyD']],
  ['left', 'Turn left', 'Moving', ['KeyQ', 'ArrowLeft']],
  ['right', 'Turn right', 'Moving', ['KeyE', 'ArrowRight']],
  ['interact', 'Use', 'Doing', ['Space']],
  ['attack', 'Attack', 'Doing', ['KeyX', 'Enter']],
  ['cast', 'Cast ready spell', 'Doing', ['KeyC']],
  ['inventory', 'Satchel', 'Screens', ['KeyI']],
  ['character', 'Character', 'Screens', ['KeyP']],
  ['spells', 'Spells', 'Screens', ['KeyB']],
  ['journal', 'Journal', 'Screens', ['KeyJ']],
  ['log', 'Message log', 'Screens', ['KeyL']],
  ['help', 'Help', 'Screens', ['KeyH', 'F1']],
  ['fullscreen', 'Full screen', 'Screens', ['KeyF']],
  ['outlines', 'Slot outlines', 'Screens', ['KeyO']],
];

// A game's actions, in the order they are listed: { id, label, group, defaults }. `slots`: the quick bar's size.
export function keyActions({ slots = 8, magic = true } = {}) {
  const quick = Array.from({ length: slots }, (_, i) => [`quick${i + 1}`, `Quick slot ${i + 1}`, 'Quick bar', i < 9 ? [`Digit${i + 1}`] : []]);
  return [...ACTIONS.filter(([id]) => magic || !MAGIC.includes(id)), ...quick].map(([id, label, group, defaults]) => ({ id, label, group, defaults: [defaults[0] ?? null, defaults[1] ?? null] }));
}

// A whitelist: letters, digits, the number pad, arrows, punctuation, Space, Enter, Shift, the navigation block and the
// function keys the browser leaves alone. Escape cancels, Delete and Backspace clear, Tab moves the browser's focus,
// F5, F11 and F12 are the browser's, and Ctrl, Alt and Meta make its shortcuts.
const BINDABLE = /^(Key[A-Z]|Digit\d|Numpad(\d|Add|Subtract|Multiply|Divide|Decimal|Enter)|Arrow(Up|Down|Left|Right)|Space|Enter|Shift(Left|Right)|Minus|Equal|Bracket(Left|Right)|Semicolon|Quote|Backquote|Backslash|Comma|Period|Slash|IntlBackslash|IntlRo|IntlYen|Page(Up|Down)|Home|End|Insert|F([1-46-9]|10))$/;
export const bindable = code => typeof code === 'string' && BINDABLE.test(code);

// Names on a US keyboard, for keys whose name is not their code.
const US = {
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backquote: '`', Backslash: '\\', Comma: ',', Period: '.', Slash: '/',
  IntlBackslash: '<', IntlRo: 'Ro', IntlYen: 'Yen', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  ShiftLeft: 'L Shift', ShiftRight: 'R Shift', PageUp: 'Page Up', PageDown: 'Page Down',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .', NumpadEnter: 'Num Enter',
};
// The same in at most three characters, for under a quick slot.
const SHORT = {
  Space: 'Spc', Enter: 'Ent', ArrowUp: 'Up', ArrowDown: 'Dn', ArrowLeft: 'Lt', ArrowRight: 'Rt', ShiftLeft: 'LSh', ShiftRight: 'RSh',
  PageUp: 'PgU', PageDown: 'PgD', Home: 'Hm', End: 'End', Insert: 'Ins', IntlRo: 'Ro', IntlYen: 'Yen', NumpadEnter: 'NEn',
};
const ARROWS = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
// The keys whose printed character depends on the layout: letters and punctuation (digits stay digits).
const LAYOUT_KEY = /^(Key[A-Z]|Minus|Equal|Bracket(Left|Right)|Semicolon|Quote|Backquote|Backslash|Comma|Period|Slash|IntlBackslash)$/;
const drawable = ch => typeof ch === 'string' && /^[!-~]$/.test(ch); // one visible ASCII character

export function createKeyBindings({ storage = null, slots = 8, magic = true } = {}) {
  const actions = keyActions({ slots, magic });
  const byId = new Map(actions.map(a => [a.id, a]));
  const printed = new Map(); // code -> the character on that key in this layout
  let map; // action id -> [code | null, code | null]

  const defaults = () => new Map(actions.map(a => [a.id, [...a.defaults]]));
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];

  // Stored actions win; the others keep their defaults, less any key a stored one has taken.
  function load() {
    let stored = null;
    try { stored = JSON.parse(storage?.getItem(STORAGE_KEY))?.keys; } catch { /* nothing usable: the defaults */ }
    const mine = new Map(), used = new Set();
    const take = code => (bindable(code) && !used.has(code) ? (used.add(code), code) : null);
    for (const { id } of actions) if (Array.isArray(stored?.[id])) mine.set(id, [take(stored[id][0]), take(stored[id][1])]);
    return new Map(actions.map(a => [a.id, mine.get(a.id) ?? a.defaults.map(take)]));
  }
  function save() {
    const keys = Object.fromEntries(actions.filter(a => !same(map.get(a.id), a.defaults)).map(a => [a.id, map.get(a.id)]));
    // What is stored for actions this game lacks (cast and spells, without magic) is kept for the games that have them.
    try {
      const old = JSON.parse(storage?.getItem(STORAGE_KEY))?.keys ?? {};
      for (const [id, value] of Object.entries(old)) if (!byId.has(id)) keys[id] = value;
    } catch { /* nothing to keep */ }
    try { storage?.setItem(STORAGE_KEY, JSON.stringify({ keys })); } catch { /* lasts until reload */ }
  }
  map = load();

  const listeners = new Set();
  const changed = () => { for (const fn of listeners) fn(); };

  const keyName = code => {
    if (!code) return null;
    if (LAYOUT_KEY.test(code) && drawable(printed.get(code))) return printed.get(code).toUpperCase();
    return US[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
  };
  const codes = id => [...(map.get(id) ?? [null, null])];
  const names = id => codes(id).filter(Boolean).map(keyName);

  const bindings = {
    actions,
    keys: codes,
    keyName,
    actionFor(code) {
      for (const [id, pair] of map) if (code && pair.includes(code)) return id;
      return null;
    },
    // The names of the action's keys; the first one, worded to stand in a sentence when there is none; all of them
    // ("X / Enter") or a short one for a tight space, both NO_KEY when there is none.
    names,
    name: id => names(id)[0] ?? 'an unset key',
    all: id => names(id).join(' / ') || NO_KEY,
    short(id) {
      const code = codes(id).find(Boolean);
      if (!code) return NO_KEY;
      return SHORT[code] ?? keyName(code).replace('Num ', 'N').slice(0, 3);
    },
    // "{key:attack}" in a text a game wrote is the action's key.
    fill: text => String(text).replace(/\{key:(\w+)\}/g, (all, id) => (byId.has(id) ? bindings.name(id) : all)),

    assign(id, index, code) {
      if (!byId.has(id) || (index !== 0 && index !== 1) || !bindable(code)) return { ok: false };
      const mine = map.get(id), had = mine[index];
      if (had === code) return { ok: true, from: null, got: null };
      let from = null;
      for (const [other, pair] of map) {
        const at = pair.indexOf(code);
        if (at >= 0) { pair[at] = had; from = other; break; } // a swap: its old owner gets what was here
      }
      mine[index] = code;
      save(); changed();
      return { ok: true, from, got: from ? had : null };
    },
    clear(id, index) {
      if (!map.get(id)?.[index]) return;
      map.get(id)[index] = null;
      save(); changed();
    },
    reset() {
      map = defaults();
      try { storage?.removeItem(STORAGE_KEY); } catch { /* lasts until reload */ }
      changed();
    },
    get isDefault() { return actions.every(a => same(map.get(a.id), a.defaults)); },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    // What the layout prints on the keys: a whole map (navigator.keyboard.getLayoutMap()), or one key as it is pressed.
    setLayout(layout) { for (const [code, ch] of layout) printed.set(code, ch.toLowerCase()); changed(); },
    learn(ev) {
      // Not from a modified press: Shift, or AltGr (no ctrlKey or altKey on Linux), types another character.
      if (ev.shiftKey || ev.ctrlKey || ev.altKey || ev.metaKey || ev.getModifierState?.('AltGraph') || !LAYOUT_KEY.test(ev.code) || !drawable(ev.key) || printed.get(ev.code) === ev.key.toLowerCase()) return;
      printed.set(ev.code, ev.key.toLowerCase()); changed();
    },

    // The page's line of keys under the game: [{ keys: ['W/S', '↑/↓'], label: 'move' }]. Actions without a key are left out.
    line() {
      const name = code => ARROWS[code] ?? keyName(code);
      const named = id => codes(id).filter(Boolean).map(name);
      const one = (label, id) => ({ label, keys: named(id).slice(0, 1) });
      // Two actions read as one ("W/S or ↑/↓ move") while both have keys in the same slots; else each is named by itself,
      // so that a key never stands beside the wrong word.
      const pair = (label, [a, aLabel], [b, bLabel]) => {
        const x = codes(a), y = codes(b);
        if (x.some((code, i) => !code !== !y[i])) return [{ label: aLabel, keys: named(a) }, { label: bLabel, keys: named(b) }];
        return [{ label, keys: x.flatMap((code, i) => (code ? [`${name(code)}/${name(y[i])}`] : [])) }];
      };
      return [
        ...pair('move', ['forward', 'step forward'], ['back', 'step back']),
        ...pair('strafe', ['strafeLeft', 'step left'], ['strafeRight', 'step right']),
        ...pair('turn', ['left', 'turn left'], ['right', 'turn right']),
        one('use', 'interact'), one('full screen', 'fullscreen'), one('inventory', 'inventory'), one('character', 'character'),
        one('cast', 'cast'), one('help', 'help'), one('journal', 'journal'), one('message log', 'log'), one('slot outlines', 'outlines'),
      ].filter(entry => entry.keys.length);
    },
  };
  return bindings;
}
