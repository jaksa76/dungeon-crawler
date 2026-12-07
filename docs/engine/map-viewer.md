# Map viewer

A dev tool for campaign designers: every level of a campaign as a top-down map, so a level (hand-written or generated) can be
checked without walking it. Ravensmoor's is `games/ravensmoor/map.html`; `?level=dungeon` opens a level (the picker lists every
level of the campaign, also those reached only by a URL). It is not part of the game: the game page never loads it, and it never saves.

## What it shows

- Tiles: walls (coloured by building, with a legend) and floor, scaled to fit the window (scroll and the zoom buttons for big levels).
- Layers, each switched on or off: props and NPCs (a bar on the side they stand against), doors (a square), traps (a triangle),
  triggers (a diamond, a bar for a `faceSide` one), exits (an arrow), monsters (a disc with its facing) and the start.
  Triggers that name no tile (`flagSet`) are counted in the line above the map.
- Hover: the title (`(x, z) floor` or `wall: <building>`), then each thing on the tile with its `id` (or `(none; ...)` when the
  placement has none), its kind, side or facing, door state and key, trap damage, trigger kind, exit target.
- A level that does not resolve (a level of the campaign that `resolveLevel` rejects) does not stop the viewer: the picker lists it
  as "does not load: <error>" and selecting it shows the full message.
- Doorways are their own tile kind (`(x, z) door`, hidden ones too): the hero cannot stand in one.
- Click on a floor tile: the game starts there (`<game page>?scenario={"level":..,"at":{x,z,dir}}`, the hero facing the first
  open way). "Start from" chooses a new game or a milestone checkpoint (`from`, [bots.md](bots.md#scenarios-from-checkpoints));
  the checkpoint list is the campaign's `devTools().milestones`. A wall or a doorway is refused on the page ("The game cannot start at ..."), and so is any tile the engine's own scenario loader
  refuses (a creature stands there, a rule the campaign's `devTools` defines is broken): the click first runs `scenarioSave`, the
  same code the game page runs, and shows its message instead of navigating to a game that fails.

## How a campaign adds it

```html
<script type="module">
  import { mapViewer } from '../../engine/index.js';
  import { campaign } from './campaign.js';
  mapViewer({ campaign, play: './index.html' });
</script>
```

`play` is the game page. Clicking a tile needs the campaign's `devTools` (as `?scenario=` does); without them the map still draws.

## How it works

`engine/dev/level-map.js` (no DOM) turns what `resolveLevel` returns into `{ tiles, things, unplaced, counts }` (`levelMap`,
`campaignMaps`) plus the hover text (`hoverInfo`) and the scenario of a click (`startScenario`); `engine/dev/map-viewer.js` draws
it on a canvas. Because it reads resolved levels, a level a campaign builds in code is drawn like any other. It does not
validate: problems are for the checks in `campaignChecks()` ([campaign-checks.md](campaign-checks.md)).

Tests: `tests/engine/level-map.test.mjs`, `tests/browser/map-viewer.browser.mjs`.
