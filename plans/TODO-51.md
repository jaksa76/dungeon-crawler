# TODO-51: Map viewer

## Summary

Any level of a campaign as a top-down map, drawn from the level the engine resolves, with ids on hover; a click on a floor tile
starts the game there through TODO-50's `?scenario=`. Dev-only, in the browser. Design and usage: docs/engine/map-viewer.md.

## Design

- `engine/dev/level-map.js` (no DOM): `levelMap`/`campaignMaps` turn `resolveLevel`'s result into tiles (wall, floor, door) and things
  (entities, doors, monsters, traps, triggers, exits, start) with ids and detail lines; `hoverInfo`, `startScenario`, direction
  helpers. A level that fails to resolve becomes an entry with `error`, so the others still show.
- `engine/dev/map-viewer.js`: canvas page (level picker, start-from checkpoint, layer toggles, legends, zoom/fit, tooltip). Exported as
  `mapViewer({ campaign, play })` from engine/index.js, loaded lazily; a campaign adds a page (`games/ravensmoor/map.html`).
- A click asks the engine's `scenarioSave` first and shows its refusal on the page (creature on the tile, broken rule); walls and
  doorways are refused without it. Only then it navigates to the game page with the scenario.
- Not a validator; saves nothing; the game page never loads it.

## Testing

tests/engine/level-map.test.mjs, tests/browser/map-viewer.browser.mjs (hover ids, layers, wall/door/creature clicks, click-to-start from a
new game and a checkpoint, a broken level, the game page not loading the viewer).
