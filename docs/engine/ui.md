# The screen: one canvas, one pixel grid

Everything the player sees is drawn on **one canvas**, on **one pixel grid**: the main menu, the saves list, character creation, the
scene, the HUD, every menu, the message log. The only DOM left is the rotate overlay and a hidden text input for typing the hero's
name (it brings up a phone's keyboard; the canvas draws what it holds).

```
desktop 320 x 240                      phone, held sideways 400 x 180

+--------------------------+           +----+--------------------------+----+
|                          |           |head|                          |mini|
|    the scene 320 x 180   |           |bars|    the scene 320 x 180   |map |
|                          |           |btns|                          |slot|
+--------------------------+           |    |                          |slot|
|  the bar        320 x 60 |           |stck|                          |pill|
+--------------------------+           +----+--------------------------+----+
```

A phone held upright shows a **Rotate your device** overlay instead (`ui/screen.js`).

## Sizes and scaling

| Layout | Canvas | Scene at | HUD |
|---|---|---|---|
| `desktop` | 320 × 240 | (0, 0) | the bar, y 180–240 |
| `mobile` | 400 × 180 | (40, 0) | two rails, x 0–40 and x 360–400 |

The scene is always 320 × 180. It is composed in the level's own view coordinates (`view.js`, 640 × 360 by default) into an
offscreen surface half that size and copied onto the canvas; a pixel view (`view.pixel`) is drawn at its own size and
enlarged without smoothing. The menus are drawn in the same 320 × 180 area, over the scene, so a menu looks the same on
every device and the HUD stays visible beside it.

The canvas is shown at a **whole number of device pixels per canvas pixel** (`fitScale`): the largest `k` that fits the
window, counting device pixels (`devicePixelRatio`), not CSS pixels, with `image-rendering: pixelated`. A Pixel 7a
held sideways is 2400 × 1080 device pixels, exactly 6 × 400 × 180. A window too small for 1× shrinks the canvas smoothly
instead. The desktop layout leaves 70 CSS pixels for the help line unless the page is in full screen.

Which layout: a touch device (`pointer: coarse`) gets `mobile` held sideways and the rotate overlay held upright;
everything else gets `desktop`, whatever the size of its window. `?layout=mobile` or `?layout=desktop` forces one, to try
a layout on the other kind of device. A phone in full screen is locked to landscape where the browser allows
(`screen.orientation.lock`, Android Chrome); elsewhere the overlay does the job.

## The pieces

| File | What it is |
|---|---|
| `ui/screen.js` | the layouts, which one to use, the scale, the rotate overlay, pointer → canvas pixels |
| `ui/canvas.js` | the drawing kit: pixel text, frames, buttons, bars, icons, scroll areas, and the hit regions they register |
| `ui/input.js` | one pointer controller: taps, holds, drag and drop, scrolling, widgets that take a finger over |
| `ui/swipe.js` | a finger dragged across the scene moves the hero (phone only), with the first part of the move shown while the finger is down |
| `ui/hud.js` | the bar and the rails: head, bars, six menu buttons, the quick bar, the minimap, the two drag widgets |
| `ui/menus.js` | the frame round every menu (window, title bar, Close, news line), the small screens, the defeat screen (its words: `ui/defeat-text.js`) |
| `ui/satchel.js`, `character-screen.js`, `spell-screen.js`, `settings-screen.js`, `keys-screen.js`, `help-screen.js`, `shop-screen.js`, `world-map.js` | the screens |
| `ui/story-screen.js` | a story moment: full-screen pages over everything (screens.md) |
| `ui/fade.js` | the fades between screens (below) |
| `ui/notices.js` | banners for a new level and for quests, and the HUD's cues for gold and damage (below) |
| `ui/stage.js` | made first by `startGame`: the canvas with its screen, kit and input, a frame loop for the screens before the game, and the name field |
| `ui/title-screen.js` | the main menu, the saves list, character creation, credits, loading and error screens |
| `ui/main-menu-url.js` | `mainMenuUrl(href)` (and `hasStartParam`): the page address without `new`, `slot`, `level` and `scenario` (the parameters that start somewhere specific), so it opens on the main menu (an address without them comes back unchanged); used by Settings -> Main menu and the error screen |
| `core/game.js` | builds the game on the stage, owns the scene, runs the loop |

### The canvas kit

Immediate mode: every frame each screen draws itself, and everything it draws that can be pressed also registers a
**region**. Regions are rebuilt every frame, so there is no widget state to keep in step, and the input controller asks
`kit.at(x, y)` for the topmost region under a point. All coordinates are whole canvas pixels, relative to an origin the
screen can move (`kit.origin`, `kit.withOrigin`). Text uses the 5 × 8 bitmap font (`ui/font-5x8.js`) one pixel at a time;
a character the font lacks is replaced (`plain()`: accents dropped, typographic dashes and quotes made plain, anything else `?`).

```js
kit.fill(x, y, w, h, colour)            kit.outline / frame / window            kit.disc / ring / capsule
kit.text(str, x, y, colour, { align, shadow })      kit.paragraph(str, x, y, w, colour, { max })      kit.wrapText / fitText
kit.icon(icons, id, x, y, 16, { outline, alpha })   kit.bar(x, y, w, h, value, max, { fill, hi, label })   kit.image(img, x, y)
kit.button(x, y, w, h, label, { tap, disabled, selected, primary, icon, title })     // draws, and registers a region
kit.hit(x, y, w, h, handlers)           kit.clip(x, y, w, h, fn)           kit.scroll(key, x, y, w, h, drawFn)
```

A region's handlers: `tap`, `hold` (500 ms), `press(pt, ev)` (takes the pointer over: returns `{ move, up }`; the sticks),
`drag(pt)` (returns a payload to carry), `accepts(payload)` and `drop(payload)`, plus `title` (the hover text) and `key`.
A payload is `{ ref, name, draw(kit, x, y), dropAway() }`; the quick bar takes anything with a `ref` (`{ kind: 'item' | 'spell', id }`).
A scroll area scrolls by wheel and by dragging, and clips both its drawing and its regions.

### Adding a screen

A screen is `{ kind, title, draw(), opened?(), closed?() }`; `draw` runs every frame with the origin at the panel's top-left
(0, 0 to 320, 180, inside a 5-pixel window rim; the title bar is y 5–18, so the content is x 5–315, y 20–175).
`menus.js` shows it with `open(screen, closing?)`; the HUD highlights the button whose `kind` matches. Look at
`spell-screen.js` for a small one.

## The HUD

**Desktop bar** (y 180–240): the hero's head (tap: character screen), health, mana and experience bars with numbers,
`LV n` under the head, gold, six menu buttons (character, spells or help, journal, satchel, full screen, settings), the eight
quick slots with their keys (1 to 8 by default) under them, the minimap. They line up (`hudRects` in `ui/hud.js`): head, bars, buttons and
minimap start on one line 6 pixels below the bar's top, the four groups are 4 pixels apart with 5 at each end, the buttons are
centred on the quick bar, and the quick bar ends where the experience bar does; gold and the key numbers share a line.

**Phone rails**: the left rail has the head, the bars (a number, a thin experience bar, `Ln` on the head), the six menu
buttons in 2 × 3, and the **move stick**; the right rail has the minimap, the eight quick slots in 2 × 4, and the **turn pill**.
Each rail is one 37-pixel column, one pixel in from the canvas edge and against the rim: the head, bars and minimap are as wide as
two buttons or slots side by side.
The stick and the pill are widgets you drag, like a joystick: the direction is where the finger is from the widget's centre
(up forward, down back, left and right strafe; the pill turns), a change of direction acts at once, and holding repeats like
a held key (after 350 ms, then every 220 ms). The game steps one tile at a time, so a widget picks a direction; it has no speed.
**Settings → Big controls** (shown on a phone only; saved in the browser for every game, like the icon style) makes the
stick (ring radius 21 instead of 17) and the pill (44 × 30 instead of 36 × 24) larger: they reach a few pixels over the
scene's edge, and a press there goes to them, not to the scene.

**Settings → Swipe to move** (phone only, saved the same way) replaces the stick and the pill with a strafe button in each
rail (left and right; a press steps, holding repeats like the stick). Forward, back and turning are swipes on the scene
(`ui/swipe.js`). Big controls is hidden while it is on.

Taps in the scene attack a creature or use an object (`rules/interaction.js`), as with the mouse. **There are no
Attack, Cast or Use buttons**: attacking and using are taps in the scene, and a spell is cast from a
quick slot (the first spell learned lands in the first free slot) or with its key (**C** by default).

## Before the game

The screens before the game are drawn in a 320 × 180 area in the middle of the canvas (so the same ones fit the 320 × 240 and the
400 × 180 layouts) on a dark background, or the campaign's `menu.background` picture if it gave one. The main menu is four
buttons (Continue, New game, Load game, [Credits](screens.md#credits)) and the title (the campaign's `menu.logo`, or the name in
letters three times the font). Up and down choose, Enter presses, Escape goes back, and everything can be tapped. The saves list has a Delete button on every row, and Delete and Replace
ask twice. Character creation has a name field (tap it, or just type: the name starts selected, so the first key replaces it;
a phone's keyboard comes up on a tap, and the canvas keeps its size while it is open), the attribute points and the stats they give.
A phone held upright gets the rotate overlay here too.

## Menus

Opened by the HUD buttons, the keys (the defaults, which [Settings → Keys](screens.md#keys) changes: **I** satchel, **P** character, **B** spells, **J** journal, **L** message log, **H** help,
**F** full screen, **Esc** closes) or the game (a chest, a shop, a person, the world map, an ending without a picture; one with a picture is a story moment,
screens.md). One is open at a time;
the game pauses while it is. The panel's title bar has a line of news (what was just said, for four seconds) and **Close**.

| Screen | Notes |
|---|---|
| Satchel | the figure with nine slots, an 8 × 6 pack, a two-line description that scrolls, Use / Equip / Take off / Drop / Quick bar buttons. Drag a stack to move it, onto the figure to wear it, onto a quick slot to put it on the bar |
| Character | the figure, level and experience, the attribute points (Apply and Reset), stats with the change a point would make, resistances |
| Spells | a list and the chosen spell: Cast, Make ready, Quick bar; drag the icon to a quick slot |
| Journal, message log, help, credits | scrolling text (the credits open after the ending) |
| Settings, saves | save, load (two presses to overwrite), help, sound on/off, music and effects volume ([sound.md](sound.md#volume)), full screen, [keys](screens.md#keys) (desktop), swipe to move and big controls (phone), reload, slot outlines, main menu (two presses; saves first) |
| Shop, container | a scrolling list of rows with Buy / Sell / Take, and Take all; a container closes when its last item is taken |
| Dialogue | the text, then one button per choice |
| World map | the campaign's map across the whole panel, under the title bar, with a marker per known place; tap one to travel |
| Defeat | covers the scene until the way back has opened; only its button (or three seconds) continues |

The detailed icon style (`?icons=hd`) still loads, but there is no longer a setting for it: at 16 pixels a painted icon is
only a blur.

## Fades

The game never jumps from one picture to the next. A fade is presentation only: whatever changes, changes at once (saving and the
rules do not wait), and `ui/fade.js` keeps a copy of the canvas as it was and draws it over the new picture while it goes away.

| Fade | When | Look | Input |
|---|---|---|---|
| black, 360 ms | another level (an exit, the world map, `game.travel`), a loaded save, waking after death, entering the game | down to black, up on the new picture | held |
| cross, 150 ms | a menu opening, closing or giving way to another; the world map's or a shop's picture arriving; the screens before the game | the old picture dissolves | live |
| slow, 350 ms | a story moment opening, turning or closing; the defeat screen | the same | live |
| out, 180 ms | Settings → Main menu, after saving | down to black, then the page leaves | held |

While input is held, keys, taps, swipes, the sticks and the scene do nothing, and a press begun just before does not tap or drop.
A save being loaded keeps the old picture until everything is restored, then fades through black. A cross fade never replaces a black one, so what opens on
arrival opens under it. A change of layout drops the fade. Changes inside one screen (dialogue nodes, shop tabs) do not fade.

The game loop fades whenever `menus.screenKey()` changes, so a new menu needs nothing; one that shows a second picture later (it
was still loading) says so with `look()`, a string that changes with it. Level changes cut from the `level` event.

## Feedback

What happens is shown (and heard, [sound.md](sound.md)) so the player need not read the log:

| Event | Seen |
|---|---|
| a new level; a quest started, advanced or completed | a banner at the top of the scene for 2 s; over a menu it takes the title's place on two lines, leaving the news line and Close |
| gold gained | `+40` after the HUD's gold counter, which brightens; on a phone, over the hero's head. Gains close together add up |
| damage, from anything | a red flash over the scene (fainter for poison or a burn), the number (it starts just above the full message log, `ui/log-layout.js`, and rises), the health bar rimmed red |

Banners queue, so things that happen together are shown one after another. A banner and the gold cue wait while they could
not be seen (a story moment, the defeat screen, a black fade, travelling, loading): the reward for a quest that ends in a
story shows when the story closes. Loading a save drops what was waiting. A banner takes no press. The game wires the
session's events (`level-up`, `quest`, `gold`, `damage-taken`) to `ui/notices.js` in `core/game.js`; `window.__game2d.notices`
(`banner`, `gained`, `hurting`) is for tests.

## Tests

`window.__stage` (from the start: `kit.regions()`, `screen`, `canvas`) and `window.__game2d.ui` (once the game has started) has `layout`, `scale`, `spec`, `rects()` (the HUD's rectangles), `regions()` (every region of the last
frame, with its `title`), `client(x, y)` (a canvas pixel as a page point), `fade` (the fade running, or null) and `menus` (`kind`, `isOpen()`). `window.__game2d.phase` is `'playing'`, `'loading'`,
`'transition'` (the screen is dark and input is held: wait for `'playing'` before pressing anything) or `'game-over'`. The browser tests
in `tests/browser/` use them to click and drag on the canvas; `tests/engine/ui.test.mjs` covers the layout choice, the scale,
the HUD rectangles, text wrapping and the regions without a browser.

## Error screen

When the game cannot start, `screen.fail(message)` shows the whole message (scrolling, with arrow, Page, Home and End keys).
If the address carries `new`, `slot`, `level` or `scenario`, plain Reload would repeat the failure, so there are two buttons:
**Main menu** (opens the address without those parameters, replacing the failing history entry so Back does not return to it; keeping `seed`, `layout`, `icons`, `debug`, other parameters and the
hash) and **Reload**. Enter and Space (without Ctrl, Alt or Meta) press Main menu then, the first button; without such parameters there is only Reload,
which Enter and Space press. Both buttons fit the 320 x 180 panel on either layout.
