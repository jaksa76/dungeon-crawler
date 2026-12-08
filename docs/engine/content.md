# The engine and the campaign

The project works like a tabletop RPG. The **engine** (`engine/`) is the rule books and the creature book: game
mechanics, UI, the common items (and `gold`, the currency), NPCs, monsters, props, buildings and environments, with their art. A **campaign**
(`games/<name>/`) is the setting and the adventure: its maps, levels and story, and anything of its own that the books
do not have. Ravensmoor (`games/ravensmoor/`) is the first campaign.

To write a campaign step by step, from an empty folder to a playable one, follow the [campaign guide](../campaign-guide.md); this page is
the reference it links to.

## What goes where

| In the engine | In a campaign |
| --- | --- |
| Rules: combat, stats from D&D stat blocks, equipment, inventory, loot, behaviours, monster AI, persistence | The title, the save key, the start level, the starting kit, where death sends the hero |
| UI: the HUD, the painted panel, menus, character creation, the defeat screen, icons, font | Levels: maps, legends, placements, exits, journal text |
| Content books (`engine/content/`): items, bestiary, NPCs, props, buildings, environments | Its own creatures, NPCs, items or buildings, and changes to the engine's (`content/`) |
| Their art (`engine/assets/`) | Art for its own content only (`assets/`) |
| Source art for the engine's content (`art/engine/`) | Source art for its own content (`art/ravensmoor/`) |

The test: if a second campaign would want it unchanged, it belongs in the engine. A name, a map, a line of story
belongs in the campaign. The engine never names a campaign's level or place: the defeat screen says
"You will awaken in the village" because Ravensmoor's `respawn.place` is "the village". What killed the hero comes from the death event
(`respawn.defeat` overrides the words).

Imports go one way: the engine never imports from `games/`, `experiments/` or `tools/`, and a campaign imports the
engine only through `engine/index.js`. `tests/engine/boundaries.test.mjs` checks both.

A campaign's text that names a key writes the action, not the key, because the player can change it: a level's journal
says `press {key:attack}` or `({key:quick1})` (action ids are in `engine/core/keybindings.js`). Only journal text is
filled in this way.

## A campaign

```js
// games/ravensmoor/campaign.js
export const campaign = {
  title: 'Ravensmoor', saveKey: 'ravensmoor',
  content,                                  // the campaign's content book (below)
  levels: { village, dungeon: undercrypt }, // level id -> level
  start: 'village',
  respawn: { level: 'village', place: 'the village', message: 'You awaken safely in the village.' },
  startingItems: [{ item: 'health-potion' }, { item: 'mana-potion' }],
  unarmed: { name: 'fists', damage: [1, 3], speed: 600, damageType: 'blunt' }, // bare hands (optional)
  progression: { pointsPerLevel: 2, maxLevel: 10 },  // levels and skill points (optional: progression.md)
  loot: { dropChance: 0.6 },                         // the loot budget rules (optional: progression.md)
  menu: { background: new URL('./assets/title-background.png', import.meta.url).href }, // main menu art: { logo?, background? } (optional: ui.md)
  sounds: { step: [...mp3 URLs] },                   // recorded effects per event, replacing the engine's (optional: sound.md)
  credits: [{ title: 'Music', text: '...' }],        // the campaign's own credits (optional: screens.md)
};
```

The page passes it to the engine together with its canvases: `startGame({ ...campaign, viewCanvas, uiCanvas, frame,
status })`. The level format is described at the top of `engine/core/levels.js`: a level names its environment, maps
its map characters to buildings, and places props, NPCs and creatures by id.

Behaviour is code on the same objects: an item's `use`, an NPC's `interact`, a creature's `onDeath`, a level's
`onEnter`, with `this.state` for what must be saved. See [behaviour.md](behaviour.md).

### World travel

A campaign can provide `worldMap: { image, locations }`, with an image URL and a list of destinations. A 320 × 180
image fills the map screen and is drawn pixel for pixel. The title bar and Close button overlay the top 18 pixels, so keep important map details below that band. Other image sizes are fitted and smoothed.
Ravensmoor's was painted by Codex as pixel art enlarged to blocks (the prompt and the painting are in
`art/ravensmoor/painted/world-map.*`) and reduced to 320 × 180 with `node tools/pixelate.mjs <painting> <out> 320 180`.
Each destination names an `id`, a `name`, its map position as `x` and `y` percentages from the top left,
and its destination `level`. Arrival defaults to that level's start. Set `spawn: { x, z, dir }` for a different
arrival tile, or `travelTime` in milliseconds for a journey that takes time.

Mark a destination with `known: true` to show it from the start. Visiting its level, setting the truthy flag
named in `requires`, or calling `game.discoverLocation(id)` also reveals it and records the discovery in the save.
A level exit with `worldMap: true` opens the map instead of travelling directly to another level. Bots can read
`sim.worldMap()` and use `sim.travelToLocation(id)` while facing a map exit.

## Content books

A book is made with `defineContent(baseUrl, { items, monsters, npcs, props, buildings, environments, icons, damageTypes, materials,
spells, effects, enchantments })`,
where `baseUrl` is the folder that holds its art (doors have none of their own: they show a building):

```
<baseUrl>/monsters/<id>/       front|back|left|right-d0..d3.png, and optionally animation-d0..d3.png
<baseUrl>/npcs/<id>/           one image per prop slot of the view, and portrait.png (`portrait`)
<baseUrl>/props/<id>/          one image per prop slot of the view
<baseUrl>/walls/<id>/          one image per wall slot (a building)
<baseUrl>/environments/<id>/   floor.png, and backdrop-<N|E|S|W>.png for an open sky
<baseUrl>/icons/<image>         icon spritesheets
```

### Art files

`artSlots(kind, entry, view?)`, exported by `engine/index.js`, lists the files an entry's art folder holds:
`[{ file, width, height, required }]`. `kind` is `'npc'`, `'prop'`, `'building'`, `'door'`, `'monster'` or `'environment'`;
`entry` is the merged book's entry (its `w`, `h`, `sideW`, `billboards`, `animations`); `view` is the level's `view` options,
because slot sizes follow the view. `width` and `height` are the pixels the painted image must have at the view's own size, and `native` the same at the game's native scale (the canvas is 320 pixels wide, so half for the default 640 x 360 view; art baked for it, like the forest's, lands 1:1, see [rebake.md](../art/rebake.md)); both are `null` where any
size loads (monster frames, floors, skies, billboard sprites); `required` is false for a file the game does without (a
monster's animation sheet). It lives in `engine/render/art-slots.js`, and `tests/engine/art-slots.test.mjs` holds it to what
`loadSlotImages` requests. The campaign art check uses it ([campaign-checks.md](campaign-checks.md)).

The engine merges its own book with the campaign's (`mergeContent`). A new id adds something: Ravensmoor's snake
(`games/ravensmoor/content/monsters.js`) is a creature the engine does not have, with its art in
`games/ravensmoor/assets/monsters/snake/`. An id the engine already has changes it, field by field, as house rules:
Ravensmoor's torch gets a different description but keeps the engine's icon and stack size. An override keeps the
engine's art unless it names an `art` of its own; the pixel slice (`experiments/pixel-slice/`) uses this to swap in its
own low-resolution art for every building, prop and NPC of the Old Quarter.

### Enchanted Forest

Use `environment: 'forest'` for cool leaf litter, a starry sky, and dark green distance fog. Map solid tiles to
`'forest-thicket'`, `'forest-trees'`, or `'forest-brush'` in the level's legend, and use `'floor'` for paths and clearings. The
solid tiles block steps. Their trees and bushes are transparent sprites rooted inside the tile, so the
ground and more distant trees show through the gaps. Layer solid forest tiles behind the trail edge
for a deeper wood. Place `woodland-fern` and `glowcap-cluster` along the sides of walkable tiles as props.

The forest sample in Ravensmoor is the Elderwood stop on the world map (or opens with `?level=forest`); its trailhead exit leads back to the map. To rebake the forest from its paintings in
`art/engine/painted/forest-*.png`, run `node tools/forest-art.mjs`. The baker projects the ground texture
using the scene camera, keys the trees and bushes, and samples the understory props into their slots. It reuses
the night sky from the first game experiment and blends it into the fog at the horizon. Set
`atmosphere.showBackdrop: true` to draw a configured backdrop behind fogged scenery.

### Cave

Use `environment: 'cave'` for a natural cavern: cold slate rock, a rock ceiling that fades into near-black fog, and a short
sight line (`atmosphere` fog from 0.9 to 4.6 tiles, the map revealed 4 tiles around the player). The rock ceiling is the
backdrop (`showBackdrop`); the walls fill most of the view, so it shows only above a far opening, dim and partly lost in the fog. Map solid tiles to
`'cave-rock'` (rough, damp rock) or `'cave-crystal-rock'` (the same rock with glowing blue crystals that light the wall around
them), and use `'floor'` for passages and chambers. Both are ordinary wall slots, so a corridor reads as continuous rock; use
the crystal rock sparingly, in a few tiles of a chamber. Props, placed against the sides of floor tiles like any other:
`cave-stalagmites` (a pale spire group), `cave-rubble`, `cave-pool` (still black water), `cave-crystals` (a glowing cluster,
the cold light), `cave-brazier` (a burning iron stand, the warm light: place one at an entrance or a junction so the player
sees where to go) and `cave-bones`. A campaign can combine them with its own monsters; nothing else is needed.

The cave sample in Ravensmoor is the Root Hollows stop on the world map (or opens with `?level=cave`); its cave mouth leads
back to the map. All of the cave's art is drawn by `node tools/cave-art.mjs` (no painting is needed): the baker builds the rock
from noise (rounded blocks split by cracks, ledges, damp streaks), projects it onto every wall slot of the view and onto the
floor with the scene camera, bakes the ceiling as the backdrop, and draws the props from simple shapes, all at the native
320 x 180 scale. The rock is posterised to a few tones to sit beside the other art, and its finest detail fades with distance.
Edit the colours and shapes in the script and run it again (about 40 seconds; the output is the same every time).

### Catacomb

Use `environment: 'catacomb'` for burial vaults: man-made, regular and old, where the cave is natural rock. The stone is warm dusty
ochre-grey, laid in courses, with ivory bone and the flicker of candles; the vault overhead is the backdrop (`showBackdrop`), lost
in a warm near-black fog (`atmosphere` from 1.0 to 5.0 tiles, the map revealed 4 tiles around the player). Map solid tiles to
`'catacomb-wall'` (plain dressed stone), `'catacomb-niches'` (a wall stacked with bone-lined niches: skulls, long bones, mixed
heaps, empty and sealed ones) or `'catacomb-crypt'` (an arched recess with a sarcophagus in it, one to a tile), and use `'floor'`
(worn flagstones) for passages and chambers. The three walls share one brick grid, so they sit side by side without a seam; use
the niches along the passages and the crypts sparingly, at the ends of them. Props, placed against the sides of floor tiles like
any other: `catacomb-sarcophagus` (closed), `catacomb-sarcophagus-open` (the lid broken and the bones disturbed),
`catacomb-candelabrum` and `catacomb-candles` (the warm light: place one where the player should look), `catacomb-skulls`,
`catacomb-bones`, `catacomb-urn` and `catacomb-altar`.

The catacomb sample in Ravensmoor is the Bone Vaults stop on the world map (or opens with `?level=catacomb`); the stair at its start
leads back to the map. All of its art is drawn by `node tools/catacomb-art.mjs` (no painting is needed), the same way as the cave's:
the baker lays courses of brick and the niche grid, projects them onto every wall slot and the floor with the scene camera, bakes
the vault as the backdrop, and draws the props from shapes with a few tones, all at the native 320 x 180 scale. Edges are hard
and detail finer than a pixel is averaged away, not blurred. Edit the colours and shapes in the script and run it again (a few
seconds; the output is the same every time).

### Castle

Use `environment: 'castle'` for a torchlit castle interior: orderly, dressed and lived in, where the catacomb is a dusty vault. The stone is
large light warm-grey ashlar (courses a quarter of a tile high, blocks half a tile long); the timber-beamed ceiling overhead is the backdrop
(`showBackdrop`), lost in a warm brown fog (`atmosphere` from 1.2 to 6.0 tiles, the map revealed 5 tiles around the player): dimmer than
outdoors, but warmer and lighter than the catacomb. Map solid tiles to `'castle-wall'` (plain ashlar), `'castle-banner'` (a narrow red
banner with a gold border and a crowned shield, hanging on a rod), `'castle-tapestry'` (a wide woven hanging with a border, rod and tassels, showing a stag
before a tree under a gold sun), `'castle-torch'` (a burning wall torch that lights the stone
round it) or `'castle-slit'` (a cruciform arrow slit with daylight in it), and use `'floor'` (a chequerboard of pale and dark flagstones) for halls
and passages. The five walls share one ashlar grid, so they sit side by side without a seam; a banner, tapestry, torch or slit fills a tile's whole
face, one to a tile, so alternate them with plain wall. Props, placed against the sides of floor tiles like any other: `castle-torch-stand`
(an iron tripod with a burning cresset, the light to place where the player should look), `castle-standard` (a banner on a pole),
`castle-table` (a banquet table laid with a roast, bread and goblets), `castle-throne`, `castle-armour` (a suit of plate on a stand, with a
halberd), `castle-weapon-rack`, `castle-pillar` (a fluted column) and `castle-lectern` (an open ledger). Steel, wood, red cloth and gold are kept
apart from the grey stone, and every prop has a dark outline, so they stay readable in the fog. A prop wider than 0.76 tile (camera-relative, see
[2d-compositing](2d-compositing.md)) gets only the far and near anchors, not the side walls, so the table is 0.76 wide. The sample level sets
`view: { maxDepth: 6 }`, as the village and market do, so the whole hall shows: the default depth of 3 loses the far wall in a hall-sized room.

The castle sample in Ravensmoor is the Greyhall Keep stop on the world map (or opens with `?level=castle`); the gatehouse at its start leads
back to the map. All of its art is drawn by `node tools/castle-art.mjs` (no painting is needed), the same way as the cave's and the catacomb's:
the baker lays the ashlar, banner, tapestry, torch and slit, projects them onto every wall slot and the floor with the scene camera, bakes the
timber ceiling as the backdrop, and draws the props from shapes with a few tones, all at the native 320 x 180 scale. The three bakers share
`tools/lib/art-kit.mjs` (noise, colours, shapes, the PNG writer and the prop reducer). Edit the colours and shapes in the script and run it again
(a few seconds; the output is the same every time).

### Sewer

Use `environment: 'sewer'` for old brick sewers: damp, murky and green-black, where the castle is dry and orderly. The walls are red-brown
brick, small and irregular (courses 0.085 tile high, bricks about 0.21 long, each course offset at random), with green moss climbing from the
foot, slime streaks and flecks of saltpetre; the brick barrel vault overhead, with stone ribs, is the backdrop (`showBackdrop`), lost in a
green-black murk (`atmosphere` from 1.0 to 5.2 tiles, the map revealed 4 tiles around the player). Map solid tiles to `'sewer-wall'` (plain brick),
`'sewer-outflow'` (a round culvert mouth with a rusty flange and bars, and a wet green stain running down from it), `'sewer-grate'` (an arched side
tunnel closed by rusty bars) or `'sewer-ladder'` (an iron ladder bolted to the wall), and use `'floor'` for tunnels: it is wet olive-grey paving
with a channel of dark green-brown water down the middle of the tile you stand in (a tunnel one tile wide shows it from wall to wall; in a wide
room it runs only ahead of you). The four walls share one brick bond, so they sit side by side without a seam; an outflow, grate or ladder fills a
tile's whole face, one to a tile, so alternate them with plain wall. Props, placed against the sides of floor tiles like any other: `sewer-drain`
(an iron drain cover, flat on the floor), `sewer-pipe` (a broken pipe, weeping), `sewer-sludge` (a flat pool of green slime), `sewer-valve` (a
rusted valve wheel on a standpipe), `sewer-gate` (a standing iron gate with a bent bar), `sewer-debris` (a stove-in crate, planks and rope),
`sewer-lantern` (a candle lantern hung from a post, the light to place where the player should look) and `sewer-nest` (rags, straw and bones). Rust
orange, iron blue-grey and slime green are kept apart from the brick and paving, and every prop has a dark outline, so they stay readable in the murk.
The sample level sets `view: { maxDepth: 6 }`, as the castle does, so the tunnels show to their far end.

The sewer sample in Ravensmoor is the Muckwater Outfall stop on the world map (or opens with `?level=sewer`); the ladder at the foot of the shaft
at its start leads back to the map. All of its art is drawn by `node tools/sewer-art.mjs` (no painting is needed), the same way as the castle's:
the baker lays the brick, outflow, grate and ladder, projects them onto every wall slot and the floor with the scene camera, bakes the brick
vault as the backdrop, and draws the props from shapes with a few tones, all at the native 320 x 180 scale, using `tools/lib/art-kit.mjs`. Edit the
colours and shapes in the script and run it again (a few seconds; the output is the same every time).

### Predefined NPCs

The engine supplies `guard`, `villager`, `hooded`, `blacksmith`, `herbalist`, `peddler` and `healer`.
Place one in a level's `entities` with its NPC id, floor coordinates and the side of the tile it stands against.
The placement can supply its own name and dialogue or shop behavior.

```js
{ npc: 'herbalist', name: 'Mara', x: 2, z: 1, side: 'N', behavior: { type: 'talk', dialogue: maraDialogue } }
```

The blacksmith, herbalist, peddler and healer share the source sheet at `art/engine/painted/townsfolk.png`.
Run `node tools/townsfolk-art.mjs` to rebake their scene sprites and dialogue portraits from the sheet.

### Custom items and their icons

A campaign's items use the same format as the engine's (`engine/content/items.js`). Their `icon` names a picture
from the engine's atlas of 144 icons or from one of the campaign's own icon spritesheets:

```js
// games/ravensmoor/content/icons.js
export const icons = {
  ravensmoor: { image: 'ravensmoor.png', tile: 16, icons: ['raven-amulet'] },
};
// games/ravensmoor/content/items.js
'raven-amulet': { name: 'Raven amulet', type: 'armour', slot: 'amulet', bonus: { defence: 1 }, icon: 'raven-amulet',
  description: '…' },
```

A sheet is a PNG in the book's `icons/` folder: a grid of square tiles `tile` pixels across, read left to right and
top to bottom in the order of `icons`, on a transparent background. Tiles of 32 pixels or less are pixel art and are
drawn crisp at whole multiples of their size, like the engine's 16-pixel icons. A sheet may add
`detailed: { image, tile }`, a painted version in the same order for the player's "detailed" icon style; without it
the pixel sheet is used in both styles. An icon with the same id as one in the engine's atlas replaces it.

The icons are painted by Codex the same way as the engine's (see [icons.md](icons.md#making-or-changing-icons)), with
`--campaign <name>` on every `tools/icon-sheets.mjs` command: the list is `art/<name>/icons/sheets.json`, the cut
icons go to `art/<name>/icons/png/`, and `pack` writes the campaign's sheet, `games/<name>/assets/icons/<name>.png`,
16-pixel tiles in the order of `sheets.json` (which the content book's `icons` list repeats). Attach the engine's
`engine/assets/icons/atlas.png` to the Codex run as the style reference, so the campaign's icons match the engine's.

Weapons and armour come in families made of materials (`iron-mace`, `steel-mail`), and damage types and resistances
are the campaign's: see [equipment.md](equipment.md).

Creatures are D&D 5e stat blocks (`cr`, `hp`, `ac`, `dmg`) from which `engine/rules/stats.js` derives the game
stats, so a campaign writes a new monster the way a dungeon master would.

## Art tools

The tools under `tools/` work on both books at once (`tools/content.mjs`): `monster-art.mjs`,
`monster-animation-art.mjs`, `dungeon-art.mjs`, `cave-art.mjs`, `catacomb-art.mjs`, `castle-art.mjs`, `sewer-art.mjs` and `studio2d.mjs` write each piece of art to the folder of the book
that owns it. `cave-art.mjs`, `catacomb-art.mjs`, `castle-art.mjs` and `sewer-art.mjs` paint nothing: they draw the whole cave, catacomb, castle and sewer from noise and shapes (see [Cave](#cave), [Catacomb](#catacomb), [Castle](#castle), [Sewer](#sewer)); the helpers they share are in `tools/lib/art-kit.mjs`. The studio paints what the Ravensmoor Old Quarter shows, into the engine's folders.

## Not yet

- The tools know one campaign, Ravensmoor.
