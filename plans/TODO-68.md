# TODO-68: Give the forest level an entry point

## Design

The forest is a showcase of the engine's forest kit, not part of the main quest, so the least invasive link is the world map:
a new location `elderwood` (level `forest`, `known: true`, at 14% / 80% over the existing picture, in the painted western
woods; no repainting) in `games/ravensmoor/content/world-map.js`. The forest level gains an exit at its start tile facing
south (`worldMap: true`), so the player turns round at the trailhead and steps forward to reach the map and leave.
Travel lands on the level's start, as before. The main quest, the walkthrough milestones and saves are untouched (the map
only gains a destination; saved discoveries are by location id).

Design call (easy to change): the location is known from the start. To hide it until the player hears of it, replace
`known: true` with `requires: '<flag>'`.

## Files

- `games/ravensmoor/content/world-map.js`, `games/ravensmoor/levels/forest.js`
- `tests/ravensmoor/validation.test.mjs` (the map check now expects no problems), `tests/ravensmoor/world-map.test.mjs`
- `docs/campaign-guide.md`, `TODO.md`
