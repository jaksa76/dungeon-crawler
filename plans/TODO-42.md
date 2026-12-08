# TODO-42: Environment: Catacomb

## Design

An engine environment `catacomb` (`engine/content/environments.js`): man-made, regular and old. Where the cave is cold natural rock, the catacomb is
dressed stone laid in courses, warm dusty ochre-grey, with ivory bone and the warm flicker of candles. Like the cave it shows a vaulted-stone
backdrop (`atmosphere.showBackdrop`) lost in a warm near-black fog `#0b0806` (fog from 1.0 to 5.0 tiles, the map revealed 4 tiles around the player).
Light is carried by the props (candles), not by an engine light.

- Walls (`engine/content/buildings.js`, ordinary wall slots, so a passage reads as continuous masonry; all three share one brick grid, so they sit side by side):
  `catacomb-wall` (plain dressed stone), `catacomb-niches` (stacked bone-lined niches: skulls, long bones, mixed heaps, empty and sealed ones) and
  `catacomb-crypt` (an arched recess with a sarcophagus in it).
- Floor: worn flagstones in running bond, with dust and cracks (`floor.png`).
- Ceiling/backdrop: low vaulted stone, courses with transverse ribs fading into the fog (`backdrop.png`).
- Props (`engine/content/props.js`): `catacomb-sarcophagus`, `catacomb-sarcophagus-open`, `catacomb-candelabrum`, `catacomb-candles`,
  `catacomb-skulls`, `catacomb-bones`, `catacomb-urn`, `catacomb-altar`.
- Art is procedural: `tools/catacomb-art.mjs` (hard-edged brick, niche and flagstone structure with a few posterised tones, projected onto each wall
  slot, the floor and the ceiling; supersampled only where the detail is smaller than a pixel; props drawn from shapes with a few tones and reduced
  to every slot), baked at the native 320 x 180 scale to the files `artSlots()` lists. No image generator is available here, so nothing is painted.
  The small noise helpers are copied from `tools/cave-art.mjs` (it is not touched, so the cave art stays byte-identical).
- Sample level: `games/ravensmoor/levels/catacomb.js` ("Bone Vaults"), a known world-map stop `bone-vaults` in the north-east hills with a
  stair exit back to the map at the start tile.

## Files

- `engine/content/{environments,buildings,props}.js`, `engine/assets/{environments/catacomb,walls/catacomb-*,props/catacomb-*}/`, `tools/catacomb-art.mjs`
- `games/ravensmoor/levels/catacomb.js`, `games/ravensmoor/campaign.js`, `games/ravensmoor/content/world-map.js`
- `tests/engine/levels.test.mjs`, `tests/ravensmoor/{catacomb,world-map}.test.mjs`, `tests/browser/map-viewer.browser.mjs`
- `docs/engine/content.md`, `docs/art/rebake.md`, `docs/campaign-guide.md`, `TODO.md`
