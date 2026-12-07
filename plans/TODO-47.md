# TODO-47: Campaign developer guide

## Summary

One guide, `docs/campaign-guide.md`, that takes a campaign designer from an empty folder to a playable, validated
campaign. It links to the engine docs instead of repeating them. The guide is built by following it: a small campaign
(Hollowmere) is written from the guide's own steps in a scratch folder and played in a browser.

## Design

- Structure: the shortest playable campaign (page, campaign file, one level, no art of your own) -> levels (map, legend,
  entities, doors, monsters, traps, exits, triggers) -> content books and art (when you need one) -> NPCs and dialogue ->
  quests and flags -> shops -> world map -> sound -> saving -> playing with bots -> validating the campaign.
- Findings from the code, not the docs: the engine ships only a few items (no gold, weapons or armour come from
  Ravensmoor), so a campaign defines `gold` if it wants gold piles; a campaign needs no content book to start.
- Validation: the engine already throws on unknown ids in a level (`resolveLevel`). The rest is left to the campaign:
  dialogue targets, flags set but never read, ids in data the engine does not look at, unreachable tiles and levels,
  missing art. The checks run on loaded objects (`resolveLevel` output and the merged books) so generated content is
  covered. The code that decides dialogue lines and sets flags is closures, so the checks run those with a recording
  stand-in for `game`.
- A small reusable helper, `tests/campaign-checks.mjs` (problems as lists of strings), applied to Ravensmoor by
  `tests/ravensmoor/validation.test.mjs`. It is a test helper, not engine API (the engine boundary tests stay as they are).
- Link the guide from `README.md` and `docs/engine/content.md`.

## Files to Change

- `docs/campaign-guide.md` (new), `README.md`, `docs/engine/content.md`.
- `tests/campaign-checks.mjs` (new), `tests/ravensmoor/validation.test.mjs` (new).

## Testing

- Build Hollowmere from the guide in a scratch folder; load it in the browser (screenshot), walk it with a bot, run the
  checks on it, and break it on purpose to see each check fire.
- Run the checks on Ravensmoor; `node --test tests/engine/*.test.mjs tests/ravensmoor/*.test.mjs`.

## Risks / Edge Cases

- A check that guesses (flags read only behind a condition the stand-in cannot satisfy) must say so in the guide.
