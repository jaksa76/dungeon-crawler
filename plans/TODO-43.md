# TODO-43: Environment: Castle interior

## Design

An engine environment `castle` (`engine/content/environments.js`): a lived-in torchlit hall. Where the catacomb is a dusty bone vault and the cave
is wet rock, the castle is orderly: big, well-dressed ashlar in light warm grey, banners and torches, a chequered stone floor and a timber-beamed
ceiling (`atmosphere.showBackdrop`) lost in a warm brown fog `#17110e` (from 1.2 to 6.0 tiles, the map revealed 5 tiles around the player):
dimmer than outdoors, but warmer and lighter than the catacomb.

- Walls (`engine/content/buildings.js`, ordinary wall slots; all five share one ashlar grid, courses 1/4 tile high and blocks half a tile long in
  running bond, so they sit side by side): `castle-wall` (plain ashlar), `castle-banner` (a narrow red banner on a rod, with a gold border and a
  crowned shield), `castle-tapestry` (a wide woven hanging with a border, rod and tassels, a stag before a tree under a sun), `castle-torch` (a wall torch in an iron ring, with a warm glow on the stone round it) and
  `castle-slit` (a cruciform arrow slit with daylight in it).
- Floor: large chequered flagstones, pale warm grey and darker cool slate, so the floor reads apart from the walls (`floor.png`).
- Ceiling/backdrop: timber tie beams every tile over planking, dim, fading into the fog (`backdrop.png`).
- Props (`engine/content/props.js`), none duplicating the existing barrel, crate, chest, lamppost or `cave-brazier`: `castle-torch-stand`,
  `castle-standard` (a banner on a pole), `castle-table` (a banquet table laid for a feast), `castle-throne`, `castle-armour` (a suit of armour on
  a stand, with a halberd), `castle-weapon-rack`, `castle-pillar` and `castle-lectern`. Steel, wood, red cloth and gold are kept apart from the
  grey stone, and every prop has a dark outline, so they read in the fog.
- Art is procedural: `tools/castle-art.mjs`, baked at the native 320 x 180 scale to the files `artSlots()` lists, deterministic.
- Shared helpers: the maths, noise, colour, polygon, PNG-writing, prop-shape and prop-baking helpers that `cave-art.mjs` and `catacomb-art.mjs`
  both carried are moved to `tools/lib/art-kit.mjs`, only where identical. Regenerating cave and catacomb gives byte-identical PNGs.
- Sample level: `games/ravensmoor/levels/castle.js` ("Greyhall Keep"), a known world-map stop `greyhall-keep` with an exit back to the map at the start tile, and `view: { maxDepth: 6 }` so the hall's far end shows.
- Props are baked with a check that nothing opaque touches the edge of its box (a prop is cropped there).

## Files

- `engine/content/{environments,buildings,props}.js`, `engine/assets/{environments/castle,walls/castle-*,props/castle-*}/`
- `tools/lib/art-kit.mjs`, `tools/{castle,catacomb,cave}-art.mjs`
- `games/ravensmoor/levels/castle.js`, `games/ravensmoor/campaign.js`, `games/ravensmoor/content/world-map.js`
- `tests/engine/levels.test.mjs`, `tests/ravensmoor/{castle,world-map}.test.mjs`, `tests/browser/map-viewer.browser.mjs`
- `docs/engine/content.md`, `docs/art/rebake.md`, `docs/campaign-guide.md`, `TODO.md`
