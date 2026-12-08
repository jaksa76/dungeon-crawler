# TODO

Scope: the engine (`engine/`) and the Ravensmoor campaign, the Old Quarter
and the Undercrypt (`games/ravensmoor/`). See docs/engine/content.md for what goes where.

Work through the milestone stories in build order. Each story's description keeps the engine
work ahead of the game work it unlocks. Task markers in descriptions show progress
(`[x]` complete, `[~]` partly done, `[ ]` open).

## Done

- `[x]` Engine: grid movement, levels and exits, atmosphere and fog of war, roaming monsters, defeat and respawn
- `[x]` Engine: character, help, save and load screens; 144-icon atlas
- [x] TODO-1 - M1 — Interaction (Use action, entity behaviours as data, message log)
- [x] TODO-2 - M2 — Items, containers and inventory
- [x] TODO-3 - M2.1 — Equipping items
- [x] TODO-4 - M3 — Character stats and combat
- [x] TODO-5 - M4 — Persistence and game state (docs/engine/persistence.md)
- [x] TODO-6 - M5 — Combat interaction and monster animation
- [x] TODO-7 - M6 — Automated test player (docs/engine/bots.md)
- [x] TODO-12 - M9 — World map and travel
- [x] TODO-13 - M10 — Flags and dialogue
- [x] TODO-14 - M11 — Quests
- [x] TODO-15 - M12 — Economy
- [x] TODO-16 - M13 — Dungeon mechanics (stairs and multi-floor dungeons deferred until a dungeon needs them)
- [x] TODO-17 - M14 — Sound (synthesised in engine/ui/sound.js)
- [x] TODO-18 - M15 — Ending
- [x] TODO-19 - Set the quick bar background
- [x] TODO-20 - Show a plus sign on the hero profile when skill points are available

## Open in finished milestones

- [x] TODO-8 - M7 — Weapons, armour and equipment (docs/engine/equipment.md)
  - [x] Upgrade path: rusty sword → iron mace → steel (smithy, loot from level 3) → mithril (one sword at the smithy, mail in the Undercrypt's knight's strongbox). Mithril is never dropped, enchanted or not.
  - Deferred: rarity, ranged weapons and ammunition, equipment drawn on the hero figure.

- [x] TODO-10 - M8.1 — Magic and status effects (docs/engine/magic.md)
  - [x] Show status effects on the targeted monster (above its head: the creature pointed at, else the nearest within three tiles ahead)

## Polish and content

- [x] TODO-21 - Regenerate the world map as pixel art
  - As a player, I want the world map drawn in the same pixel-art style as the rest of the canvas game. The map screen should be 320x180.

- [x] TODO-22 - Title screen background
  - As a player, I want a painted background behind the title screen and main menu.

- [x] TODO-23 - Main menu button in the settings screen
  - As a player, I want to return to the main menu from Settings.

- [x] TODO-24 - Precisely align UI elements
  - As a player, I want HUD and screen elements aligned to the pixel grid on both layouts (320×240 desktop, 400×180 phone).

- [x] TODO-25 - MP3 soundtrack and sound effects
  - As a player, I want recorded music and sound effects (mp3) instead of the synthesised sounds, per level and per event.

- [x] TODO-26 - Larger movement controls option on mobile
  - As a player on a phone, I want a setting that makes the movement controls slightly larger, overflowing their panel, so they are easier to hit.

- [x] TODO-48 - Pixel art skill for Codex
  - As a campaign designer, I want a project skill (`.claude/skills/pixel-art/`) that tells an agent how to generate pixel art with Codex for this engine, so new art matches the existing style and fits the canvas without trial and error.
  - One main skill with the shared workflow: palette, canvas resolutions (320×240 desktop, 400×180 phone), view slots and sizes, prompting Codex, cleaning up and checking the result (tools/check-pixels.mjs and friends), and where the files go (art/ for sources, assets/ for runtime art, per docs/engine/content.md).
  - Sub-skills per asset type, each with its sizes, views, prompt templates and pitfalls: building facades, NPCs, monsters (directions and animation frames), items and icons. Add more (environments, portraits, story images) as they come up.
  - Self-improving: every art session ends by recording what worked and what failed (prompts, settings, fixes) in a "Lessons learned" section of the sub-skill it used, and promoting lessons that apply to all asset types into the main skill. The skill says this in its own instructions.
  - Start from what is already known: docs/art/ (art-prompts-2d.md, rebake.md), docs/engine/icons.md, docs/ravensmoor/snake.md and the art tools in tools/.

- [x] TODO-27 - Strafe-only buttons with swipe movement on mobile
  - As a player on a phone, I want a setting that shows only the strafe buttons and leaves forward, back and turning to swipes.

- [x] TODO-28 - Full-screen story images with text
  - As a player, I want story moments shown as a full-screen image with text that I advance, triggered by events, dialogue or quests.

- [x] TODO-31 - Increase view distance
  - As a player, I want to see further down streets in villages. Not needed for dungeons.

- [x] TODO-32 - Better shops
  - As a player, I want shops that have depth and show the NPC inside them.

- [x] TODO-33 - Portraits in dialogue
  - As a player, I want to see the portrait of the person I'm talking to in dialogue.

- [x] TODO-34 - The sprite for the loot dropped by monsters is missing

- [x] TODO-29 - More NPCs
  - As a game designer, I want more predefined NPCs to choose from.

## Engine polish

- [x] TODO-52 - Clicking the southern warded gate does not open it
  - In the Undercrypt, take the Iron key from the Warden’s lockbox and stand directly in front of the locked southern warded gate. Clicking the gate fails to open it. Pressing Space from the same position unlocks and opens it.
  - Clicking the gate with the key in the inventory should unlock and open it just as pressing Space does.
  - Note: **Iteration note**
  - Note: The plan covered named doors only. Review found that the secret door, which has no name, hovered as "Use object" once found; the tests only checked it before discovery. Checking every door kind in both states while planning would have caught it.
  - Note: _Posted by microfactory implement-next._

- [x] TODO-53 - Close a container after taking its last item
  - As a player, I want the container window to close automatically when I take its last item, so I can return to exploring.
  - This applies to both Take and Take All. If any items remain, the window stays open. Empty containers can still be opened.

- [x] TODO-35 - Level transitions
  - As a player, I want a short fade (or similar) when I change level, open the world map or switch screens, so the game never jumps from one scene to the next.
  - Note: **Iteration note**
  - Note: "Switch screens" was open to reading; taken as every menu panel, story page, the defeat screen and the title screens, not only level changes and the world map.
  - Note: The plan gated input only where a press starts, and held the old picture only for loads from another level; review found a press begun before a fade still acted, and a same-level load could show restored state over the old scene.
  - Note: Some browser tests acted as soon as `__game2d` existed or after a fixed delay; the input hold broke them. Waiting for `phase === 'playing'` would have been right from the start.
  - Note: _Posted by microfactory implement-next._

- [x] TODO-36 - Audio-visual feedback for game events
  - As a player, I want a sound and a visible cue when I level up, a quest starts, advances or completes, I gain gold and I take damage, so I notice them without reading the message log.
  - Note: **Iteration note**
  - Note: The plan put the over-menu banner across the whole title bar; review found it hid the menu's news line, and the first narrower version clipped the dialogue's first line. Only a screenshot with a message showing beside the banner would have caught it earlier.
  - Note: The plan did not consider events raised during a load; review found a level's onEnter could announce a quest or gold while restoring a save from another level. The load test only reloaded on the same level.
  - Note: "Quest reward gives gold and XP and levels up" was expected as a simultaneous case, but the game API has no way to grant XP: calling `game.hero.gain` from content would raise no `level-up` event.
  - Note: The jingles could only be checked by measuring levels, not heard.
  - Note: _Posted by microfactory implement-next._

- [x] TODO-37 - Music and sound effects volume
  - As a player, I want separate volume settings for music and sound effects, saved between sessions.

- [x] TODO-38 - Key rebinding screen
  - As a player on desktop, I want a screen where I can see and change the key for every action, saved between sessions, with a reset to defaults.
  - Note: **Iteration note**
  - Note: "Every action" was open to reading; taken as game actions only. Escape and the menu, story and title screen keys stay fixed.
  - Note: The plan treated a binding as always present and every row as independent; review found broken text for unbound actions, a "no key" mark that read as the Minus key, hidden magic rows still owning keys, and a page key line that mislabelled keys after one was cleared. Walking each place that names a key through the empty and partly empty states while planning would have caught these.
  - Note: The first inventory of key names missed the hand-written key line in experiments/pixel-slice; searching all pages, not only engine/ and games/, would have found it.
  - Note: _Posted by microfactory implement-next._

- [x] TODO-39 - Credits screen
  - As a player, I want a credits screen reached from the main menu and after the ending. The campaign supplies its own credits; the engine adds its own.
  - Note: **Iteration note**
  - Note: The plan opened the credits from the ending's close callback; review found a text ending lost them when a menu key or a conversation's next line replaced it. Listing what can replace a screen, not only what closes it, would have caught it while planning.
  - Note: The plan did not consider a held key on the way back: Enter leaving the credits repeated onto the main menu's default button.
  - Note: The first calm area given for the title background (20-98% down) was wrong; working it through both canvas crops gives 20-86%.
  - Note: _Posted by microfactory implement-next._

## Campaign authoring

- [x] TODO-47 - Campaign developer guide
  - As a campaign designer, I want one guide (docs/campaign-guide.md) that takes me from an empty folder to a playable campaign: the campaign file, levels, content books and art, NPCs and dialogue, quests and flags, shops, the world map, sound, saving and testing with bots. It links to the engine docs instead of repeating them.
  - Includes advice on validating a campaign (the engine leaves validation to the campaign): run checks on the loaded level and dialogue objects rather than the source files, so generated content is checked too; what to check (dialogue targets, flags set but never read, unknown ids, unreachable tiles, missing art); how to make the checks tests.
  - Note: **Iteration note**
  - Note: The guide was built by following it: a scratch Hollowmere campaign was written from its code blocks, played in a browser and run with the commands it gives. The story asked for checks and a helper only if warranted; `tests/campaign-checks.mjs` and `tests/ravensmoor/validation.test.mjs` were warranted because dialogue and flag code are closures. Beyond the list, an enclosed-floor check was added (floor on the map edge), and `strangerDialogue` in Ravensmoor's quests.js is now exported so the checks can see a dialogue that only an `interact` reaches. Review found the checks crashing on a world-map exit with no world map, treating an empty `to` as a line, counting `flags.delete` as a set and overpromising on art; all fixed or documented in the guide.
  - Note: _Posted by microfactory implement-next._

- [x] TODO-49 - Whole-campaign bot with checkpoint saves
  - As a campaign designer, I want a bot that plays the main quest from a new game to the ending in the test suite, so a change that breaks progression (a key behind its own door, a renamed flag) fails a test.
  - The campaign declares its milestones (e.g. "accepted the seal quest", "has the warden's key", "seal returned"); the bot writes a checkpoint save at each one. Checkpoints are reachable by construction and are rebuilt whenever content changes; a failure names the milestone the bot could not reach.
  - Builds on the M6 bot API (docs/engine/bots.md). Side quests and alternative routes get their own short scripts when they matter.
  - Note: **Iteration note**
  - Note: The story assumed a bot could walk the main quest; a level-1 hero cannot fight through the Undercrypt, so the bot outruns creatures, fights by hit and run, spends skill points and, as a player would, retries a milestone after dying (respawn). The optional gear chests (old chest, knight's mail) were left out of the milestones: their route passes the owlbear and troll.
  - Note: Review found the checkpoint rebuild was not safe for two builds at once and the tests left temp folders; both fixed. Planning with the engine's lethality measured first would have shown the need for hit and run at once.
  - Note: _Posted by microfactory implement-next._

- [x] TODO-50 - Scenario builder from checkpoints
  - As a campaign designer, I want to start a test or a play session from a checkpoint (TODO-49) with a few changes (level, gold, items, flags, position), so I can test a specific situation without replaying everything before it.
  - Generated states are checked against consistency rules a real state always obeys: quest stage matches its flags, a unique item is not in two places, a defeated boss's loot is not still in its container. The campaign supplies the rules.
  - Usable from tests, from bots and in the browser (e.g. a dev-only URL parameter or menu that loads a scenario). Replaces the hand-built setups in games/ravensmoor/scenarios.js where they overlap.
  - Note: **Iteration note**
  - Note: Scenarios take `from` (a milestone id) plus level, place, hero level, gold, items, removed items, `loot` (containers emptied into the pack) and flags, applied through the live game and checked against the campaign's `rules`; `?scenario=` works in the browser for campaigns that define `devTools` (not hidden), plays without saving, and every field is validated because it can come from a URL. The walkthrough runner and tactics moved from tools/bots/ into engine/sim/ because the browser must play checkpoints itself and campaigns may not import tools/. The story's "defeated boss's loot not still in its container" has no literal case in Ravensmoor (the seal is only reachable after the warden dies), so it is covered by "the seal exists until returned and is gone after" plus "the reliquary opens only once the warden is dead". Quest stages cannot be set directly: start from the checkpoint where the stage holds.
  - Note: Review found the quest rule rejected a real state (the stranger gives the horn on first talk, before the offer, so a declined offer has the horn with the quest not started); the rules now follow the stranger's own state, and a test plays the declined offer. Writing each rule down against a play-through of the real game's branches (declined offers, dropped quest items) first would have caught it. Creature-droppable gear is not covered by the one-of-a-kind rule, since a second copy can be real.
  - Note: _Posted by microfactory implement-next._
- [x] TODO-58 - Fix the wrong test paths in the docs
  - They name tests/<name>.test.mjs but the files are in tests/engine/ or tests/ravensmoor/: docs/engine/interaction.md, docs/engine/inventory.md, docs/engine/icons.md, docs/ravensmoor/snake.md and docs/ravensmoor/undercrypt.md.
- [x] TODO-59 - Fix the poison damage message ("The poisoned hurts you for 1.")
  - tickEffects (engine/core/session.js) puts the effect's name, an adjective such as Poisoned, after "The"; the matching "The poisoned fades." has the same fault.
- [x] TODO-60 - Keep the hero's floating damage numbers clear of the message log
  - They start at 80% of the scene's height (engine/core/game.js), where the log is drawn over them, so a number can be hidden or collide with the text.
- [x] TODO-61 - Play sound effects on a level that has no sound property
  - effect() in engine/ui/sound.js returns when the current level has no `sound`, so steps, blows, gold and the quest and level-up jingles are all silent there.
- [x] TODO-62 - Make the defeat screen fit what killed the hero
  - It always says "The creature overcame you in the dark" (engine/ui/menus.js), also after death by poison; the session's death event already carries the source.
- [x] TODO-63 - Announce a level gained when content gives experience
  - Content calling game.hero.gain levels the hero up without a level-up event (only kills raise it, engine/core/session.js), so there is no message, banner or jingle.

- [x] TODO-51 - Map viewer
  - As a campaign designer, I want to see any level as a top-down map, drawn from its loaded definition: tiles, doors, entities, monsters, traps, triggers and exits, with their ids on hover, so I can check a level (hand-written or generated) without walking it.
  - Reads the level object the engine resolves, so it works for any level a campaign produces. Dev-only, in the browser.
  - Clicking a tile can start the game there (with TODO-50's scenario loading, once it exists).
  - Note: **Iteration note**
  - Note: The first version drew a doorway as floor and let a click on it, or on a creature's tile, navigate to a game that failed. Review found it. Doorways are now their own tile kind, and a click first runs the engine's own `scenarioSave` and shows its refusal on the map. A level that fails to resolve is listed in the picker instead of blocking the viewer. Checking what the scenario loader refuses before building the click path would have caught it.
  - Note: _Posted by microfactory implement-next._

- [x] TODO-64 - Find dialogues that are only reached from an `interact` method
  - Ravensmoor's hooded stranger calls game.talk from `interact`, so campaign checks cannot see his dialogue and it has to be passed in by hand (tests/ravensmoor/validation.test.mjs). Register dialogues on the placement or content entry, or have game.talk record them.
- [x] TODO-65 - Move the campaign validation checks into the engine
  - tests/campaign-checks.mjs lives in the repository's tests; a campaign outside it must copy it and change its engine import. Offer it from engine/index.js, if the design stays small.
  - Note: **Iteration note** The checks are now `engine/dev/campaign-checks.js`, offered as `await campaignChecks()` from engine/index.js. The API is async because a static export would make every game page fetch the module; the Node-only file system is `engine/dev/node-files.js` and the art check takes it as `files`. New `checkCampaign(campaign)` groups the problems by check (`art` is omitted outside Node without `{ files }`).
- [x] TODO-66 - Define the gold currency item in the engine
  - Gold in chests and drops needs an item with `currency: true`, which only Ravensmoor defines; every campaign with gold loot has to copy it.
- [x] TODO-67 - List the art slot files an NPC, prop or building needs
  - The art check can only see that a folder has PNGs. A function in the engine that names the slot images (and sizes) an entry needs would allow exact checks, and the engine's content test could use it too.
  - Note: **Iteration note**: the first slot-size check flagged the forest props as half size, but that is a deliberate bake for the 320 x 180 canvas (tools/forest-art.mjs, docs/art/rebake.md); neither this story nor the docs said so. The check now accepts the slot size or the native scale (artSlots' `native`), and the docs say so.
- [x] TODO-68 - Give the forest level an entry point
  - Nothing leads to the Ravensmoor forest level except ?level=forest, so the map check reports it as unreachable (tests/ravensmoor/validation.test.mjs lists it on purpose).
  - Note: Design call: the forest is the world-map location Elderwood, known from the start, with a trailhead exit back to the map at the start tile (turn round, step forward). To gate it, swap `known: true` for `requires: '<flag>'` in games/ravensmoor/content/world-map.js. The journal text mentions how to leave.
- [x] TODO-69 - Show a long engine error message in full on the error screen
  - Note: a multi-line message (for example a refused ?scenario= listing several rules) is cut off at the bottom of the "Something went wrong" box; the page's status line has the whole text.
- [x] TODO-70 - Make the error screen's Reload not repeat a bad URL parameter
  - Note: Reload reloads the same URL, so a bad `?scenario=` (or `?level=`) fails again; offer the main menu (the URL without those parameters) as well.
## Environments

*Each one is an engine environment (walls, floor, props, sky or ceiling) that any campaign can use, at the canvas resolution.*

- [x] TODO-40 - Environment: Enchanted Forest
  - As a campaign designer, I want a forest, with trees, undergrowth, so I can build levels there.

- [x] TODO-41 - Environment: Cave
  - As a campaign designer, I want natural caves, with rough rock walls, stalagmites and water, so I can build levels there.
  - Note: **Iteration note**: the cave's art is procedural (`node tools/cave-art.mjs`, deterministic, about 40 s) because no image generator is available on this machine; it is not painted quality. Known limits: the walls right next to the player (d0 side faces) are stretched and swirly; the crystals are flat arrowheads; the pool is a flat disc; the rock ceiling backdrop shows only above a far opening, dim and banded, because the walls fill the view. Sample level: Root Hollows (`?level=cave`, world-map stop `root-hollows`).

- [x] TODO-42 - Environment: Catacomb
  - As a campaign designer, I want catacombs, with bone-lined niches, sarcophagi and candles, so I can build levels there.
  - Note: **Iteration note**: the catacomb's art is procedural (`node tools/catacomb-art.mjs`, deterministic, a few seconds) because no image generator is available on this machine; it is not painted quality. Known limits: the walls right next to the player (d0 side faces) are stretched; a wall's niche contents are the same from every position (wall art is camera-relative); the candles have only their flames, no glow; the sarcophagi are cool grey marble against the warm stone and fogged pale when far; the floor is close in tone to the walls. Sample level: Bone Vaults (`?level=catacomb`, world-map stop `bone-vaults`).

- [x] TODO-43 - Environment: Castle interior
  - As a campaign designer, I want a castle interior, with dressed stone, banners, tapestries and torches, so I can build levels there.
  - Note: **Iteration note**: the castle's art is procedural (`node tools/castle-art.mjs`, deterministic, a few seconds; shared helpers in `tools/lib/art-kit.mjs`, which the cave and catacomb bakers use too, their output byte-identical) because no image generator is available on this machine; it is not painted quality. Known limits: far arrow slits read as dark slabs in the fog; the armour is a flat steel figure; the torch glow shows tone banding; wall art is camera-relative (a tapestry's scene is the same from every position, like the catacomb niches); the default view `maxDepth` is 3, and the cave and catacomb sample levels still use it, but a hall-sized level wants `view: { maxDepth: 6 }` (the castle sample sets it). Sample level: Greyhall Keep (`?level=castle`, world-map stop `greyhall-keep`).

- [x] TODO-44 - Environment: Sewer
  - As a campaign designer, I want sewers, with brick tunnels, water channels and grates, so I can build levels there.
  - Note: **Iteration note**: the sewer's art is procedural (`node tools/sewer-art.mjs`, deterministic, a few seconds; shared helpers in `tools/lib/art-kit.mjs`, cave, catacomb and castle output byte-identical) because no image generator is available on this machine; it is not painted quality. Known limits: wall art is camera-relative (the saltpetre blooms and the odd dark brick repeat at the same screen spots from every position); the water channel is drawn only in the tile column you stand in, so it runs ahead of you (right in a one-wide tunnel, not in a wide room); the outflow at the d0 side face is only a stray orange sliver at the screen edge (it reads well from d1); only the ladder at the foot of the shaft is an exit, the other ladders are scenery; the pipe and valve are plain rust-orange cylinders; the sample sets `view: { maxDepth: 6 }` for its long tunnels (the default is 3, which the cave and catacomb samples still use). Sample level: Muckwater Outfall (`?level=sewer`, world-map stop `muckwater-outfall`).

- [ ] TODO-71 - Recreate the cave environment and its props as real pixel art
  - Note: The cave (TODO-41) was drawn by a script, `tools/cave-art.mjs` (noise-based relief, lighting and posterising; no image model, no hand painting), and it shows: the walls read as textured boxes, not pixel art; the wall/floor seam is a dead-straight line; the props (stalagmites, rubble, pool, crystals, brazier, bones) look poor. Redraw the walls, floor, ceiling and all six cave props so they match the dungeon's and forest's painted look: hard pixel edges, a small palette, hand-placed detail, and a broken, irregular wall base instead of a ruler-straight join with the floor. Use a real image generator (the pixel-art skill; Codex's image tool) rather than another procedural pass, check every file against `artSlots()` sizes, and look at screenshots on both layouts. Use existing art as a style reference.

- [ ] TODO-72 - Recreate the catacomb environment and its props as real pixel art
  - Note: Like the cave (TODO-71), the catacomb (TODO-42) was drawn by a script, `tools/catacomb-art.mjs`, not painted. Redraw its three walls (`catacomb-wall`, `catacomb-niches`, `catacomb-crypt`), the flagstone floor, the vault ceiling and its eight props (sarcophagus, open sarcophagus, candelabrum, candles, skull pyramid, bone heap, urn, altar) with Codex's image tool (the pixel-art skill): hard pixel edges, a small palette, hand-placed detail, no ruler-straight joins. Check every file against `artSlots()` sizes, keep the Bone Vaults sample level (`?level=catacomb`) working, and look at screenshots on both layouts. Do this after TODO-71 so the cave's result sets the style and the workflow.

- [ ] TODO-73 - Recreate the castle environment and its props as real pixel art
  - Note: Like the cave (TODO-71), the castle (TODO-43) was drawn by a script, `tools/castle-art.mjs`, not painted. Redraw its five walls (`castle-wall`, `castle-banner`, `castle-tapestry`, `castle-torch`, `castle-slit`), the chequered floor, the timber ceiling and its eight props (torch stand, standard, table, throne, armour, weapon rack, pillar, lectern) with Codex's image tool (the pixel-art skill): hard pixel edges, a small palette, hand-placed detail, a real tapestry scene and heraldry. Check every file against `artSlots()` sizes, keep the Greyhall Keep sample level (`?level=castle`) working, and look at screenshots on both layouts. Do this after TODO-71.

- [ ] TODO-74 - Recreate the sewer environment and its props as real pixel art
  - Note: Like the cave (TODO-71), the sewer (TODO-44) was drawn by a script, `tools/sewer-art.mjs`, not painted. Redraw its four walls (`sewer-wall`, `sewer-outflow`, `sewer-grate`, `sewer-ladder`), the floor with its water channel, the brick vault ceiling and its eight props (drain, pipe, sludge, valve, gate, debris, lantern, nest) with Codex's image tool (the pixel-art skill): hard pixel edges, a small palette, hand-placed bricks, moss and slime, and a floor and channel that still work in perspective at every depth. Check every file against `artSlots()` sizes, keep the Muckwater Outfall sample level (`?level=sewer`) working, and look at screenshots on both layouts. Do this after TODO-71.

- [ ] TODO-75 - Give the cave and catacomb sample levels a longer view
  - Note: Their levels still use the default view `maxDepth` of 3, so the far walls are not drawn (the castle and sewer samples set `view: { maxDepth: 6 }`). Set it where the layout is long enough to show, and check the art slots the deeper view needs. Do it together with the redraws (TODO-71, TODO-72), since the new art must cover those depths.

## Village facades

*New wall types for the town environment (Ravensmoor's Old Quarter and Greybridge), painted with Codex's image tool (the pixel-art skill) at the slot sizes `artSlots()` lists, with a placement in a sample level and a screenshot on both layouts. The first four are blocked tiles that show scenery beyond them.*

- [ ] TODO-76 - Facade: Parapet over the valley
  - As a player, I want a low stone parapet at the edge of the quarter that I can see over, so the village feels set in a landscape and I cannot walk off its edge.
  - Note: Start from experiment 1's `parapet.png` (a waist-high stone wall with a flat capstone, `experiments/game-1/`), but paint it for the engine's wall slots with a transparent upper half. First check that the town environment draws its backdrop (hills, castle, waterfall, moon) through a transparent wall (the forest's thicket tiles do this with billboards); if it does not, that engine change is part of this story. Give it a `blockMessage`, use it on the north edge of the Old Quarter or a terrace, and make sure the minimap and the map viewer treat it as a wall.

- [ ] TODO-77 - Facade: Iron fence and garden
  - As a player, I want a wrought-iron fence or railed gate with a garden, orchard or churchyard behind it, so a street shows life I can see but not enter.
  - Note: See-through like TODO-76 (transparent between the bars), with the garden painted behind the bars in the wall art itself, since the engine's backdrop is one panorama for the whole level. A variant with a closed gate fits a door-like tile. Give it a `blockMessage` ("The gate is locked.") and place it in the Old Quarter.

- [ ] TODO-78 - Facade: Quay wall and river
  - As a player, I want a low riverbank wall with water, reeds and a boat beyond it in Greybridge, so the river market has a river.
  - Note: See-through like TODO-76, with the water painted beyond the wall. Greybridge's river is only implied by the name and its backdrop now. Place it along one side of the market, and check it against the market's backdrop (`games/ravensmoor/assets/greybridge-backdrop.png`) so the two agree.

- [ ] TODO-79 - Facade: Closed gate with a road beyond
  - As a player, I want a barred gate or portcullis arch that shows an alley or road beyond it, so a dead end hints at more town.
  - Note: See-through like TODO-76, but a heavier look than TODO-77: an arch in dressed stone with a portcullis or a heavy barred door and a lit street behind it. Give it a `blockMessage` and use it at the end of a street in the market.

- [ ] TODO-80 - Facade: Tavern
  - As a player, I want an inn with a hanging sign and lit windows, so the village has a social hub.
  - Note: A solid facade like `house-a` and `shop-smith`: a door variant (`tavern-door`) and a plain one, with the sign painted into the wall art. It can host a second merchant or quest-giver later; this story is only the facade and a place for it in a level.

- [ ] TODO-81 - Facade: Chapel
  - As a player, I want a small chapel or shrine facade with a bell gable and a door, so the village has a place of worship.
  - Note: A solid facade, in stone with a pointed door and a small round window. Same slots as the other houses, so it can stand in a row with them.

- [ ] TODO-82 - Facade: Stable or bakery
  - As a player, I want a stable or bakery facade with an open half door, so the streets show everyday trades beside the smith and the alchemist.
  - Note: A solid facade. Pick one (the stable gives hay and a horse head over the half door; the bakery gives a bread sign and a warm window), and paint it to match `shop-smith`'s size and style.

- [ ] TODO-83 - Facade: Shuttered house with ivy
  - As a designer, I want a house variant with shutters and ivy, so a row of houses does not repeat two designs.
  - Note: A solid facade, a third plain house next to `house-a` (timber) and `house-b` (plastered): a stone ground floor, painted shutters and ivy up one corner. Use it in both the Old Quarter and Greybridge.

## Platform: npm packages and extensions

*The engine as a platform: a campaign builder runs `npm create @dungeon-crawler hollow` and gets a playable project, adds biomes, monsters, NPCs, music and other extensions from a curated list with one command, and an agent in the project has the skills to help. Packages live under the `@dungeon-crawler` scope. Start with TODO-84; the order below is the order of dependency.*

- [ ] TODO-84 - Settle the licence and the art provenance before publishing
  - As the maintainer, I want a licence for the code and for each kind of asset, and a known origin for every image and sound, so that the packages can be published.
  - Note: There is no LICENSE file today, and the credits list art of unknown origin (the Greybridge backdrop, the snake concept; see `engine/ui/credits.js` and `assets/music/CREDITS.md`). Decide the code licence and the asset licence (they can differ), record each asset's origin in one place, replace or drop what cannot be cleared, and keep the credits screen in step. Nothing below can be published until this is done.

- [ ] TODO-85 - Convert the repository to npm workspaces
  - As a maintainer, I want the repo to be a monorepo of packages, so that the engine, the CLI, the templates and Ravensmoor build and test together but publish separately.
  - Note: Target layout: `packages/engine` (today's `engine/`), `packages/cli`, `packages/create` and `packages/create-extension` (the scaffolders), `templates/campaign` and `templates/extension`, `games/ravensmoor` as a workspace that depends on the engine by package name. Move files with git history, update every path in docs, tests (`tests/engine/boundaries.test.mjs` included), tools and plans, and keep `node --test` and the browser tests passing. The campaign must import `@dungeon-crawler/engine`, which needs a bundler or an import map in the page (see TODO-88).

- [ ] TODO-86 - Publish-ready engine package: `@dungeon-crawler/engine`
  - As a campaign builder, I want the engine as a versioned package with a documented public API, so that I can depend on a version and upgrade deliberately.
  - Note: An `exports` map (`.`, the dev tools, the sim), a `files` list, `peerDependencies` for nothing (the engine has no dependencies; keep it so), a README, a CHANGELOG and semver. Write down what is public: `engine/index.js`, the content book format and the level format. Everything else is private and may change in a minor release. Check `npm pack` for size and contents (the engine's art is 47 MB today; TODO-94 shrinks it) and that a fresh project can import it.

- [ ] TODO-87 - The `dc` CLI: `@dungeon-crawler/cli`
  - As a campaign builder, I want commands for the things I do all the time, so that I do not need to know where the scripts live.
  - Note: `dc dev` (serve with live reload), `dc check` (the campaign checks of `campaignChecks()` with readable output and exit codes), `dc play` (the bots: `tools/play.mjs`, the walkthrough, scenarios and checkpoints), `dc map` (the map viewer), `dc build` (a static site for itch.io or GitHub Pages). It replaces the loose scripts in `tools/` that a builder needs; the art generators stay repo-only. Document each command with an example.

- [ ] TODO-88 - Starter template and `npm create @dungeon-crawler hollow`
  - As a campaign builder, I want one command to a playable project, so that I start from something that runs.
  - Note: A create package (`@dungeon-crawler/create`) that copies `templates/campaign`: the Hollowmere crossroads from `docs/campaign-guide.md`, a page with the phone layout, `campaign.js`, one level, a validation test and a walkthrough test, and scripts (`dev`, `check`, `test`, `play`, `build`). Use Vite for the dev server and the build: it resolves the package import and the engine's `new URL(..., import.meta.url)` asset URLs and reloads when an ASCII map changes. Test the whole path from an empty folder in CI.

- [ ] TODO-89 - Agent skills and `AGENTS.md` in the template
  - As a campaign builder using a coding agent, I want the project to teach the agent how to build a campaign, so that it works with the engine's rules and checks.
  - Note: The template carries `AGENTS.md` (the layout, the check loop, what not to edit) and `.claude/skills/`: a campaign-authoring skill (levels, NPCs, dialogue, quests, shops, validate and fix), and the pixel-art skill. Skills ship inside the packages (the engine, each extension) and `dc skills sync` links or copies them into `.claude/skills/`, so they stay in step with the installed version. Test the skills by having an agent build a small campaign from the template and fix what it gets wrong in the skill text.

- [ ] TODO-90 - Extension format and the `extensions` option of a campaign
  - As an extension author, I want a documented way to package content, so that anyone can ship a biome, monsters, NPCs or items.
  - Note: An extension is a package that exports a `defineContent(baseUrl, book)` book with its art (today's mechanism: `engine/content/catalog.js`), has `@dungeon-crawler/engine` as a peer dependency with a version range, the npm keyword `dungeon-crawler-extension`, and a `dungeonCrawler` field in `package.json` (kinds provided, engine range, preview, licence). A campaign lists them: `extensions: [cave, sewer]`, merged in order, before the campaign's own book. Decide and document the collision rule: an id that another book already has is an error unless the entry says `override: true` (today it silently overrides), and ids carry the extension's prefix by convention.

- [ ] TODO-91 - Standalone extension check: `checkExtension` and `dc check` in an extension
  - As an extension author, I want the same checks a campaign gets, so that I know my package works before I publish it.
  - Note: Today `campaignChecks()` validates a campaign. Add `checkExtension` for a package on its own: the book's shape, every entry's art files against `artSlots()` and the sizes, the id prefix and collision rule of TODO-90, that it imports only the engine's public API (the boundary test, for a package), that it has a licence, and that it loads in a minimal campaign. Expose it through `dc check`.

- [ ] TODO-92 - Extension template: `npm create @dungeon-crawler/extension`
  - As an extension author, I want a scaffold for an extension, so that the package layout, the check and the preview are already in place.
  - Note: `templates/extension`: a package with an empty book, the art folders laid out by kind, a sample level that uses its content (the preview and the test), `dc check` as the test, and the skills for the kind of content it makes (for a biome, the `artSlots()` list and the pixel-art skill). The sample level is what the registry shows as the preview (TODO-96).

- [ ] TODO-93 - Music and sounds as content: a `music` kind
  - As an extension author, I want to ship music and sound effects as an extension, so that composers can add to the engine like artists do.
  - Note: Music is a per-level `sound` option today (`track`, `music` notes, `windTone`, `interval`), not a book kind. Add a kind to `KINDS` in `engine/content/catalog.js` (tracks and ambient sets by id, with credits) that levels can name, keep the old option working, include the credits in the credits screen, and check the files in `checkExtension`.

- [ ] TODO-94 - Move the biomes out of the engine into extension packages
  - As a maintainer, I want the cave, catacomb, castle, sewer and forest as packages, so that the engine is small and the extension mechanism is proven on real content.
  - Note: Do this after the redraws (TODO-71 to TODO-74) so that no art is moved twice. One package each, `@dungeon-crawler/biome-<name>`, carrying the environment, its walls, props, art, the generator or the painted sources, a sample level and its tests; Ravensmoor's sample levels depend on them, and the engine keeps only the town and the dungeon. Whatever the move shows `defineContent` cannot express (a prop that depends on another package, a sample level in a package) is a finding: fix it in the engine or file it.

- [ ] TODO-95 - The extension registry: a curated list
  - As a campaign builder, I want a trusted list of extensions with previews, so that I can find what to add.
  - Note: A JSON file in a repo (`registry/extensions.json`) with a schema: package, kind, title, description, preview image, engine range, licence, maintainers and whether it runs code or is data only. CI installs every listed extension and runs `checkExtension` and its sample level in a browser against the current engine, and renders the preview screenshot from that level. Adding an extension is a pull request; write the rules (licence, quality bar, data-only or reviewed code).

- [ ] TODO-96 - `dc search` and `dc add`
  - As a campaign builder, I want to search the list and add an extension with one command, so that I do not edit files by hand.
  - Note: `dc search [kind] [text]` reads the registry and prints name, kind, description and engine range. `dc add <name>` runs `npm install`, adds the import and the `extensions` entry to `campaign.js`, syncs the extension's skills (TODO-89), runs `dc check` and reports collisions with what the campaign already has. `dc remove <name>` undoes it. Both warn when an extension's engine range does not match the installed engine.

- [ ] TODO-97 - Rewrite the campaign guide for a scaffolded project
  - As a campaign builder, I want the guide to start from `npm create`, so that its steps match what I have.
  - Note: Today it starts from an empty folder under `games/` (`docs/campaign-guide.md`). Rewrite it around the template and the `dc` commands, add a section on adding and writing extensions, and keep every command in it run by a test or a CI step so it cannot go stale.

- [ ] TODO-98 - Stop the art tools writing a `file:` folder
  - As a maintainer, I want the art generators to write to the real paths, so that the repo root stays clean.
  - Note: Running the generators leaves an empty `file:/home/<user>/.../engine/assets/environments/cave/` tree at the repo root (git ignores it because it is empty): a tool passes a `file:` URL string where `fs` wants a path (`mkdirSync` in `tools/lib/art-kit.mjs` is the likely place, called from `tools/cave-art.mjs`). Convert the URL with `fileURLToPath`, delete the stray folder, and add a check that a generator run creates no new untracked directory.
