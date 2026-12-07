# TODO-69: Show a long engine error message in full on the error screen

## Design

The error screen (`fail()` in `engine/ui/title-screen.js`) drew the message with `kit.paragraph(..., { max: 8 })`, silently
dropping every line after the eighth. It now draws the whole message inside a `kit.scroll('fail', ...)` area, the same area
the credits and help screens use, so wheel and drag scroll it and a slim bar shows there is more. Keys: arrows, Page Up/Down,
Home and End, through a small shared `scrollKeyStep()` in `engine/ui/canvas.js` (pure, unit tested). Text keeps its size;
a long unbroken token is already cut by character by `wrapText`. The box is 304 x 120 (the screen is the 320 x 180 panel on
both layouts), the Reload button moves to y 152 so it is never covered or scrolled away. TODO-70 adds a second button on the
same row, which has room.

## Files

- `engine/ui/canvas.js`, `engine/ui/title-screen.js`
- `tests/engine/ui.test.mjs`, `tests/browser/scenario.browser.mjs` (a refused scenario: scroll with keys and wheel; a short message does not scroll)
- `docs/engine/ui.md`, `TODO.md`
