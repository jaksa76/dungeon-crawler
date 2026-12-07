# TODO-41: Environment: Cave

## Design

An engine environment `cave` (`engine/content/environments.js`): cold slate rock, dark and close. Like the forest it shows a backdrop
behind fogged walls (`atmosphere.showBackdrop`), here a rock ceiling seen in perspective, dim and partly lost in the fog colour
`#07090f` (it shows only above a far opening: the walls fill the rest of the view); fog starts at 0.9 tiles and is complete at 4.6 (the dungeon's is 0.55 / 3.2, the forest's 1.3 / 6), and the map is
revealed 4 tiles around the player. Light is carried by the props (warm torch fire, cold blue crystals), not by an engine light.

- Walls (`engine/content/buildings.js`, ordinary wall slots, so a passage reads as continuous rock): `cave-rock` and
  `cave-crystal-rock` (the same rock with glowing crystals and their glow).
- Floor: rubble, gravel and damp patches, projected with the scene camera (`floor.png`).
- Ceiling/backdrop: `backdrop.png`, one image for every direction.
- Props (`engine/content/props.js`): `cave-stalagmites`, `cave-rubble`, `cave-pool`, `cave-crystals`, `cave-brazier`, `cave-bones`.
- Art is all procedural: `tools/cave-art.mjs` (noise-based relief lit from the upper left, posterised to a few tones, detail faded with distance, projected onto each wall slot, floor
  and ceiling; props drawn from shapes and reduced to every slot), baked at the native 320 x 180 scale like the forest.
  No image generator is available here (ComfyUI is on the Windows machine), so nothing is painted.
- Sample level: `games/ravensmoor/levels/cave.js` ("Root Hollows", 15 x 15), reached from the world map (a known stop,
  `root-hollows`, next to Elderwood) with a cave-mouth exit back to the map at the start tile.

## Files

- `engine/content/{environments,buildings,props}.js`, `engine/assets/{environments/cave,walls/cave-*,props/cave-*}/`, `tools/cave-art.mjs`
- `games/ravensmoor/levels/cave.js`, `games/ravensmoor/campaign.js`, `games/ravensmoor/content/world-map.js`
- `tests/engine/levels.test.mjs`, `tests/ravensmoor/{cave,world-map}.test.mjs`, `tests/browser/map-viewer.browser.mjs`
- `docs/engine/content.md`, `docs/campaign-guide.md`, `TODO.md`
