# TODO-39: Credits screen

## Summary

A credits screen reached from the main menu and after the ending. The campaign supplies its own credits; the engine
adds its own.

## Design

- A campaign gives `credits: [{ title, text }]` (the shape of its `help`). The engine's credits are data in
  `engine/ui/credits.js`, always shown after the campaign's: a campaign adds to them and cannot replace them.
- Content is only what the repository records: the `CREDITS.md` files (CC0 sounds and music), the font's public-domain
  notice, and the art docs (AI image generation). No personal names: the repository publishes none as a credit.
- Main menu: a fourth button, **Credits**. Its screen has the other title screens' panel, a scrolling list and Back;
  Escape, Enter and Space go back, Up and Down scroll.
- After the ending: the credits are owed, and open as a menu over the scene (the 320 x 180 panel) once nothing else is
  up, so whatever replaces or follows the ending cannot lose them. Up and Down scroll; Close or Escape returns to play.
  Loading a save drops them.
- Both fade like other screens (`stage.show`, `menus.screenKey`). No new key binding.

## Files to Change

- `engine/ui/credits.js` (new): engine credits, `creditEntries`, drawing, the in-game screen.
- `engine/ui/title-screen.js`: the button and the screen.
- `engine/ui/menus.js`: the screen, and the credits owed after an ending.
- `engine/core/game.js`: the `credits` option, the main menu choice, credits after the ending.
- `games/ravensmoor/campaign.js`: its credits.
- Docs: `docs/engine/screens.md`, `content.md`, `behaviour.md`, `ui.md`, `persistence.md`, `docs/art/rebake.md`, the
  `CREDITS.md` files.

## Testing

- `tests/engine/credits.test.mjs`: order, a campaign without credits, every engine sound author is credited.
- `tests/ravensmoor/campaign.test.mjs`: every music author is credited.
- `tests/browser/credits.browser.mjs`: main menu and back, after the ending, both layouts, screenshots.

## Risks / Edge Cases

- Four main menu buttons and a tall logo must fit 180 pixels.
- The Enter that turns the last story page must not also close the credits.
