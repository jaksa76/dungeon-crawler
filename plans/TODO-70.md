# TODO-70: Make the error screen's Reload not repeat a bad URL parameter

## Design

`fail()` in `engine/ui/title-screen.js` offered only Reload, which reloads the same address, so a bad `?scenario=` or `?level=`
fails again. The URL parameters that start the game somewhere specific are `new`, `slot`, `level` and `scenario` (the same four
Settings -> Main menu already removed); `seed`, `layout`, `icons`, `debug` do not bypass the menu and stay.

- New pure `mainMenuUrl(href)` in `engine/ui/main-menu-url.js` (unit tested over many addresses); `leaveForMainMenu()` in
  `engine/core/game.js` now uses it too.
- When the address changes after cleaning, the screen shows **Main menu** (primary, x 52) and **Reload** (x 168), both 100 x 20 at
  y 152, inside the 320 x 180 panel on both layouts. Otherwise only the centred Reload, as before.
- Keys: Enter or Space (not held) press the primary button (Main menu when shown, else Reload); scroll keys unchanged.
  Escape does nothing (the screen has no back).

## Files

- `engine/ui/main-menu-url.js`, `engine/ui/title-screen.js`, `engine/core/game.js`
- `tests/engine/ui.test.mjs`, `tests/browser/scenario.browser.mjs`
- `docs/engine/ui.md`, `TODO.md`
