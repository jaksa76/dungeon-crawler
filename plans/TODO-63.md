# TODO-63 — Announce a level gained when content gives experience

Content gets the hero as `game.hero`, and `hero.gain(xp)` levelled it up without a `level-up` event, message, banner or jingle; only kills (`reward` in session.js) announced it.

## Design

- One path for every xp gain: `hero.gain(amount, { silent })` (rules/combat.js) calls `hero.onGain({ amount, levels, level, points })`. The session sets that hook. It says "You gain N experience.", raises `xp`, and when levels came raises one `level-up` (one message and event for a batch of levels, with the skill points).
- Kills now just call `hero.gain(actor.xp)`; messages and event order are unchanged.
- Quiet while a save loads (`restoring`, as gold and quests are) and for a scenario's `hero.xp`/`hero.level` (`{ silent: true }` in sim/simulation.js). A save's `xp` is restored without `gain`.
- No new content API: `game.hero.gain` is the documented way, and quest rewards use it.
- Tests: tests/engine/progression.test.mjs (content xp with and without a level, multi-level, zero, scenario and load silent; the existing kill test covers kills). Docs: progression.md, behaviour.md.
