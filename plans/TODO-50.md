# TODO-50: Scenario builder from checkpoints

## Summary

A scenario can start from a TODO-49 checkpoint (`from: '<milestone id>'`) with a few changes on top (level, place, hero level,
gold, items, removed items, flags), and the result is checked against rules the campaign supplies. Usable from tests, bots
(`tools/play.mjs --scenario`) and the browser (`?scenario=<name>` or JSON, dev only).

## Design

- Format: the existing scenario object (docs/engine/bots.md) plus `from`, `gold`, `remove`, `hero.level`; `level` now also
  moves a hero loaded from a save to another level.
- Changes go through the live game API on top of the loaded save (`createSimulation`), not by editing save JSON, so the engine's
  own guarantees hold (pack space, wearable gear, floor tiles).
- Rules: `rules = [{ id, name, check(sim) -> string | string[] | nothing }]` exported from the campaign's `scenarios.js`.
  `createScenario` (engine/sim/scenario.js) resolves `from` through a `checkpoint(id, { campaign, seed })` function, builds the
  state once, runs the rules and throws a `ScenarioError` naming each broken rule. Ravensmoor's: quest stage vs flag, Raven Seal in
  one place (unopened reliquary counts; none once returned), reliquary opens only after the warden dies, warden's key in one place.
- Checkpoint sources: files (`loadCheckpoint`, Node, used by play.mjs) or in memory (`checkpointsFrom(milestones)`: plays the
  walkthrough up to the milestone, ~0.1 s; tests and the browser). For this the walkthrough runner and the tactics moved from
  tools/bots/ to engine/sim/ (playthrough.js, tactics.js; no node imports), because campaigns may not import tools/.
- Browser: `startGame` reads `?scenario=`; only then it imports engine/sim/scenario.js and the campaign's `devTools()`
  (`dev.js`: scenarios, rules, milestones), builds the save, and starts the game from it as a non-persistent game (like `?level=`).
- Replaces: `undercrypt`, `undercrypt-geared`, `undercrypt-unarmed` (now from checkpoints). `start` and `snake-duel` stay (no
  overlap). New `warden-fight`.

## Testing

tests/engine/scenario.test.mjs, tests/ravensmoor/scenarios.test.mjs (rules hold on every checkpoint; each inconsistent change is
refused naming its rule), tests/browser/scenario.browser.mjs.
