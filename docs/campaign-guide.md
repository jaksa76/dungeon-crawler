# Writing a campaign

This guide takes you from an empty folder to a campaign you can play, test with bots and validate. The campaign built
here, **Hollowmere**, is small on purpose: two levels, a quest, a shop, a world map. Every file shown was written from
these steps and played in a browser; the commands were run. Ravensmoor (`games/ravensmoor/`) is the full example:
whenever a step says "like Ravensmoor", open the file named.

The engine and the campaign divide the work as described in [engine/content.md](engine/content.md): the engine is the
rules, the screens and the books of ready-made things (items, monsters, NPCs, props, buildings, environments, with their
art); a campaign is the setting, the maps and the story, and anything of its own. This guide does not repeat the engine's
docs. It says what to write and links to the page that explains it.

- [1. The shortest campaign](#1-the-shortest-campaign)
- [2. Levels](#2-levels)
- [3. Content and art](#3-content-and-art)
- [4. NPCs and dialogue](#4-npcs-and-dialogue)
- [5. Quests and flags](#5-quests-and-flags)
- [6. Shops](#6-shops)
- [7. The world map](#7-the-world-map)
- [8. Sound](#8-sound)
- [9. Saving](#9-saving)
- [10. Playing without a screen](#10-playing-without-a-screen)
- [Validating a campaign](#validating-a-campaign)
- [What the engine does not do yet](#what-the-engine-does-not-do-yet)

## 1. The shortest campaign

A campaign is a folder under `games/` with a page, a campaign file and its levels. It needs no art and no content book
of its own: the engine's books already hold buildings, NPCs, props and monsters to build a level from.

```
games/hollow/
  index.html        the page: one canvas, and the call to startGame
  campaign.js       what the game is: title, levels, start
  levels/
    crossroads.js   one level
```

The page passes the campaign to the engine together with its canvas, and nothing else. Imports go one way: a campaign
imports from `engine/index.js` only (`tests/engine/boundaries.test.mjs` checks it).

```html
<!-- games/hollow/index.html -->
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, viewport-fit=cover">
  <title>Hollowmere</title>
  <style>
    html, body { margin: 0; height: 100%; background: #08060c; color: #b8aecb; font: 13px/1.4 monospace; }
    body { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; }
  </style>
</head>
<body>
  <canvas id="game"></canvas>
  <div id="status">Loading…</div>
  <script type="module">
    import { startGame } from '../../engine/index.js';
    import { campaign } from './campaign.js';
    startGame({ ...campaign, canvas: document.getElementById('game'), status: document.getElementById('status') })
      .catch(e => { document.getElementById('status').textContent = 'Error: ' + e.message; console.error(e); });
  </script>
</body>
</html>
```

This page works on a desktop. For a phone held sideways, start from `games/ravensmoor/index.html` instead: its extra CSS
and `keyHelp` line are what lay the canvas out on a phone ([engine/mobile-ui.md](engine/mobile-ui.md)).

```js
// games/hollow/campaign.js
import { crossroads } from './levels/crossroads.js';

export const campaign = {
  title: 'Hollowmere',
  saveKey: 'hollowmere',          // the key the game's saves live under in the browser: unique per campaign
  levels: { crossroads },         // level id -> level
  start: 'crossroads',            // the level a new game begins on
};
```

```js
// games/hollow/levels/crossroads.js
export const crossroads = {
  name: 'The Hollowmere crossroads',
  journal: 'Walk around the crossroads and talk to the guard.',
  environment: 'town',
  legend: { '.': 'floor', '#': 'stone-wall' },
  tiles: [
    '#####',
    '#...#',
    '#...#',
    '#...#',
    '#####',
  ],
  start: { x: 2, z: 3, dir: 0 },
  entities: [
    { npc: 'guard', name: 'a guard', x: 2, z: 1, side: 'N',
      behavior: { type: 'examine', text: 'The guard nods and says nothing.' } },
  ],
};
```

Serve the repository root with any static server and open the page. The page uses ES modules, so it must come over
`http`, not `file://`:

```
python3 -m http.server 8000
# open http://localhost:8000/games/hollow/?level=crossroads
```

`?level=crossroads` skips the main menu and plays that level without saving, which is how you test a level. Without it
the page opens on the main menu: New game, choose a name, begin. Other parameters: `?new` starts afresh, `?seed=7`
makes chance repeatable (combat, loot), `?slot=` picks a save slot ([engine/persistence.md](engine/persistence.md)).
`?scenario=<name>` (works wherever the campaign defines `devTools`) starts from one of your `scenarios.js` (see section 10). To look at a level without walking it, give the campaign a map page
([engine/map-viewer.md](engine/map-viewer.md)): every level as a top-down map with the ids of what stands on each tile.

You should see the walls of a small square, a night sky and the guard standing against the far wall. Walk with W, A, S, D
and the arrows, Space uses what you face ([engine/interaction.md](engine/interaction.md)).

The rest of the guide grows this folder. Every step keeps the game playable.

## 2. Levels

A level is a plain object. The format is written at the top of `engine/core/levels.js`; `resolveLevel` checks a level
when the game loads and throws a message that names the level and the mistake (an unknown building, a map character
missing from the legend, a creature on a wall, two things on one side of a tile). A mistake in a level therefore shows
up as an error on the page, in the console, or in any test that loads the campaign.

- **`environment`** is the ground and the sky: `town`, `dungeon`, `forest`, `cave`, `catacomb`, `castle` or `sewer`.
- **`legend` and `tiles`** draw the map. Each character in `tiles` is `'floor'` or a building from the book; `x` grows
  east, `z` grows south, and a `dir` of 0, 1, 2, 3 is north, east, south, west. Enclose the floor with walls, as every
  Ravensmoor level does: [validation](#validating-a-campaign) reports floor on the edge of the map.
- **`start`** is `{ x, z, dir }`, on a floor tile.
- **`entities`** are props and NPCs. Each stands against one side (`N`, `E`, `S`, `W`) of a floor tile; a tile side
  holds at most one. Nothing blocks a tile: the player can stand on the tile of an NPC and sees it only while facing its
  side.
- **`doors`**, **`monsters`**, **`traps`**, **`exits`** and **`triggers`** are below.

The engine's own ids are in its content books. List what you can place:

```
node --input-type=module -e "import { engineContent } from './engine/index.js'; for (const kind of ['npcs', 'props', 'buildings', 'environments', 'doors', 'monsters', 'items']) console.log(kind + ':', Object.keys(engineContent[kind]).join(' '))"
```

At the time of writing this lists seven NPCs, thirty-eight props, twenty-five buildings (walls, house doors, shop fronts, forest
trees, cave rock, catacomb masonry, castle ashlar, sewer brick), seven environments, two doors (`iron-door`, `secret-door`), eleven monsters and ten items (among them `gold`). A level's `legend`
uses the buildings, and an environment must match its buildings: `town` goes with `house-*`, `shop-*` and `stone-wall`,
`dungeon` with `dungeon-stone` and `dungeon-door`, `forest` with `forest-*` ([engine/content.md](engine/content.md#enchanted-forest)), `cave` with `cave-rock` and
`cave-crystal-rock` ([engine/content.md](engine/content.md#cave)), `catacomb` with `catacomb-wall`, `catacomb-niches` and `catacomb-crypt` ([engine/content.md](engine/content.md#catacomb)), `castle` with `castle-wall`, `castle-banner`, `castle-tapestry`, `castle-torch` and `castle-slit` ([engine/content.md](engine/content.md#castle)), `sewer` with `sewer-wall`, `sewer-outflow`, `sewer-grate` and `sewer-ladder` ([engine/content.md](engine/content.md#sewer)).

Replace `levels/crossroads.js` with a version that has exits, and add a second level, the cellar, with doors, monsters,
a trap and a trigger:

```js
// games/hollow/levels/crossroads.js
export const crossroads = {
  name: 'The Hollowmere crossroads',
  shortName: 'Crossroads',
  journal: 'The warden by the lamp post knows about the rats. The cellar door is on the west side. Press {key:interact} to use what you face.',
  environment: 'town',
  legend: { '.': 'floor', '#': 'stone-wall', H: 'house-a', D: 'house-door' },
  tiles: [
    '#HHH#',
    'D...D',
    'H...H',
    '#H#H#',
  ],
  start: { x: 2, z: 2, dir: 0 },
  exits: [
    { x: 1, z: 1, dir: 3, to: 'cellar', message: 'The cellar door. Step forward to go down.' },
    { x: 3, z: 1, dir: 1, worldMap: true, message: 'The east road. Step forward to see the map.' },
  ],
  entities: [
    { npc: 'guard', id: 'warden', name: 'the warden', x: 2, z: 1, side: 'N',
      behavior: { type: 'examine', text: 'The warden nods.' } },
    { id: 'start-chest', prop: 'chest', name: 'a chest', x: 3, z: 2, side: 'E', behavior: { type: 'open', title: 'Chest',
      text: 'Someone left supplies for the cellar.', contents: [{ item: 'key' }, { item: 'health-potion' }] } },
  ],
};
```

```js
// games/hollow/levels/cellar.js
export const cellar = {
  name: 'The Hollowmere cellar',
  shortName: 'Cellar',
  journal: 'Rats, and something larger. The grate at the far end takes the iron key from the chest upstairs.',
  environment: 'dungeon',
  legend: { '.': 'floor', '#': 'dungeon-stone', E: 'dungeon-door' },
  tiles: [
    '#######',
    'E.....#',
    '#.###.#',
    '#.#...#',
    '#.#####',
    '#.....#',
    '#######',
  ],
  start: { x: 1, z: 1, dir: 2 },
  exits: [{ x: 1, z: 1, dir: 3, to: 'crossroads', spawn: { x: 1, z: 1, dir: 1 }, message: 'The stairs up. Step forward to leave.' }],
  doors: [{ door: 'iron-door', id: 'grate', name: 'the iron grate', x: 5, z: 2, state: { locked: true } }],
  monsters: [
    { monster: 'rat', id: 'rat-1', x: 3, z: 1, dir: 1 },
    { monster: 'rat', id: 'rat-2', x: 3, z: 5, dir: 2 },
    { monster: 'kobold', id: 'rat-king', x: 4, z: 3, dir: 3 },
  ],
  traps: [{ x: 5, z: 5, name: 'dart trap', damage: 6, hint: 'Small holes line the wall.' }],
  entities: [
    { id: 'hoard', prop: 'chest', name: 'a dusty chest', x: 3, z: 3, side: 'W', behavior: { type: 'open', title: 'Dusty chest',
      text: 'A few forgotten things.', contents: [{ item: 'torch' }] } },
  ],
  triggers: [
    { on: 'enterTile', x: 1, z: 1, effect(game) { game.say('The air is cold and smells of damp.'); } },
  ],
};
```

```js
// games/hollow/campaign.js: add the level
import { cellar } from './levels/cellar.js';
// ...
  levels: { crossroads, cellar },
```

What each part does:

- **Exits.** An exit is a floor tile and the direction the player faces: stepping forward there leads to level `to`
  (landing on that level's `start`, or on `spawn`). The tile ahead should be a wall that looks like a way out: the
  `house-door` and `dungeon-door` buildings are made for it, the `D` and `E` in the legends. `message` is shown when the
  player faces it. `{ worldMap: true }` opens the [world map](#7-the-world-map) instead. A cellar exit lands the player
  on the crossroads, one tile from its door, so `spawn.dir` faces them away from it.
- **Doors** stand on floor tiles and show a building when shut. `iron-door` opens for the engine's `key` item when
  `state.locked`; `key: null` on a placement makes a door that only code opens (Ravensmoor's crypt gate, for the Raven
  horn). `secret-door` is a wall until opened. Give a door an `id` so code can find it: `game.find('cellar', 'grate')`
  ([engine/behaviour.md](engine/behaviour.md)).
- **Monsters** come from the bestiary by id. `dir` is where they face; `sight` and `tactics` (patrol, guard, flee) tune
  them ([engine/behaviour.md](engine/behaviour.md#dialogue-and-quests)), and the level's `lootScale` what they leave behind
  ([engine/progression.md](engine/progression.md)). An `id` keeps a creature recognisable when the level is edited.
- **Traps** are hidden damage on a floor tile; using the tile later reveals or disarms one.
- **Containers.** `behavior: { type: 'open', contents: [...] }` makes a chest; `behavior: { type: 'open', loot: { rolls, none, entries: [{ item, weight }] } }` rolls its
  contents ([engine/inventory.md](engine/inventory.md)). An `id` on a container keeps its contents saved by name when
  the level changes.
- **Triggers** run code on `enterTile`, `faceSide` or `flagSet`. Restoring a save does not replay them.
- **Journal text** (`journal`) can name an action instead of a key: `{key:interact}` is filled with the key the player
  chose, here Space by default (`engine/core/keybindings.js` lists the action ids). Only journal text is filled in.
- **`id`s.** Give anything that code, saves or tests refer to an `id` (a chest, a door, a creature, an NPC). Without one
  a thing is known by where it stands, and moving it in the map forgets its saved state.

Reload `?level=crossroads` and walk to the west door and down the stairs. Use the chest, take the key, unlock the grate.

## 3. Content and art

The engine's books are enough to start, and for much longer than you would expect: Ravensmoor's Old Quarter is built
from the engine's buildings and NPCs. When a campaign needs something of its own, it adds a **content book**:

```js
// games/hollow/content/index.js
import { defineContent } from '../../../engine/index.js';

export const content = defineContent(new URL('../assets/', import.meta.url), {
  items: {
    'moon-charm': { name: 'Moon charm', type: 'treasure', icon: 'violet-crystal', value: 15,
      description: 'A silver disc that is always cold.' },
    torch: { description: 'A pitch-soaked torch. The cellar is very dark.' },   // the engine's torch, with a new description
  },
});
```

```js
// games/hollow/campaign.js
import { content } from './content/index.js';
// ...
  content,
```

Now the cellar's chest can hold the new things: in `levels/cellar.js` change the `hoard`'s contents to
`[{ item: 'moon-charm' }, { item: 'gold', qty: 12 }]`.

- A **new id** adds something. An id the engine already has **changes it, field by field** (house rules): the torch keeps
  its icon and stack size and gets a new description. `content` may also be a list of books.
- **Gold.** The engine defines the `gold` item (`currency: true`), so a chest or a creature's loot can hold
  `{ item: 'gold', qty: 12 }` without the campaign defining anything: taken, it goes into the purse. Change its words
  like any engine item (`gold: { description: '...' }`, as Ravensmoor does; the other fields stay). Shop stock cannot
  hold gold (a shop is rejected for it); prices and quest rewards (`game.gainGold`) work on the purse directly.
  Pitfalls: gold is only a purse amount when it is *taken* from a container or pile. `startingItems` and a scenario's
  `items` put `{ item: 'gold' }` into the pack as an ordinary stack; use a scenario's `gold` field or `game.gainGold`
  for the purse. And since the engine always has a currency item, the purse and its Gold line are always shown, even in a
  campaign that never uses gold (a known limit).
- **Item icons** name a picture from the engine's atlas of 144 icons or from a sheet of your own
  ([engine/content.md](engine/content.md#custom-items-and-their-icons), [engine/icons.md](engine/icons.md)). The icon
  ids of the atlas are the keys of `icons` in `engine/assets/icons/atlas.json`; `tests/ravensmoor/campaign.test.mjs` checks
  that every item's icon exists.
- **Items that do things** have a `use(game, stack)` method ([engine/behaviour.md](engine/behaviour.md)); weapons and armour
  come in families made of materials, with damage types, in [engine/equipment.md](engine/equipment.md); spells and
  enchantments in [engine/magic.md](engine/magic.md); creatures are D&D stat blocks (`cr`, `hp`, `ac`, `dmg`); levels and
  loot budgets are tuned with `progression` and `loot` ([engine/progression.md](engine/progression.md)).

### New NPCs, props, monsters and buildings need art

Items need no art file of their own (an icon is enough). Everything the player sees in the scene needs images made for
the engine's view: a folder per entry under `<baseUrl>/npcs/<id>/`, `props/<id>/`, `monsters/<id>/`, `walls/<id>/`,
`environments/<id>/`, with one image per slot of the view (and a 64 x 64 `portrait.png` for a talking NPC). The layout and
the sizes are in [engine/content.md](engine/content.md#content-books) and [engine/2d-compositing.md](engine/2d-compositing.md);
creature animation in [engine/monster-animation.md](engine/monster-animation.md). The art is painted and baked with the
tools in `tools/`, following the project skill `.claude/skills/pixel-art/SKILL.md` (and [art/art-prompts-2d.md](art/art-prompts-2d.md)): the
tools write each piece into the folder of the book that owns it ([engine/content.md](engine/content.md#art-tools)). Ravensmoor
has one of its own creatures (the snake, `games/ravensmoor/assets/monsters/snake/`) as a worked example.

Until the art exists, reuse an engine entry with a new `name` and `behavior`; art is the slowest part of a campaign.
Spelling a campaign's art folder wrong is the likeliest mistake: [validating](#validating-a-campaign) checks it.

## 4. NPCs and dialogue

An NPC or a prop talks when its `behavior` is `{ type: 'talk', dialogue }`. A dialogue is a graph of lines:

```js
// games/hollow/content/dialogues.js
export const wardenDialogue = {
  title: 'The warden',
  start: game => game.flags.get('hollowmere:rats-cleared') ? 'thanks'
    : game.quests.status('rats') ? 'waiting' : game.flags.get('hollowmere:met-warden') ? 'again' : 'greeting',
  nodes: {
    greeting: { text: 'Rats have taken the cellar, and something worse is leading them.', choices: [
      { label: 'I will clear them out.', to: 'waiting', effect: game => game.quests.start('rats') },
      { label: 'Not today.', effect: game => game.flags.set('hollowmere:met-warden', true) },
    ] },
    again: { text: 'Changed your mind?', choices: [{ label: 'I will clear them out.', to: 'waiting', effect: game => game.quests.start('rats') }] },
    waiting: { text: 'The cellar door is west. Take the key from the chest by the wall.' },
    thanks: { text: 'Quiet at last. Take this, and my thanks.' },
  },
};
```

- `start` is a line id, or a function of `game` that returns one: this is how an NPC says something else once the
  player has done something. Make it depend on a flag or a quest stage.
- A choice has a `label`, an optional `when(game)` (hides it), an optional `effect(game)` and an optional `to` (the next
  line). A choice with no `to` closes the conversation (before its effect runs); a line with no choices has only Close.
- A line shows the speaker's 64 x 64 portrait. The engine's `guard`, `villager` and `hooded` have one; a campaign's own NPC
  gives its `portrait` in its book entry, or the placement does ([engine/behaviour.md](engine/behaviour.md#dialogue-and-quests)).
- A placement may have its own `interact(game)` instead of `behavior`, for what data cannot say (Ravensmoor's stranger gives
  an item once, then talks). It calls `game.talk(this, dialogue)`. The
  [checks](#validating-a-campaign) find its dialogue by running the `interact` against their stand-in `game`, which
  records what is passed to `game.talk`. Nothing is declared, but the call must be reachable for the stand-in (a branch
  that needs a specific value is not explored); a talk `behavior` is the simplest.

Use it in `levels/crossroads.js`:

```js
import { wardenDialogue } from '../content/dialogues.js';
// ...
    { npc: 'guard', id: 'warden', name: 'the warden', x: 2, z: 1, side: 'N', behavior: { type: 'talk', dialogue: wardenDialogue } },
```

To see it: `?level=crossroads`, step forward (W) and press Space.

## 5. Quests and flags

**Flags** are the campaign's small saved facts: `game.flags.get(key, fallback)`, `set(key, value)`, `has`, `delete`. A key is
a string, a value anything JSON can hold. Prefix keys with the campaign's name (`hollowmere:met-warden`): nothing stops two
parts of a campaign using the same name for different things. Flags are saved with the game
([engine/persistence.md](engine/persistence.md)).

**Quests** are definitions on the campaign, with a start stage, stages (text or a function of `game`), a completion text and
a reward. The game starts, advances and completes them; their stage is saved and the journal shows them
([engine/behaviour.md](engine/behaviour.md#dialogue-and-quests)).

```js
// games/hollow/content/quests.js
export const quests = {
  rats: {
    title: 'Rats in the cellar',
    start: 'accepted',
    stages: {
      accepted: 'Go down the cellar door on the west side of the crossroads.',
      hunt: 'Find whatever leads the rats, in the far end of the cellar.',
    },
    completed: 'The rats are gone. The warden gave you 25 gold.',   // 'completed' is reserved: never name a stage that
    reward(game) { game.gainGold(25); },
  },
};
```

```js
// games/hollow/campaign.js
import { quests } from './content/quests.js';
// ...
  content, quests,
```

The code that moves a quest lives where the thing happens: a dialogue choice starts it, a trigger advances it, a creature's
death completes it:

```js
// games/hollow/levels/cellar.js
    { monster: 'kobold', id: 'rat-king', x: 4, z: 3, dir: 3,
      onDeath(game) {
        game.flags.set('hollowmere:rats-cleared', true);
        game.quests.complete('rats');
      } },
// ...
  triggers: [
    { on: 'enterTile', x: 1, z: 1, effect(game) { if (game.quests.status('rats') === 'accepted') game.quests.advance('rats', 'hunt'); } },
  ],
```

(Replacing the trigger from step 2.) A quest change shows a banner and plays a jingle by itself
([engine/ui.md](engine/ui.md#feedback)). To finish the story, `game.showEnding({ title, text, image? })`
or `game.showStory({ pages }, done)` ([engine/screens.md](engine/screens.md#story-moments)); the credits follow an ending.

Write down, per quest, which flags and stages exist and who reads them. [Validating](#validating-a-campaign) catches the common
slips: a flag nobody reads, a stage that does not exist.

## 6. Shops

A merchant is a prop or NPC with a `merchant` definition (a title, optional text and picture, and `stock`: item id to
`{ qty, price }`) and either `behavior: { type: 'shop' }` to open the shop on use, or a talk behavior whose choice calls
`game.openShop(id)` ([engine/behaviour.md](engine/behaviour.md#merchants)). Stock and gold are saved. The engine's
`peddler`, `blacksmith`, `herbalist` and `healer` are made for it.

```js
// games/hollow/content/merchants.js
export const pedlar = {
  id: 'pedlar', npc: 'peddler', name: 'a pedlar', x: 3, z: 1, side: 'N',
  behavior: { type: 'shop' },
  merchant: {
    title: 'Pedlar’s pack',
    text: 'Potions and torches.',
    stock: {
      'health-potion': { qty: 5, price: 10 },
      torch: { qty: 3, price: 4 },
    },
  },
};
```

Put `pedlar` in the crossroads' `entities` (`import { pedlar } from '../content/merchants.js';`, then list `pedlar` in
the array). The merchant buys back at half the listed price (or half an item's `value`); `sell: false` on an item keeps it
out of trade. A shop picture (`image`, 120 x 150) is optional and is painted like other art
([pixel-art skill](../.claude/skills/pixel-art/SKILL.md)). Stock with an unknown item id throws when the shop is first
opened, not at load: [validating](#validating-a-campaign) checks every stock list up front.

## 7. The world map

A campaign with `worldMap: { image, locations }` can send the player across a painted map. An exit with `worldMap: true`
opens it; each location names a level and a position on the image as percentages, and may be known from the start
(`known: true`), revealed by visiting its level or by a flag (`requires`), and may take time (`travelTime`).

```js
// games/hollow/content/world-map.js
export const worldMap = {
  image: new URL('../assets/world-map.png', import.meta.url).href,
  locations: [
    { id: 'crossroads', name: 'Crossroads', level: 'crossroads', x: 30, y: 60, known: true, spawn: { x: 3, z: 1, dir: 3 } },
    { id: 'cellar', name: 'Cellar', level: 'cellar', x: 60, y: 40 },
  ],
};
```

```js
// games/hollow/campaign.js
import { worldMap } from './content/world-map.js';
// ...
  content, quests, worldMap,
```

The image is a 320 x 180 PNG, painted with Codex and reduced with `node tools/pixelate.mjs <painting> <out> 320 180`
([engine/content.md](engine/content.md#world-travel)). Copy `games/ravensmoor/assets/world-map.png` to
`games/hollow/assets/world-map.png` to try the step before you paint your own. The map's `spawn` is where the player lands
(default: the level's start), which should be the tile beside the gate they arrive through; the east gate of the
crossroads is the `{ x: 3, z: 1 }` exit, so the player arrives facing back into the town. Bots use `sim.worldMap()` and
`sim.travelToLocation(id)`; `tests/ravensmoor/world-map.test.mjs` is an example.

## 8. Sound

Sound effects and the volume settings need nothing from your levels. A level's `sound` is optional and only adds music and wind (a level without it has none). Without recordings a level can have a synthesised tune and wind:

```js
// in a level
  sound: { music: [57, null, 60, 64, null, 62, 60, null], windTone: 380, windVolume: .06, interval: 1.8 },
```

`music` is MIDI notes (`null` is a rest) played one every `interval` seconds; to use a recording instead, give a looping
mp3 as `track: new URL('../assets/music/crossroads.mp3', import.meta.url).href` (keep tracks with the game, at about
96 kbit/s). The campaign replaces the engine's effects (steps, doors, hits) with `sounds: { step: [urls...] }`. Nothing
plays until the player's first key or touch. Credit every recording in a `CREDITS.md` beside it and in the campaign's
`credits`. Everything is in [engine/sound.md](engine/sound.md) and [engine/screens.md](engine/screens.md#credits);
`tests/ravensmoor/campaign.test.mjs` checks that every track file exists and every music author is credited, which your
[validation](#validating-a-campaign) does for files too.

## 9. Saving

Saving needs nothing from the campaign beyond a unique `saveKey`. The player saves from Settings, into one of `maxSlots`
slots, and loads from the main menu or Settings; the engine saves the hero, pack, quests, flags, every placed thing's `state`,
exploration and the purse ([engine/persistence.md](engine/persistence.md)). What a campaign must do to keep saves working
while it changes:

- Keep **ids stable**: level ids, `id`s on placements, item ids, quest and stage ids. A save names them. A removed level
  makes the save start over; an item renamed keeps `aliases: ['old-id']`.
- Put what must be saved on `this.state` of an instance (plain JSON, defaults on the definition), or in a flag. Anything
  else is rebuilt from the definitions when a game loads ([engine/behaviour.md](engine/behaviour.md#state)).
- Test it: a simulation can take a snapshot and start from it (`sim.snapshot()`, `scenario: { save }`), as
  `tests/ravensmoor/story.test.mjs` does for dialogue flags and the quest.

A hero who dies wakes at `respawn` (`{ level, place, message, defeat }`; `place` names the place on the defeat screen). The
defeat screen says what killed the hero ("The goblin overcame you in the dark.", "The poison overcame you.", "A dart trap
struck you down."); `defeat` words it yourself, as a string or a function of the death event's `source`
(`{ type: 'creature' | 'effect' | 'trap', id, kind, name }`), and the screen adds "You will awaken in <place>.". The function must cope with an undefined `source`; if it throws or answers
with an empty string the engine's words are used. The panel holds four lines: when the cause and the waking line would not fit, the
cause is replaced by "You fell in the dark.", never the place. Names are trimmed and lose trailing punctuation and a leading "The", and
keep their case; a trap's article is chosen by its first letter ("An elf trap"), so set `defeat` where that is wrong. Nothing is saved on
death. The campaign file with everything added so far:

```js
// games/hollow/campaign.js: all together
import { content } from './content/index.js';
import { quests } from './content/quests.js';
import { worldMap } from './content/world-map.js';
import { crossroads } from './levels/crossroads.js';
import { cellar } from './levels/cellar.js';

export const campaign = {
  title: 'Hollowmere', saveKey: 'hollowmere',
  content, quests, worldMap,
  levels: { crossroads, cellar }, start: 'crossroads',
  respawn: { level: 'crossroads', place: 'the crossroads', message: 'You wake by the lamp post.' },
  startingItems: [{ item: 'health-potion' }],
};
```

Other options (all optional) are in [engine/content.md](engine/content.md#a-campaign): `unarmed`, `progression`, `loot`,
`menu`, `sounds`, `credits`, `help`.

## 10. Playing without a screen

The same rules run in Node, so the campaign can be played by tests and bots. `createSimulation({ campaign, scenario })`
([engine/bots.md](engine/bots.md)) gives a hero you can walk, talk with, fight with and snapshot, on a virtual clock.

```js
// tests/hollow.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../engine/index.js';
import { campaign } from '../games/hollow/campaign.js';

test('the warden gives the rat quest, and killing the rat king finishes it and pays', async () => {
  const sim = await createSimulation({ campaign, scenario: { at: { x: 2, z: 1, dir: 0 } } });
  assert.equal(sim.talk().dialogue.title, 'The warden');
  assert.equal(sim.choose(0).ok, true);
  assert.equal(sim.journal()[0].status, 'active');

  sim.travel('cellar', { x: 4, z: 3, dir: 1 });   // beside the rat king: skip the walk
  sim.face(3);
  let blows = 0;
  while (sim.session.world.find('cellar', 'rat-king').state.dead !== true && blows++ < 200) sim.attack('rat-king');
  assert.equal(sim.journal()[0].status, 'completed');
  assert.equal(sim.session.wallet.amount, 25);
  assert.equal(sim.flags.get('hollowmere:rats-cleared'), true);
});
```

Run it with `node --test tests/hollow.test.mjs`. `sim.session` is the whole session for anything the control API does not
cover; reaching into it is fine in a test.

**Scenarios** are named starting points for bots (`games/hollow/scenarios.js`, `export const scenarios = { ... }`):

```js
// games/hollow/scenarios.js
export const scenarios = {
  cellar: { level: 'cellar', items: [{ item: 'health-potion', qty: 2 }] },
};
```

```
node tools/play.mjs --campaign games/hollow/campaign.js --bot fighter --scenario cellar --runs 20 --quiet
```

A scenario can also start from a checkpoint of the whole-campaign bot (below) with a few changes, and the campaign can
say which states a real game never reaches:

```js
export const scenarios = {
  'cellar-geared': { from: 'found-the-key', hero: { level: 3 }, gold: 50, items: [{ item: 'iron-sword' }], equip: ['iron-sword'] },
};
// rules a state must obey; a scenario that breaks one is refused, naming it
export const rules = [
  { id: 'key-in-one-place', name: 'the cellar key is in one place', check: sim => sim.inventory.count('key') > 1 ? 'two keys' : null },
];
```

`from` is a milestone id; the fields are `level`, `at`, `hero.level`, `gold`, `items`, `remove`, `equip`, `flags`
([engine/bots.md](engine/bots.md#scenarios-from-checkpoints)). For the browser, give the campaign
`devTools: () => import('./dev.js')` where `dev.js` re-exports `scenarios`, `rules` and `milestones`; then
`?scenario=cellar-geared` starts the game there (nothing is saved; the page is not otherwise protected). The map viewer
([engine/map-viewer.md](engine/map-viewer.md)) builds these scenarios for you: click a tile.

This plays the cellar twenty times and reports how often the hero wins, how much damage it takes and what it finds. The
example bots are `random-walker`, `explorer`, `fighter` and `caster`; `--bot ./my-bot.mjs` runs one of your own. Use bots for
two things: balance (the numbers change when you change a creature or an item) and *reachability* (an `explorer` run that
never finishes the level, or a quest no bot can complete, says something is blocked).

**Playing the whole campaign.** A scenario starts a bot mid-game; to prove the story can be finished from a new game, declare
its **milestones** in `games/hollow/milestones.js` and let the walkthrough bot play them in order:

```js
// games/hollow/milestones.js
export const milestones = [
  { id: 'accepted-quest', name: 'accepted the rat quest',
    reached: sim => sim.session.quests.status('rats') === 'active',
    play(sim, p) { p.goTo({ x: 2, z: 1 }); sim.face(0); sim.talk(); sim.choose(0); } },
  { id: 'rat-king-dead', name: 'killed the rat king',
    reached: sim => sim.session.api.find('cellar', 'rat-king').state.dead === true,
    play(sim, p) { p.ensureLevel('cellar', { x: 1, z: 1, dir: 1 }); p.kill('rat-king'); } },
];
```

`reached` says how to tell the milestone holds; `play` gets the milestone from the one before. `p` has `goTo`, `useAt`, `loot`, `wear`,
`through`, `kill`, `brawl`, `ensureLevel` and `grow` (listed in [engine/bots.md](engine/bots.md#playing-the-whole-campaign));
find things with `sim.session.api.find(level, id)`, as content's `game.find` does. Add a test that calls `playMilestones` (see `tests/ravensmoor/walkthrough.test.mjs`),
and `node tools/play.mjs checkpoints --campaign games/hollow/campaign.js` to write the saves. A change that breaks progression
fails with the milestone's name ([engine/bots.md](engine/bots.md#playing-the-whole-campaign)).

## Validating a campaign

The engine checks a level when it loads and leaves the rest to the campaign: it does not know that a dialogue line is
unreachable, that a flag is never read, or that an item in a shop's stock does not exist. Check these in tests, and check
the **loaded objects, not the source files**: the levels `resolveLevel` returns and the merged books. Then content a
campaign builds in code (a generated maze, a table of shops) is checked exactly like hand-written content, and the check does
not care how the level was written.

`campaignChecks()`, exported by `engine/index.js`, does this (API: [engine/campaign-checks.md](engine/campaign-checks.md)). It loads
the checks on demand, so a game page never fetches them, and a campaign anywhere imports them like the rest of the engine.
Each check takes the loaded campaign and returns a list of problems as strings, so a test is one line:

```js
// tests/hollow/validation.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { campaign } from '../../games/hollow/campaign.js';
import { campaignChecks } from '../../engine/index.js';

const { loadCampaign, dialogueProblems, flagProblems, idProblems, mapProblems, artProblems } = await campaignChecks();

const loaded = loadCampaign(campaign);   // the merged books, and every level through resolveLevel

test('dialogue targets exist and every line can be reached', () => assert.deepEqual(dialogueProblems(loaded), []));
test('every flag set is read, and every flag read can be set', () => assert.deepEqual(flagProblems(loaded), []));
test('items, levels and quests that are named exist', () => assert.deepEqual(idProblems(loaded), []));
test('every floor tile and every level can be reached', () => assert.deepEqual(mapProblems(loaded), []));
test('every file URL named exists, and what is placed has art in its folder', () => assert.deepEqual(artProblems(loaded), []));
```

```
node --test tests/hollow/validation.test.mjs
```

`checkCampaign(campaign)` runs all five and returns `{ dialogue, flags, ids, map, art }`, one list each, if one call suits you better. In Node the art check reads the real files; in a browser there is no file
system, so `art` is left out of the result unless you pass `{ files }`.

`assert.deepEqual(problems, [])` prints the list when it fails, which is the report. What each check covers, and one
mistake it reports (all of these were made on purpose in Hollowmere and found):

| Check | Looks at | Example problem |
| --- | --- | --- |
| `dialogueProblems` | every dialogue on a talk `behavior` in the loaded levels and books, and every one the code starts with `game.talk` (an `interact`, an effect, a trigger): the `start` (a string, or every line the function can return), every `to`, labels and text, and lines no path reaches | `crossroads: warden: "greeting" -> "greting" is not a line` and `...the line "orphan" can never be reached` |
| `flagProblems` | the flags that dialogue functions, triggers, `onDeath`, `interact`, quest text and rewards, item `use` and the world map's `requires` set or read | `flag "hollowmere:rats-cleared" is set but never read`, `flag "hollowmere:typo" is read but never set` |
| `idProblems` | what the engine does not look up at load: items in containers, loot and shop stock, the starting kit, levels named by exits, `start`, `respawn` and the world map, and quests and stages that code names | `crossroads: pedlar (stock): unknown item "elixer"`, `cellar: exit at 1,1: unknown level "celar"` |
| `mapProblems` | rows of equal length, the start on floor, floor enclosed by walls, every floor tile reachable from the start (doors count as floor), exits on floor facing a wall and landing on floor, every level reachable from the start by exits or the world map | `level "cellar": the floor tile 3,5 cannot be reached from the start` |
| `artProblems` | every `file:` URL in the campaign, its levels and the merged books (icons, portraits, shop pictures, music, backdrops) exists; every placed prop, NPC, building, door, monster and environment has the image files the engine loads for it (`artSlots`, [engine/content.md](engine/content.md#art-files)) in its art folder, at the size of its slot or at the native scale (half, art baked for the 320 x 180 canvas, see [art/rebake.md](art/rebake.md)): a missing required file is named, an optional one (a monster's `animation-d<N>.png`) may be absent, and a PNG of any other size, or a file that is not a PNG, is reported. Monster frames, floors and skies are not size-checked | `campaign.worldMap.image: missing games/hollow/assets/nope.png`, `crossroads: npc "guard" lacks prop-far-d0-l0.png in games/hollow/assets/npcs/guard/`, `crossroads: npc "guard": prop-far-d1-l0.png is 64x39, should be 128x78 (or 64x39 at the native scale)` |

Unknown prop, NPC, monster, building, environment and door ids, a map character missing from the legend, and a creature
or prop on a wall are not in this list because `resolveLevel` already throws on them; `loadCampaign` calls it, so the test
fails with the engine's message.

### How the flag and dialogue checks work, and where they guess

Dialogue `start`s, `when`s and `effect`s, trigger `effect`s and the rest are functions of `game`. The helper runs each one with
a recording stand-in for `game`, once for every combination of answers the game could give (a flag set or not, a quest at
each of its stages or not started, an item carried or not), and notes the flags and quests it touches and, for a `start`,
what it returns. It therefore sees through a flag name held in a variable, which a text search would not. It guesses in two
ways, and says so:

- The stand-in only varies flags, quest stages and whether an item is carried. It never explores a comparison with a
  specific value (`flags.get('gold-paid') >= 50`), the hero's or equipment's properties, or item counts above one; those
  read as zero or "nothing". A flag read or set only behind such a condition, or inside a hand-written helper that walks the
  pack, is missed, and may be reported as "set but never read" or "never set". Check the report by hand, and if it is
  wrong, say so in the test.
- `flags.delete` is not counted as a set or a read.
- A flag set from outside the campaign's code (a scenario's `flags`, a test, a save) is not counted as set.

A dialogue started from code (an `interact` method, a choice's `effect`, a trigger, an item's `use`, a quest's text) is found
too: the checks run that code against the stand-in and take every dialogue passed to `game.talk`, then check it like the
rest (`dialoguesOf(loaded)` lists them). Nothing needs to be declared. Ravensmoor's stranger is found this way; see
`tests/ravensmoor/validation.test.mjs`. Ravensmoor's forest, cave, catacomb, castle and sewer are sample levels reached from the world map (Elderwood, Root Hollows, Bone Vaults, Greyhall Keep, Muckwater Outfall);
before it had a map location `mapProblems` reported it as unreachable, which is what the check is for. A campaign that
expects a problem says so by asserting the exact list in its test (`assert.deepEqual(mapProblems(loaded), [...])`), with a
comment why; an empty list is the goal.

### What the checks do not cover, and what does

- **Ids in code**: `game.find('cellar', 'grate')`, `game.openShop('pedlar')`, `game.spawn('rat', ...)`. A wrong id fails when
  that line runs, so run it: simulations that talk, trade, fight and open the door (section 10) are the test.
- **Balance**: whether a level can be won and what it costs. Bots and scenarios (section 10).
- **That the art looks right**: look at it in the browser. The checks only know the file is there. For an NPC or prop, the
  engine's own tests compare each image's size with its view slot (`tests/engine/content.test.mjs`); do the same for art you
  paint.
- **That the story reads well**: play it.

### Make validation a habit

- Run the checks whenever a level, dialogue or content book changes. They take well under a second.
- Ravensmoor's tests are the pattern: `tests/ravensmoor/campaign.test.mjs` (items, containers, art sizes, sound files and
  credits), `dungeon.test.mjs` (a labyrinth is enclosed and reachable, exits land on floor), `story.test.mjs` and
  `world-map.test.mjs` (dialogue, quests, saves and travel through a simulation), and `validation.test.mjs` (the checks above on
  every level).
- When a check is wrong, change the campaign, not the check; when it cannot know, say so in the test.
- Run everything with `node --test tests/engine/*.test.mjs tests/<campaign>/*.test.mjs`. The browser tests in
  `tests/browser/` need Playwright and a way to serve the repository; they check the engine's screens, so a campaign only
  needs them when it adds its own UI.

## What the engine does not do yet

- A campaign's tools: the art tools (`tools/`) know one campaign, Ravensmoor ([engine/content.md](engine/content.md#not-yet)).
- Quest stages cannot be set by a scenario (`quests` is not a field): start from the checkpoint where the stage holds.
- A dialogue started from code is found only if the stand-in reaches the `game.talk` call: behind a condition it cannot meet (a specific count or value), it is missed, and its flags and targets go unchecked.
