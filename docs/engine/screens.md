# Character, help, keys, save, load and credits screens

The menu screens that open over the scene (the same 320 x 180 panel as the satchel and the journal, drawn on the game's one canvas: see [ui.md](ui.md)). `engine/ui/menus.js` is the frame round them; the content of each screen is in its own module.

## Character screen

Press **P**, or tap the hero's head or the character button in the bar or the rail. It shows:

- the hero's figure and name, their level and a bar to the next level;
- the four attributes with `-` and `+`, and how many **skill points** there are to spend (earned by levelling,
  see [progression.md](progression.md));
- the stats those give (health, mana, damage, defence, accuracy, evasion, spell power, luck), and what the hero's gear
  makes them take less damage from ("Damage taken: fire ×0.7").

Points are chosen first and applied together: pressing `+` changes the numbers in the stats column to show what the
point would give (`+5` mana), nothing is spent until **Apply**, and **Reset** or closing the screen drops the choice.

It is its own module (`engine/ui/character-screen.js`, `createCharacterScreen({ kit, sprite, hero, damageTypes, onSpend })`), apart from
character creation (`engine/ui/title-screen.js`, drawn on the canvas like everything else): creation is the one-time choice of a name and a few starting points; this is
the hero as they are for the rest of the game. Each has its own list of attribute descriptions, so either can change
without the other. A future class or skill tree belongs here. The satchel shows the level and a *Character* button.

## Help

**H** (or F1), or Settings → Help. `engine/ui/help-screen.js` lists how to move, use, fight, cast, level up, save, and every
key, as the player has bound them. Magic is described only when the game has spells. A campaign adds or replaces sections with `help` in its campaign
(`help: [{ title: 'The raven', text: 'Caw.' }]`; a section with the engine's title replaces it).

## Keys

Settings → **Keys**, on the desktop layout only. `engine/ui/keys-screen.js` lists every game action under headings
(moving, doing, screens, the quick bar), each with two keys. Press a key slot, then the new key: **Escape** leaves it as
it was, **Delete** or **Backspace** takes the key off. A key already in use is swapped, so its old owner gets what the
slot had (or nothing), and the screen says so. An action may be left without a key (shown as `--`; in a sentence, "an unset
key"); the mouse still does everything.
**Reset to defaults** takes two presses. A game without spells has no cast or spells action: their keys are free there, and what was
saved for them is kept for games that have them.

`engine/core/keybindings.js` holds the actions and their defaults. Adding an action takes:

- an entry in `ACTIONS` (id, label, heading, default keys; a default must not be another action's), and in `MAGIC` if
  only a game with spells has it. The Keys screen and `{key:<id>}` pick it up from there;
- its branch in the `keydown` handler in `core/game.js`;
- where the player should read of it: the help screen's text and "All the keys" list (`ui/help-screen.js`) and the
  page's key line (`line()`) each name their actions themselves.

How keys behave:

- **Keys are `KeyboardEvent.code`s**, the physical key, so the defaults sit in the same place on AZERTY or Dvorak. Names
  follow the layout where the browser tells (`navigator.keyboard.getLayoutMap()`); elsewhere a key shows its US name
  until it has been pressed. Digits always show as digits.
- **Not bindable:** Escape, Tab, Backspace, Delete, F5, F11, F12, Ctrl, Alt, Meta, Caps Lock and anything not on its
  list. The game ignores a press with Ctrl, Alt or Meta held, so browser shortcuts stay the browser's.
- **Fixed, not listed:** Escape closes a menu and skips a story; Enter, Space and the right arrow turn a story's pages;
  the screens before the game use Up, Down, Enter, Space and Escape; Up, Down, Page Up, Page Down, Home and End scroll the credits and the error message (the whole message, never cut off); Enter ends the hero's name.
- **Saved** in the browser (`localStorage.keyBindings`) for every game, not in a save slot; only the actions that differ
  from the defaults.
- **What names a key follows:** the help screen, the numbers under the desktop quick slots, the line of keys under the
  game (a page passes an element as `keyHelp`), and `{key:<action>}` in a level's journal text.

## Save and Load

Settings has **Save**, **Load** and **Help** buttons. Save lists every slot (an empty one is "Empty"; saving over a used one takes
two presses, "Overwrite?"), and says "Game saved." or "Your progress could not be saved.". Load lists the saved games only and
returns to the one chosen. Both have *Back to settings*. They are hidden when the game is not saving (a page opened with
`?level=` plays without saving).

## Main menu

Settings → **Main menu** leaves the game for the main menu. The first press asks ("Save and leave?", or "Leave unsaved?" when the
game is not saving); a second press within three seconds saves, fades to black and opens the page again without `?new`, `?slot` or `?level`, so
it starts at the main menu, where *Continue* resumes. In a saving game this writes directly to the current slot. During a level transition, the menu asks the player to wait until arrival. Save failures appear in the menu’s title-bar message and leave the game open.

## Credits

Reached from the main menu (**Credits**, always enabled) and after the ending. A campaign gives its own as
`credits: [{ title, text }]` (a newline in `text` starts a line); they come first, under the game's title, then the
engine's (`engineCredits`), which a campaign cannot replace. A campaign without any shows the engine's alone.

- **Main menu:** a scrolling page with **Back**. Drag or use the wheel, or Up and Down; Escape, Enter and Space go back.
- **After the ending:** when the player closes or skips the ending's story page (or closes its text screen), the credits
  open over the scene like any other menu; Up and Down (or drag, or the wheel) scroll, **Close** or Escape returns to
  play. They wait until nothing else is up, so a menu opened over the ending, or a conversation that carries on after
  it, comes first (`menus.creditsAfterEnding`). Loading a save drops them.

Credit only what the repository records. A new asset from somewhere else goes into the `CREDITS.md` beside it and into
the credits: the engine's in `engine/ui/credits.js`, a campaign's in its campaign (tests check the sound and music
authors). `engine/ui/credits.js`; `tests/browser/credits.browser.mjs`.

## Story moments

`game.showStory(story, done)` (behaviour.md) covers the whole canvas, scene and HUD, with one page at a time: a picture,
cover-fitted, and its text over the lower part on a dark band, the first page's title above it, and "Continue" (with the
page number) or "Close". Pages fade into one another ([ui.md](ui.md#fades)). A tap anywhere, Enter, Space or the right arrow turns the page; Escape skips the rest. Holding Escape after skipping leaves the underlying menu open. Text longer
than the lower half of the screen carries on, over the same picture, on the next press. The game waits underneath, and a
story asked for while another is showing waits its turn. Pictures load when the story opens: the text shows at once. Paint pictures at **400 × 240**: that covers the desktop (320 × 240) and phone (400 × 180)
canvases at scale 1, crisp, losing 40 pixels at each side on the desktop and 30 at the top and bottom on a phone; keep the
lower part calm for the text. `engine/ui/story-screen.js`; `tests/browser/story.browser.mjs`.

Ravensmoor's ending, "The Quiet Bell", is one (`games/ravensmoor/assets/story/quiet-bell.png`, painted by Codex and reduced
with `tools/pixelate.mjs`; the painting and the prompt are in `art/ravensmoor/painted/quiet-bell.*`).
