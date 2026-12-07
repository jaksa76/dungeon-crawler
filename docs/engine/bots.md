# Bots: playing without a screen

The engine can play a campaign with no browser. A **bot** issues the same actions a player has (step, turn, attack,
use, open, take, equip, drink) and reads back what a player would see. Runs are fast (about 50 full Undercrypt runs a
second) and repeatable: the same seed, scenario and bot always play the same game. That lets loot, equipment and
difficulty be tuned against measurements instead of guesses.

```
node tools/play.mjs --bot fighter --scenario undercrypt --runs 200 --out reports/fighter.json --csv reports/fighter.csv
node tools/play.mjs compare reports/before.json reports/after.json
node tools/play.mjs --bot explorer --scenario undercrypt --seed 17 --runs 1 --trace     # one run, every event
```

Its options are listed at the top of `tools/play.mjs`. There is nothing to install: it only needs Node.

## How it fits together

| File | What it does |
| --- | --- |
| `engine/core/session.js` | The rules of a playthrough with no DOM: the hero, the pack, the world, fights, containers, saving. The browser game (`game.js`) draws a session; the simulation drives one. Time comes from a `clock()` and chance from a `random()`. |
| `engine/core/rng.js` | `createRng(seed)`: a seeded random. `?seed=17` in the game's URL uses it too, to replay in the browser what a bot found. |
| `engine/sim/simulation.js` | `createSimulation({ campaign, seed, scenario })`: a session on a virtual clock with fixed time steps (`tickMs`, 50 ms). Time passes only when the bot acts or waits. |
| `engine/sim/observe.js` | What a bot can see, as plain data. |
| `engine/sim/runner.js` | `runBot`, `runBots`: run a bot many times and measure it; `summarise`, `toCsv`, `compareReports`. |
| `tools/play.mjs` | The command line. |
| `tools/bots/` | Example bots: `random-walker`, `explorer`, `fighter`, `caster`; `walkthrough.mjs` writes and reads checkpoint files for the whole-campaign bot (below). Their shared pieces of play (`tactics.mjs`) and the walkthrough runner itself are in `engine/sim/` (`tactics.js`, `playthrough.js`), so a browser can run them too. |
| `engine/sim/scenario.js` | `createScenario`: a scenario from a checkpoint with changes, checked against the campaign's rules (below). |
| `games/<campaign>/milestones.js` | A campaign's main quest as milestones for the walkthrough. |
| `games/<campaign>/scenarios.js` | A campaign's named starting points for bots (`--scenario undercrypt`). |

## Writing a bot

A bot is a module whose default export has an `act` method:

```js
// my-bot.mjs: run with node tools/play.mjs --bot ./my-bot.mjs --scenario undercrypt
export default {
  name: 'cautious',
  description: 'Retreats to drink, otherwise fights.',
  scenario: { level: 'dungeon' },          // optional: where it plays when no --scenario is given
  start(sim, memory) {},                   // optional: once per run
  act(sim, memory) {                       // called until the run is over
    const { hero } = sim.state();
    const foe = sim.monsters().find(m => m.adjacent);
    if (hero.hp < hero.maxHp / 3 && sim.quaff('hp').ok) return;
    if (foe) { sim.attack(foe.id); return; }
    sim.forward().ok || sim.turnRight();
  },
  done: (sim, memory) => sim.state({ omniscient: true }).monsters.length === 0, // optional: true ends the run as won
};
```

`act` should take at least one action per call; a call that lets no time pass is followed by a 100 ms wait. `memory`
is a fresh object per run for the bot's own notes, with `memory.options` (from `--option key=value`) and
`memory.random`, the bot's own seeded chance (separate from the game's, so a bot rolling dice does not change how the
fights go). `act` and `done` may be async.

A run ends when the hero dies (`dead`), when `done` or the scenario's `goal` says so (`won`), or at `--max-time`
(`timeout`).

## The control API

Every action takes game time, as it does for a player, and the creatures act meanwhile. Results are plain objects;
an action the rules forbid returns `{ ok: false, reason }` and never throws.

| Action | Time | Result |
| --- | --- | --- |
| `forward()`, `back()`, `strafeLeft()`, `strafeRight()`, `move(cmd)` | 180 ms (strafe 150) | `{ ok }`, `{ ok: false, reason: 'wall' \| 'creature' \| 'door' \| 'locked' }`, or `{ ok, travelled: levelId }` through a passage |
| `turnLeft()`, `turnRight()`, `face(dir)` | 160 ms a turn | `face` turns the short way to 0 N, 1 E, 2 S, 3 W |
| `walkTo({ x, z }, { until })` | per step | walks along explored floor; `{ ok }` or `{ ok: false, reason: 'no-path' \| 'blocked' \| 'until' }` |
| `attack(id?)` | waits for the cooldown | `{ ok, hit, damage, killed, target, hp }`, or `{ ok: false, reason: 'gone' \| 'far' \| 'empty' }`. Without an id: the creature faced |
| `interact()`, `talk()` | 250 ms | Use on what is faced; `{ ok, container }` when a container opened |
| `container()`, `take(i)`, `takeAll()` | 200 ms | the open container's stacks; take one stack or all |
| `use(itemOrSlot)`, `quaff('hp' \| 'mp')` | 400 ms | use an item; drink the first potion that restores hp or mp |
| `quick(slot)` | 400 ms | press a quick bar slot: use, wear or cast what it names. `quickbar()` reads the slots, `setQuick(slot, { kind: 'item' \| 'spell', id })` and `clearQuick(slot)` change them (see [quickbar.md](quickbar.md)) |
| `equip(itemOrSlot, slot?)`, `unequip(slot)` | 600 ms | |
| `drop(itemOrSlot, qty?)` | 200 ms | onto the floor here |
| `wait(ms)` | `ms` | |
| `spend(attribute)` | 100 ms | put a skill point from levelling up into `'strength'`, `'vitality'`, `'intellect'` or `'agility'`: `{ ok, value, unspent }` or `{ ok: false, reason: 'no-points' | 'unknown' }` |
| `cast(spell?, targetId?)` | 450 ms | cast a spell (default: the ready one) at the nearest creature in the line ahead: `{ ok, spell, targets }` or `{ ok: false, reason: 'no-spells' | 'unknown' | 'not-known' | 'stunned' | 'cooldown' | 'mana' | 'no-target' }`; `learn(spell)` and `spells()` too (see [magic.md](magic.md)) |
| `travel(level, spawn?)` | 0 | a scenario shortcut, as content's `game.travel` does; a player travels by stepping into a passage |
| `stop(outcome?)` | | end the run (`'won'` or `'stopped'`) |

The pace is the browser game's step and turn animations; `createSimulation({ pace: { step: 250 } })` changes it.

## Observation

| Call | Returns |
| --- | --- |
| `state()` | `{ t, level, position: { x, z, dir, facing }, dead, hero: { hp, maxHp, mp, maxMp, attack, defence, accuracy, evasion, attrs, attackReady }, inventory: [{ slot, id, qty, name, type, restores?, wear? }], equipment, monsters, ahead, here, container, explored }` |
| `monsters()` | creatures in sight: `[{ id, kind, name, x, z, dir, hp, maxHp, mode, distance, adjacent }]`, nearest first |
| `view(depth)` | the tiles straight ahead: `[{ d, x, z, wall?, door?, exit?, things, monsters }]` |
| `map()` | the explored level: `{ rows, known(x, z), open(x, z), explored }`; rows use `#` wall, `.` floor, `+` shut door, space unknown |
| `path({ x, z }, { known })` | the shortest walk as directions, over explored floor (or any floor with `known: false`) |
| `exits()` | the level's passages: `[{ x, z, dir, to }]` |
| `drain()`, `on(type, fn)` | the events so far (and forget them), or a listener |
| `time`, `over`, `outcome`, `level`, `position`, `dead`, `messages` | |

A bot sees what a player sees: creatures on its tile, beside it, or down the three columns ahead as far as the view
goes (3 tiles), stopping at a wall. `state({ omniscient: true })` lists every creature on the level instead, for a
`done` check or a test. `sim.session` is the whole session, for anything else; using it is cheating, which is fine in a
test.

### Events

Each is `{ type, t, level, ... }`. The list is `EVENTS` in `engine/core/session.js`:

`message { text }`, `move { cmd, x, z, dir }`, `blocked { cmd, reason }`, `attack { target, hit, damage }`,
`damage-dealt { target, amount, hp }`, `kill { target }`, `damage-taken { source, amount, hp }`, `evade { source }`,
`death { source }`, `respawn { to }`, `container { title, stacks }`, `pickup { item, qty, from }`, `drop { item, qty }`,
`use { item, consumed, message }`, `equip { item, slot }`, `unequip { item, slot }`, `level { from, to }`.

XP and gold events arrive with XP (M8) and gold (M12).

## Scenarios

Where and how a run starts. All fields are optional:

```js
{
  save,                         // a snapshot (sim.snapshot(), or a game save) to start from; the rest applies on top
  from: 'has-warden-key',       // or: a milestone id, start from its checkpoint (see "Scenarios from checkpoints")
  level: 'dungeon', at: { x: 1, z: 1, dir: 2 },    // with a save on another level, the hero is moved there
  hero: { name, spent: { strength: 2 }, level: 5, hp, mp },  // points spent at character creation; a level to reach (never lowers); current hp and mp
  gold: 120,                    // the purse is set to this
  items: [{ item: 'health-potion', qty: 2 }],      // added to the pack
  remove: [{ item: 'torch' }],  // taken out of the pack (an error if it is not there)
  equip: ['iron-sword'],        // worn (taken from the pack, or given)
  clear: true,                  // remove the level's own creatures first
  spawn: [{ kind: 'snake', id: 'duel', x: 1, z: 3, dir: 0 }],
  flags: { 'quests.horn': 'given' },
  grace: 0,                     // ms before the creatures first move (default: the level's monsterGraceMs)
  goal: sim => ...,             // true ends the run as won
}
```

A campaign keeps its named ones in `games/<campaign>/scenarios.js` (`export const scenarios = { ... }`). Ravensmoor
has `start`, `undercrypt` (the crypt as a player first enters it, with the village chest's rusty sword and potions),
`undercrypt-geared` (the same with the mace, shield, mail and helmet Ravensmoor hides), `undercrypt-unarmed`, `warden-fight`
(a starting point only: level 6, geared, beyond the warded gate; the fighter bot wanders off and dies elsewhere, so use it with a
bot or test that goes for the warden) and `snake-duel`. `--scenario` also takes a `.json` or `.mjs` file.

### Scenarios from checkpoints

A hand-built setup (a list of items, flags and a place) drifts from the real game when the game changes. A scenario can instead
start from a **checkpoint**, the game as the walkthrough bot has it at a milestone (below), and change a few things on top:

```js
// games/<campaign>/scenarios.js
'undercrypt-geared': { from: 'in-undercrypt', equip: ['iron-mace', 'iron-shield', 'rusty-mail', 'iron-helmet'] },
'warden-fight':      { from: 'seal-gate-open', hero: { level: 6 }, gold: 120, items: [{ item: 'health-potion', qty: 3 }] },
```

The changes are made through the live game (the same code that applies any scenario, on top of the loaded save), not by editing
the save's JSON, so what the engine guarantees still holds: items must fit the pack, gear must be wearable, the place must be a
floor tile, and a hero cannot be lowered in level. `hero.level` gives the experience for that level (and the unspent points).
Quest stages are not a field: set them by starting from the checkpoint where they hold. Every field is checked before use: a wrong
type, an unknown key, an item or spell the campaign does not have, or an `at` on a creature is an error naming the key (this
matters because the scenario can come from a URL). `loot: ['dungeon:crypt-hoard']` makes the hero have opened a container (by
its key, `level:id` or `level:x,z,side`) and put everything in it in the pack, so gear a scenario hands over is not also still
in its container; it works for containers with fixed `contents` only.

**What the replaced scenarios now include.** `undercrypt` and `undercrypt-geared` start from the `in-undercrypt` checkpoint, so
the hero also has the quest taken (stage `search`), the Raven horn, the firebolt spell known, and the village chest's whole
contents (rusty sword worn, a torch, health and mana potions); the geared one also holds the emptied crate's rusty mail and the
hoard's flame sword, mending scroll and two more health potions in the pack, and the rusty sword spare. `undercrypt-unarmed` starts
from `accepted-quest` moved to the Undercrypt: quest taken and horn, but no chest. The fighter's results are the same as before
(30 runs, seeds 1 to 30: 8.07 kills a run, `undercrypt`).

**Consistency rules.** A state a real game cannot reach would make a test pass or fail for the wrong reason, so the campaign
exports `rules` from `scenarios.js`:

```js
export const rules = [
  { id: 'seal-in-one-place', name: 'the Raven Seal is in one place',
    check(sim) { /* return a string (or a list of strings) per problem, nothing when it is fine */ } },
];
```

`check` reads the simulation (`sim.session` for flags, quests, containers, piles and the world). Ravensmoor's rules:

- `quest-matches-flags`: the Raven Seal quest is completed exactly when the flag `ravensmoor:seal-returned` is set.
- `horn-given-by-stranger`: the Raven horn exists only if the hooded stranger has given it, and a started quest means he has spoken
  (he hands over the horn on the first talk, before his offer, so a horn with the quest not started is a declined offer and is fine).
- `one-of-a-kind-items`: every item the levels place exactly once, one at a time, that creatures can never drop (no value or
  `drop: false`: the Raven Seal, the warden's key, the mithril mail, the Raven amulet) is in at most one place: the pack, the worn
  gear, an opened container, the floor, or the container that has not been opened yet. Gear creatures can drop (the iron mace, the
  rusty mail) is not covered, because a second copy can be real.
- `seal-exists-until-returned`: while the quest is not completed the Raven Seal exists somewhere (else it cannot be finished), and
  once it is completed it is nowhere, the reliquary opened and empty.
- `warden-guards-seal`: the reliquary has not been opened, and the hero does not hold the seal, while the Seal Warden is alive.

A scenario that breaks them is refused with a `ScenarioError` naming each rule:
`The scenario "x" is not a state the game can reach. It breaks:` then `- one-of-a-kind-items (each one-of-a-kind item the levels place once
is in one place): there is one Raven Seal and the state has 2: 1 in the pack, 1 in its unopened container seal-reliquary`.
Write a test that runs the rules on every checkpoint (`tests/ravensmoor/scenarios.test.mjs`) so they cannot claim more than a
real game obeys.

`createScenario({ campaign, scenario, rules, checkpoint, seed, name })` (exported from the engine) resolves `from` with
`checkpoint(id, { campaign, seed })`, builds the state once, checks the rules, and returns `{ scenario, sim }`: `scenario` has
the checkpoint as its `save`, ready for `runBot`, `runBots` or `createSimulation`. `checkpointsFrom(milestones)` is a
`checkpoint` that plays the walkthrough in memory up to the milestone (24 ms to the start of the Undercrypt, about 0.4 to 0.5 s to a late milestone, in Node; tests use it, see `ravensmoorScenario` in
`tests/support.mjs`), and `loadCheckpoint` (below) one that reads `.checkpoints/`, which `node tools/play.mjs --scenario <name>`
uses for any scenario with `from`; it also checks every scenario against the rules and exits with the message when one breaks them.

**In the browser**: `?scenario=undercrypt-geared` starts the game from that scenario, or `?scenario={"from":"has-warden-key","gold":300}`
with the scenario as JSON. There are no checkpoint files in a browser, so the page plays the milestones in memory up to the
one named (up to about half a second in Node, a little more in a browser), applies the changes, checks the rules (a refused state is shown on the error screen with the
rules named) and starts. It plays without saving, as `?level=` does, and leaving for the main menu drops the parameter. The
parameter is not hidden: it works on any page whose campaign defines `devTools: () => import('./dev.js')` (`{ scenarios, rules,
milestones }`), and a campaign that does not define it refuses it with a message. A normal page load without the
parameter fetches no scenario or milestone file, and the parameter changes nothing
about saves.

## Playing the whole campaign

A scenario starts a bot part-way; the **walkthrough** plays the main quest from a new game to the ending, so a change that
breaks progression (a key behind its own door, a renamed flag) fails a test. It is in `engine/sim/playthrough.js` (no file access, so a browser can run it); `tools/bots/walkthrough.mjs` adds the checkpoint files.

The campaign declares its **milestones** in `games/<campaign>/milestones.js` (`export const milestones = [...]`), in order:

```js
{ id: 'has-warden-key', name: 'has the warden\'s key',
  reached: sim => sim.inventory.count('key') === 1,          // how to tell it holds
  play(sim, p) { p.ensureLevel('dungeon', door); p.loot({ x: 11, z: 1 }, 1, 'the lockbox'); } }   // how to get there from the last one
```

`playMilestones({ campaign, milestones, seed, onMilestone, upTo })` (engine; `upTo`: stop after that milestone id) plays them on one simulation (`respawn` on: a hero who dies wakes
at the respawn point, and the milestone's `play` runs again, as a player would try again; after 8 deaths it gives up). After
each milestone it checks `reached` and calls `onMilestone(milestone, snapshot, sim)`. The helpers `p` (`milestoneHelpers(sim)`), each throwing an
`Error` with a plain reason when it cannot: `goTo({ x, z }, { within, except })` (outruns creatures, fights the ones that
come close by hit and run), `kill(id)` (hit and run), `brawl()` (fight what is adjacent), `useAt({ x, z }, dir)` (stand there,
face a direction, use; returns the open container), `loot(at, dir, what)` (the same, then take everything), `wear(...itemIds)`,
`through({ x, z, dir })` (a passage), `ensureLevel(level, via)`, `grow()` (skill points) and `deaths`. To read the world in
`reached` and `play` use `sim.session.api.find(level, id)`, which is what content's `game.find` is. The bot reads the level layout, so it is a scripted player, not an explorer; its milestones'
`play` bodies are the campaign's route and need the same care as the map.

A milestone that cannot be reached throws a `MilestoneError` that names it: `Milestone 5 of 9 not reached: "has the warden's
key" (has-warden-key). The bot finished its steps, but the milestone's condition does not hold.` and says where the bot was
(level, tile, hero level and health, last message). Ravensmoor's run is `tests/ravensmoor/walkthrough.test.mjs` (about half a
second; seed 1, and any of seeds 1 to 40 reaches the ending).

**Checkpoints.** Each milestone's save is written as `.checkpoints/<campaign>/<milestone id>.json`
(`{ milestone, fingerprint, seed, save }`; git-ignored, so generated, never committed). The fingerprint is a hash of every `.js`, `.mjs` and
`.json` file in `engine/` (the runner and the tactics included), `tools/bots/` and the campaign's folder (levels, content,
milestones, scenarios; not `assets`), so any change to them makes every checkpoint stale:
`loadCheckpoint(id, { campaign, milestones, campaignDir, dir, seed })` replays the campaign and rebuilds them all when the file
is missing or stale, so a checkpoint is always reachable by construction. A rebuild is written to a temporary folder and swapped in, so two builds at
once do not tangle. `node tools/play.mjs checkpoints` writes them from
the command line; a checkpoint's `save` goes to `scenario.save`.

## Reports

`--out` writes `{ bot, campaign, seed, scenario, runs: [...], summary }`; `--csv` one row per run.

A run: `seed`, `outcome`, `survived`, `time`, `level`, `kills`, `killsByKind`, `attacks`, `hits`, `misses`,
`damageDealt`, `damageTaken`, `blowsTaken`, `evaded`, `potionsUsed`, `itemsUsed`, `loot` (item → count), `lootItems`,
`lootValue`, `xp`, `xpByKind`, `heroLevel`, `dropValue`, `dropValueByKind`, `dropBudgetByKind` (what creatures left on the
floor against what they could have: see [progression.md](progression.md)), `hpEnd`, `hpMin`, `timeToKill` (ms from the first swing at a creature to its death, per kill),
`meanTimeToKill`, `explored`, `deaths`, `deathBy`, `levels` (per level: time, kills, damage dealt and taken, loot,
explored tiles) and `curve` (every `--sample` seconds: hp, kills, damage taken, loot, explored, alive). With
`--trace`, every event too.

The summary: outcomes, `survivalRate`, `winRate`, the mean, median, min and max of every measure, kills and loot per
run by kind, what killed the hero, per-level means, and the progress curve averaged over the runs (a run that ended
counts as it ended).

`lootValue` adds up the items' `value` of what was picked up; `dropValue` what creatures left behind.

## Balancing

Make a report, change the numbers, make it again with the same seeds and compare:

```
node tools/play.mjs --bot fighter --scenario undercrypt --runs 200 --out reports/before.json --quiet
# ... retune engine/content/bestiary.js, a level, an item ...
node tools/play.mjs --bot fighter --scenario undercrypt --runs 200 --out reports/after.json --quiet
node tools/play.mjs compare reports/before.json reports/after.json
```

Because the seeds are the same, a difference comes from the change, not from luck. To see a run in the browser, open
the game with `?seed=<n>`: the dice are the same, although a human's timing will not be.

The first measurement (November 2026): an armed hero with the village chest's potions does not survive the
Undercrypt. Over 200 runs each, the fighter and the explorer bots die every time, after about 9 kills, mostly to the
owlbear and the ogre. A lone snake is no danger to an armed hero (200 wins out of 200, 10 damage taken on average).

After M8 (200 runs, same seeds): levelling barely moves survival, because the bot dies to the owlbear and ogre at hero
level 2 or 3 (0% survival in `undercrypt`, 1% in `undercrypt-geared`). The experience curve is not the lever for
that; the Undercrypt's deep creatures are. Creatures leave 47 value of loot per run on average (`undercrypt`).

After weapons and armour (M7), the fighter over 200 runs each: with the rusty sword the village chest now gives,
7.5 kills per run (it was 9.5 with the old, stronger sword); bare-handed 5.8; with the gear Ravensmoor hides
(`undercrypt-geared`: iron mace and shield, rusty mail, iron helmet) 9.7, and only the ogre, owlbear, troll, spider
and ghoul still kill it. The snake duel with the rusty sword: 200 wins, 13 damage taken on average.
