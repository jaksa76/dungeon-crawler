# TODO-38: Key rebinding screen

## Summary

On a desktop, a screen where every game action's key can be seen and changed, saved between sessions, with a reset to
defaults. All engine; the campaign only drops its hand-written key line and writes keys in journal text as placeholders.

### Inventory of keyboard bindings

Rebindable (the game's `keydown` handler in `core/game.js`):

| Action | Default keys |
|---|---|
| Step forward / back | W, Up / S, Down |
| Step left / right | A / D |
| Turn left / right | Q, Left / E, Right |
| Use | Space |
| Attack | X, Enter |
| Cast ready spell | C |
| Quick slot 1-8 (`quickbar.size`) | 1-8 |
| Satchel, Character, Spells, Journal, Message log | I, P, B, J, L |
| Help | H, F1 |
| Full screen, Slot outlines | F, O |

Fixed (interface navigation, not game actions; the screen does not list them): Escape (close a menu, skip a story,
back on the title screens, cancel capture); story pages Enter / Num Enter / Space / Right arrow; title screens Up, Down,
Enter, Space; Enter in the name field.

### Decisions

- Two key slots per action, which holds today's defaults (W and Up).
- Stored as `KeyboardEvent.code` (the physical key), so the defaults stay WASD-shaped on AZERTY or Dvorak. Shown as what
  is printed on the key where the browser says (`navigator.keyboard.getLayoutMap()`, else learned from key presses, else
  the US name). Digits always show as digits; a character the font lacks falls back to the US name.
- A key already used elsewhere is swapped: its old owner gets the key this slot had (or nothing). The screen says what
  happened. A slot can be cleared (Delete or Backspace while capturing), and an action may be left without a key: the
  mouse does everything, and Reset is a button. No key shows as `--` (a single hyphen is the Minus key).
- A game without spells has no cast or spells action; what is saved for them is kept.
- Reserved: Escape, Tab, Backspace, Delete, F5, F11, F12, Ctrl, Alt, Meta, Caps Lock and anything not on a whitelist.
  The game ignores presses with Ctrl, Alt or Meta held, so a rebound letter never eats a browser shortcut.
- Saved in `localStorage` under `keyBindings` (for every game, like Big controls), not in a save slot. Only actions
  that differ from the defaults are stored.
- Reached from Settings -> Keys, shown on the desktop layout only. Reset to defaults takes two presses.
- A story page's fixed keys win over a Full screen binding on the same key.
- What names a key follows the bindings: the help screen, the numbers under the desktop quick slots, the page's key
  line (now written by the engine, `keyHelp` element), and journal text through `{key:<action>}` placeholders.
  Quick bar hover titles and messages ("slot 3") are slot numbers, not keys, and stay.

## Files to Change

- `engine/core/keybindings.js` (new): actions, defaults, whitelist, assign/clear/reset, storage, key names,
  `fill(text)` placeholders, `line()` for the page's key line.
- `engine/ui/keys-screen.js` (new): the screen (scrolling rows, capture, Back, Reset).
- `engine/ui/menus.js`: the screen; `capturing`, `captureKey(ev)`.
- `engine/ui/settings-screen.js`: the Keys button (desktop).
- `engine/core/game.js`: dispatch through the bindings; capture first; journal placeholders; key line; HUD labels.
- `engine/ui/hud.js`: slot numbers from the bindings.
- `engine/ui/help-screen.js`: text built from the bindings.
- `games/ravensmoor/index.html`: empty key line element passed as `keyHelp`.
- `games/ravensmoor/levels/undercrypt.js`: placeholders.
- `experiments/pixel-slice/index.html`: its key line comes from `keyHelp` too (the saved keys are shared).
- Docs: `docs/engine/ui.md`, `screens.md`, `quickbar.md`, `inventory.md`, `interaction.md`, `content.md`, `2d-compositing.md`.

## Implementation Steps

1. The bindings module and its tests.
2. Dispatch in `game.js`.
3. The screen, menus and settings.
4. Help, HUD, key line, journal.
5. Browser test, screenshots, docs.

## Testing

- `tests/engine/keybindings.test.mjs` (new): defaults, swap, clear, reserved keys, reset, storage round trip and bad
  data, names, placeholders, help text follows.
- `tests/browser/keys.browser.mjs` (new): rebind on the desktop, the new key acts and the old does not, survives a
  reload, reset; labels follow; no Keys button on a phone.

## Risks / Edge Cases

- Capture must come before every other key handling (Space, I, J, F must not act while being bound).
- A capture left pending when the menu closes must not swallow keys later.
- Firefox and Safari have no layout map: until a key is pressed its US name is shown.
