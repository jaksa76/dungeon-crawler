# TODO-61 — Play sound effects on a level that has no sound property

`effect()` in `engine/ui/sound.js` returned when the current level had no `sound`, and `core/game.js` created no sound system at all when no level in the game had one (so Settings had no sound controls either).

## Design

- Effects (steps, doors, blows, pickups, gold, jingles, the Settings Effects preview) are the game's, not a level's. `effect()` now only checks mute, tab presence and a running context.
- A level's `sound` stays what it was: music (track or notes), wind and creature sounds. Without it: no music, no wind, no creature sounds (`update()` still returns early); footsteps are the engine's samples or the campaign's `sounds`.
- `core/game.js` always calls `createSound` (null only without Web Audio), so the Settings sound controls exist in every game. No per-campaign opt-out: the player's mute is the off switch.
- Test: tests/engine/sound.test.mjs (effects on a level without `sound`, still muted when muted). Docs: docs/engine/sound.md, docs/campaign-guide.md section 8.
