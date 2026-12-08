# TODO-44: Environment: Sewer

## Design

An engine environment `sewer` (`engine/content/environments.js`): old brick sewers. Where the catacomb is a dry stone vault, the castle orderly
ashlar and the cave wet rock, the sewer is small red-brown brick under a brick barrel vault, damp and green-black. `atmosphere.showBackdrop` shows
the vault, lost in a murky fog `#070d09` (from 1.0 to 5.2 tiles, the map revealed 4 tiles around the player).

- Walls (`engine/content/buildings.js`, ordinary wall slots; all four share one brick bond, courses 0.085 tile high, bricks about 0.21 long, each
  course offset at random, so they sit side by side): `sewer-wall` (plain brick with moss climbing from the foot, slime streaks and saltpetre),
  `sewer-outflow` (a round culvert mouth with a rusty flange, bars and a wet green stain running down), `sewer-grate` (an arched side tunnel with
  voussoirs and rusty bars, black behind them) and `sewer-ladder` (an iron ladder bolted to the wall).
- Floor: wet olive-grey setts in running bond with damp patches, and down the middle of the tile you stand in a channel of dark green-brown water
  between two worn curbs. The floor is one picture of the ground ahead, so the channel runs ahead of the camera: right in a one-wide tunnel.
- Ceiling/backdrop: a brick barrel vault, courses running along it and closing in over the top, a stone rib every tile, moss at the springing
  and drip stains (`backdrop.png`).
- Props (`engine/content/props.js`), none duplicating the barrel, crate, chest, lamppost or the cave, catacomb and castle ones: `sewer-drain`,
  `sewer-pipe`, `sewer-sludge`, `sewer-valve`, `sewer-gate`, `sewer-debris`, `sewer-lantern`, `sewer-nest`. Rust orange, blue-grey iron and slime
  green are kept apart from brick and paving, and every prop has a dark outline, so they read in the murk. No creatures.
- Art is procedural: `tools/sewer-art.mjs`, baked at the native 320 x 180 scale to the files `artSlots()` lists, deterministic. It reuses
  `tools/lib/art-kit.mjs`; `column` and `disc`, which the castle script carried and the sewer needs too, move there (castle output unchanged).
  Regenerating cave, catacomb and castle gives byte-identical PNGs.
- Sample level: `games/ravensmoor/levels/sewer.js` ("Muckwater Outfall"), a known world-map stop `muckwater-outfall` with an exit back to the map
  at the foot of the shaft, and `view: { maxDepth: 6 }` for the long tunnels.
- Props are baked with the check that nothing opaque touches the edge of its box.

## Files

- `engine/content/{environments,buildings,props}.js`, `engine/assets/{environments/sewer,walls/sewer-*,props/sewer-*}/`
- `tools/lib/art-kit.mjs`, `tools/{sewer,castle}-art.mjs`
- `games/ravensmoor/levels/sewer.js`, `games/ravensmoor/campaign.js`, `games/ravensmoor/content/world-map.js`
- `tests/engine/levels.test.mjs`, `tests/ravensmoor/{sewer,world-map}.test.mjs`, `tests/browser/map-viewer.browser.mjs`
- `docs/engine/content.md`, `docs/art/rebake.md`, `docs/campaign-guide.md`, `TODO.md`
