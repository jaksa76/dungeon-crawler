# TODO-60 — Keep the hero's floating damage numbers clear of the message log

Numbers over the hero (damage taken, a heal, a blow that missed) started at 80% of the scene's height, which is inside the log's four lines at the bottom of the view, so they were hidden or collided with the text. Gold `+N` is a HUD cue, not a floater, and numbers over monsters sit at 35% of the creature's height, so only the hero's three are affected.

## Design

- New `engine/ui/log-layout.js` holds the log's constants (`LOG_LINES`, `LOG_PAD`) and two pure functions: `logTop(viewH, fontH)` (top of the full log) and `heroFloatY` (the number's start: its bottom 2 px above the full log, room for both outlines). `core/game.js` draws the log and spawns the hero's numbers from the same constants, so they cannot drift.
- The number rises 14 px from there, ending near y 117 (outline included) of the 180 px view, below the banner (to y 18) and the status labels top-left. The view is the same 320x180 on desktop (320x240 screen) and phone (400x180), so one placement serves both. Whole pixel rows, per docs/engine/ui.md.
- Test: tests/engine/log-layout.test.mjs (clear of the log, below the banner).
