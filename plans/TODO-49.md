# TODO-49: Whole-campaign bot with checkpoint saves

## Summary

A scripted bot plays Ravensmoor's main quest from a new game to the ending inside the normal `node --test` run. The campaign
declares milestones; the bot writes a checkpoint save at each; a failure names the milestone.

## Design

- Milestones live in `games/<campaign>/milestones.js` (like `scenarios.js`, not imported by `campaign.js`, so the browser does
  not load it): `{ id, name, reached(sim), play(sim, p) }`. `reached` is the condition, `play` the route from the previous one.
- The bot is `tools/bots/walkthrough.mjs` (with the other bots, built on `tactics.mjs` and the existing sim API: `walkTo`-style
  pathing, `face`, `interact`, `takeAll`, `use`, `choose`). `playMilestones` runs on one simulation with `respawn: true`; a death
  re-runs the milestone's `play` (a player tries again), up to 8 deaths. Fixed seed 1.
- Finding: a level-1 hero cannot fight through the Undercrypt (the crypt kills the fighter bot every time). Creatures step once a
  1.1 s and wind up 0.9 s, so the bot outruns most and fights by hit and run (swing when one arrives, step back before the blow).
  It also spends skill points. No engine change.
- Checkpoints: `.checkpoints/<campaign>/<id>.json` = `{ milestone, fingerprint, seed, save }`, generated and git-ignored.
  The fingerprint hashes engine/, tools/bots/ and the campaign folder's code/data (not art); `loadCheckpoint` rebuilds all
  when missing or stale. `node tools/play.mjs checkpoints` builds them. The test always plays the whole campaign (that is the
  check) and writes to a temp dir.
- Failure: `MilestoneError` ("Milestone 5 of 9 not reached: "has the warden's key" (id). <why>" plus level, tile, hero level,
  hp and the last message).

## Files

`tools/bots/walkthrough.mjs`, `games/ravensmoor/milestones.js`, `tools/play.mjs`, `tests/ravensmoor/walkthrough.test.mjs`,
`.gitignore`, `docs/engine/bots.md`, `docs/campaign-guide.md`.

## Testing

Full run reaches the ending; checkpoint per milestone loadable via `scenario.save`; stale checkpoint rebuilt; a broken
campaign (empty lockbox) fails naming `has-warden-key`. Manually: rename the seal-returned flag, empty the lockbox, give the
warded gate another key.
