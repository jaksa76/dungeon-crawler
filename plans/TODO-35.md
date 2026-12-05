# TODO-35 — Level transitions

## Summary

The player should get a short fade when changing level, opening the world map or switching screens, so the game never
jumps from one scene to the next.

Everything is on one canvas, so the fade is purely presentational: copy the canvas as it is (the picture being left),
let the state change at once as it does today, and draw the copy over the new picture while it goes away. Nothing in the
session, saving or the simulation changes, and nothing waits for a fade (except leaving for the main menu).

| Kind | Look | Time | Input | Used for |
|---|---|---|---|---|
| `black` | old picture down to black, then the new one up from black | 360 ms | held | another level, a loaded save, waking after death, entering the game |
| `cross` | old picture dissolves into the new one | 150 ms | live | menu panels, the screens before the game |
| `slow` | the same, longer | 350 ms | live | story moments (and their pages), the defeat screen |
| `out` | down to black, then leave | 180 ms | held | Settings -> Main menu |

### Every screen change

| Change | Where | Fade |
|---|---|---|
| Walking through an exit | `travel` -> `level` event | black |
| World map travel (with or without `travelTime`) | same | black |
| Content `game.travel` (also to a spot on the same level) | same | black |
| Waking after death | same | black |
| Loading a save, same level | `loadGame`: the old picture is held from the start | hold, then black |
| Loading a save on another level | `loadGame`: the old picture is held from the `level` event until everything is restored | hold, then black |
| Entering the game (new, continue, load, `?level=`) | end of `runGame` | black |
| Open, close or swap a menu (satchel, character, spells, journal, log, settings, saves, help, shop, container, dialogue, text, world map) | `menus.screenKey()` changes, seen by the game loop | cross |
| The world map's or a shop keeper's picture arriving after the screen opened | same key | cross |
| Story moment opening, page or text part turning, closing; its picture arriving | same key | slow |
| Defeat screen appearing | same key | slow |
| Main menu, saves list, character creation, loading, error | `stage.show(fn)` | cross |
| Title background or logo arriving | title screen | cross |
| Settings -> Main menu | `leaveForMainMenu` (saves first, then fades, then navigates) | out |

Not covered: the rotate overlay (DOM), Reload without cache and the browser's own page loads (the new page fades in),
changes inside one screen (dialogue nodes, shop tabs, portraits arriving), doors, and steps and turns (they have their
own motion).

### Behaviour during a fade

- **Input**: during `black`, `hold` and `out`, keys, taps, swipes, the sticks, scene clicks and the quick bar do
  nothing (`stage.fade.dark`), and a press begun before does not tap, hold or drop when disabled (a stick is still
  released). Cross fades block nothing: the new screen is live from its first frame.
- **Test and bot hooks**: `__game2d.phase` is `'transition'` while dark, so `'playing'` still means input works.
  `__game2d.ui.fade` is the kind of fade running, or null. The simulation has no screen and is unaffected.
- **Saving**: unchanged. The state is already complete when the fade starts, so autosave and `save()` are not held.
- **Sound**: unchanged (the door sound and the music crossfade already happen on the `level` event).
- **Monsters**: unchanged; the arrival grace (3.5 s) is far longer than the fade.
- A black fade is not replaced by a cross fade (a story or a map closing on arrival happens under it).
- A change of canvas size (layout) drops the fade.
- Reduced motion: fades are not motion, so they stay.

## Files to Change

- `engine/ui/fade.js` (new): `createFade(canvas, { clock, makeCanvas })` with `cut`, `hold`, `out`, `draw`, `clear`,
  `kind`, `dark`.
- `engine/ui/stage.js`: owns `fade`; cuts on `show(fn)`, draws it, gates pointer input, clears on `pageshow` from the
  back/forward cache.
- `engine/ui/title-screen.js`: cross fade when the campaign's pictures arrive.
- `engine/ui/input.js`: no tap, hold or drop while disabled.
- `engine/ui/menus.js`: `screenKey()`; `engine/ui/story-screen.js`, `world-map.js`, `shop-screen.js`: `look()`.
- `engine/core/game.js`: cut on `level`, `loadGame`, entering the game and menu changes; hold input; `phase`.
- Docs: `docs/engine/ui.md`, `docs/engine/screens.md`.
- Tests: `tests/engine/fade.test.mjs`, `tests/browser/transitions.browser.mjs`; browser tests that act as soon as
  `__game2d` exists wait for `phase === 'playing'`.

## Implementation Steps

1. Write `fade.js` and its unit tests.
2. Wire it into the stage and the title screens.
3. Add the screen keys; wire the game.
4. Update tests and docs; verify with mid-fade screenshots in both layouts.

## Testing

- Unit: alpha over time for each kind, `dark`, precedence, hold then black, size change.
- Browser (desktop and phone): walking through an exit and world map travel go dark, input is ignored meanwhile, then
  play resumes; menus cross fade without holding input; loading a save fades; leaving for the main menu fades.

## Risks / Edge Cases

- The `level` event must start the black fade at once, not on the next frame, or a key could act in between.
- A fade's clock starts at its first drawn frame, so a slow first frame does not swallow it. In a hidden tab it
  therefore waits until the tab is shown.
- A level with a very short `monsterGraceMs` could let a creature act while the screen is still dark.
