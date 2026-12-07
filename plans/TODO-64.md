# TODO-64: Find dialogues that are only reached from an `interact` method

## Design

The checks already run campaign code against a recording stand-in for `game` (flags, quests). The stand-in now also has
`game.talk(npc, dialogue)`, which records the dialogue. `dialoguesOf(loaded)` collects talk-behaviour dialogues from the
data, then explores every `interact`, `onDeath`, `onCreate`, trigger, level hook, item `use` and quest function, and the
code inside each dialogue found (a choice `effect` may start another). A dialogue recorded this way is checked like any
other, so a broken target or an unset flag in it is reported with the entity it came from. No declaration is needed and
the `extra` argument is gone from the checks. Limit: the stand-in must reach the `game.talk` call (documented).

## Files

- `tests/campaign-checks.mjs`, `tests/ravensmoor/validation.test.mjs` (no more by-hand stranger; new generated-campaign test)
- `docs/campaign-guide.md` (validation section, limits)
