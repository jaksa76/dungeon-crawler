// Checks a campaign can run on itself (docs/campaign-guide.md#validating-a-campaign). The engine throws on a level that
// names an unknown building, prop or monster; everything else it leaves to the campaign. These work on what the engine
// loads (resolveLevel's levels and the merged content books), not on source files, so generated content is checked too.
// Each check returns a list of problems as strings: a test asserts that the list is empty. Dev code, loaded on demand by
// `campaignChecks()` in engine/index.js (docs/engine/campaign-checks.md). No Node modules here: the art check reads the
// file system through `files`, which engine/dev/node-files.js provides.
//
//   const { loadCampaign, dialogueProblems } = await campaignChecks();
//   assert.deepEqual(dialogueProblems(loadCampaign(campaign)), []);
import { mergeContent } from '../content/catalog.js';
import { engineContent } from '../content/index.js';
import { resolveLevel } from '../core/levels.js';
import { artSlots } from '../render/art-slots.js';

// The campaign's books and levels, resolved the way the game resolves them when it starts.
export function loadCampaign(campaign) {
  const books = mergeContent(engineContent, ...[campaign.content ?? []].flat());
  const levels = Object.fromEntries(Object.entries(campaign.levels).map(([id, def]) => [id, resolveLevel(id, def, books)]));
  return { campaign, books, levels };
}

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const isFloor = (def, x, z) => def.tileTypes[def.level.tiles[z]?.[x]]?.floor === true;
const isWall = (def, x, z) => def.tileTypes[def.level.tiles[z]?.[x]]?.wall === true;

// Dialogue, flags and quests are code: `start`, `when` and `effect` are functions of `game`. To see what they do without a
// game, run one against a recording stand-in, once for every combination of answers the game could give (a flag set or
// not, a quest at each stage, an item carried or not). The stand-in records the flags and quests the function touches.
const sink = new Proxy(function () {}, { get: (_, key) => key === Symbol.toPrimitive ? () => 0 : sink, apply: () => sink });
const standIn = members => new Proxy(members, { get: (target, key) => key in target ? target[key] : sink });

// Only a plain object is a dialogue: the stand-in's own answers (a function) are not.
const isDialogue = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
// Code that builds a dialogue on each call gives equal copies: one dialogue is one structure, whatever the object.
const structure = dialogue => JSON.stringify(dialogue, (_, value) => typeof value === 'function' ? value.toString() : value);

function explore(fn, { campaign }, self = {}) {
  const found = { returns: new Set(), reads: new Set(), sets: new Set(), quests: [], talks: new Set() };
  const plans = [[]];
  for (let runs = 0; plans.length && runs < 256; runs++) {
    const plan = plans.pop(), widths = [];
    let step = 0;
    const ask = options => { const i = step++; widths[i] = options.length; return options[plan[i] ?? 0]; };
    const quest = (id, stage) => found.quests.push({ id, stage });
    const game = standIn({
      flags: standIn({
        get: (key, fallback) => (found.reads.add(key), ask([fallback, true])),
        has: key => (found.reads.add(key), ask([false, true])),
        set: key => { found.sets.add(key); },
        delete: () => true,
      }),
      quests: standIn({
        status: id => ask([null, ...Object.keys(campaign.quests?.[id]?.stages ?? {}), 'completed']),
        start: quest, advance: quest, complete: id => quest(id),
      }),
      inventory: standIn({ count: () => ask([0, 1]) }),
      talk: (_, dialogue) => { if (isDialogue(dialogue)) found.talks.add(dialogue); }, // a dialogue started from code
    });
    try { found.returns.add(fn.call({ ...self, state: { ...self.state } }, game)); } catch { /* a stand-in cannot satisfy everything */ }
    for (let i = plan.length; i < widths.length; i++) {
      for (let option = 1; option < widths[i]; option++) plans.push([...plan, ...Array(i - plan.length).fill(0), option]);
    }
  }
  return found;
}

// Every function outside the dialogues that can read or set a flag, move a quest or start a dialogue, with the `this` it is
// called on and a name for messages.
function code(loaded) {
  const { campaign, books, levels } = loaded, found = [];
  const add = (fn, self, where) => { if (typeof fn === 'function') found.push([fn, self, where]); };
  for (const [levelId, { level }] of Object.entries(levels)) {
    add(level.onEnter, undefined, levelId); add(level.onExit, undefined, levelId);
    for (const trigger of level.triggers ?? []) { add(trigger.when, undefined, levelId); add(trigger.effect, undefined, levelId); }
    for (const thing of [...level.entities, ...level.monsters, ...level.doors]) {
      for (const method of ['interact', 'onDeath', 'onCreate']) add(thing[method], thing, `${levelId}: ${thing.id ?? thing.name ?? thing.prop ?? thing.monster ?? 'a door'}`);
    }
  }
  for (const kind of ['npcs', 'props', 'monsters', 'doors']) for (const [id, entry] of Object.entries(books[kind])) for (const method of ['interact', 'onDeath', 'onCreate']) add(entry[method], entry, `${kind} "${id}"`);
  for (const [id, item] of Object.entries(books.items)) add(item.use, item, `item "${id}"`);
  for (const [id, quest] of Object.entries(campaign.quests ?? {})) { add(quest.completed, undefined, `quest "${id}"`); add(quest.reward, undefined, `quest "${id}"`); Object.values(quest.stages).forEach(stage => add(stage, undefined, `quest "${id}"`)); }
  return found;
}

// The functions inside a dialogue: its start and its choices' `when` and `effect`.
function dialogueCode(dialogue) {
  const found = [dialogue.start];
  for (const node of Object.values(dialogue.nodes ?? {})) for (const choice of node.choices ?? []) found.push(choice.when, choice.effect);
  return found.filter(fn => typeof fn === 'function');
}

// Every dialogue a campaign can start: { where, dialogue }. Talk dialogues on a placed prop or NPC come from the data. The
// rest is found by running the code (`interact`, effects, triggers, quest text) against the stand-in, which records what is
// passed to game.talk, then the code of those dialogues in turn (named "<where>, dialogue "<title>""). A dialogue started
// from an `interact` method needs no declaration, as long as the stand-in can reach its game.talk call.
const dialogueCache = new WeakMap();
export function dialoguesOf(loaded) {
  if (dialogueCache.has(loaded)) return dialogueCache.get(loaded);
  const { levels, books } = loaded, found = [], seen = new Set();
  const add = (where, dialogue) => { const key = structure(dialogue); if (!seen.has(key)) { seen.add(key); found.push({ where, dialogue }); } };
  for (const [levelId, { level }] of Object.entries(levels)) for (const entity of level.entities) {
    const behavior = entity.behavior ?? (entity.category === 'npc' ? books.npcs : books.props)[entity.prop].behavior;
    if (behavior?.type === 'talk') add(`${levelId}: ${entity.id ?? entity.name ?? entity.prop}`, behavior.dialogue);
  }
  const queue = code(loaded);
  for (let i = 0; i < found.length || queue.length; ) {
    if (!queue.length) { for (const fn of dialogueCode(found[i].dialogue)) queue.push([fn, found[i].dialogue, `${found[i].where}, dialogue "${found[i].dialogue.title ?? 'untitled'}"`]); i++; continue; }
    const [fn, self, where] = queue.pop();
    for (const dialogue of explore(fn, loaded, self).talks) add(where, dialogue);
  }
  dialogueCache.set(loaded, found);
  return found;
}

// Dialogue targets: a start line and every choice's `to` name a line; every line is reachable from a start.
export function dialogueProblems(loaded) {
  const problems = [];
  for (const { where, dialogue } of dialoguesOf(loaded)) {
    const nodes = dialogue.nodes ?? {}, has = id => Object.hasOwn(nodes, id);
    const starts = typeof dialogue.start === 'function' ? [...explore(dialogue.start, loaded, dialogue).returns] : [dialogue.start];
    for (const id of starts) if (!has(id)) problems.push(`${where}: the dialogue starts at "${id}", which is not a line`);
    const reached = new Set(), queue = starts.filter(has);
    while (queue.length) {
      const id = queue.pop();
      if (reached.has(id)) continue;
      reached.add(id);
      for (const choice of nodes[id].choices ?? []) {
        if (!choice.label) problems.push(`${where}: a choice in "${id}" has no label`);
        if (!choice.to) continue; // no destination closes the conversation, as in the engine
        if (has(choice.to)) queue.push(choice.to); else problems.push(`${where}: "${id}" -> "${choice.to}" is not a line`);
      }
    }
    for (const id of Object.keys(nodes)) if (!reached.has(id)) problems.push(`${where}: the line "${id}" can never be reached`);
    for (const id of Object.keys(nodes)) if (!nodes[id].text) problems.push(`${where}: the line "${id}" has no text`);
  }
  return problems;
}

function audit(loaded) {
  const total = { reads: new Set(), sets: new Set(), quests: [] };
  const all = [...code(loaded), ...dialoguesOf(loaded).flatMap(({ dialogue, where }) => dialogueCode(dialogue).map(fn => [fn, dialogue, where]))];
  for (const [fn, self] of all) {
    const found = explore(fn, loaded, self);
    found.reads.forEach(key => total.reads.add(key)); found.sets.forEach(key => total.sets.add(key)); total.quests.push(...found.quests);
  }
  // Flags the data names: a world map location that `requires` one, a trigger that waits for one.
  for (const location of loaded.campaign.worldMap?.locations ?? []) if (location.requires) total.reads.add(location.requires);
  for (const { level } of Object.values(loaded.levels)) for (const trigger of level.triggers ?? []) if (trigger.flag) total.reads.add(trigger.flag);
  return total;
}

// Flags set but never read (the player's choice changes nothing) or read but never set (the line can never be reached).
// A flag read only behind a condition the stand-in cannot meet, or built from a variable name, may be reported by mistake.
export function flagProblems(loaded) {
  const { reads, sets } = audit(loaded);
  return [...[...sets].filter(key => !reads.has(key)).map(key => `flag "${key}" is set but never read`),
    ...[...reads].filter(key => !sets.has(key)).map(key => `flag "${key}" is read but never set`)];
}

// Ids that the engine does not look up when a level loads: items in a container, a shop or the starting kit, levels
// named by exits, the respawn and the world map, quests and their stages named by code.
export function idProblems(loaded) {
  const { campaign, books, levels } = loaded, problems = [];
  const item = (id, where) => { if (!books.items[id]) problems.push(`${where}: unknown item "${id}"`); };
  const level = (id, where) => { if (!levels[id]) problems.push(`${where}: unknown level "${id}"`); };
  for (const { item: id } of campaign.startingItems ?? []) item(id, 'startingItems');
  level(campaign.start, 'start'); level(campaign.respawn?.level ?? campaign.start, 'respawn');
  for (const location of campaign.worldMap?.locations ?? []) level(location.level, `world map "${location.id}"`);
  for (const [levelId, { level: def }] of Object.entries(levels)) {
    for (const exit of def.exits ?? []) if (!exit.worldMap) level(exit.to, `${levelId}: exit at ${exit.x},${exit.z}`);
    for (const entity of def.entities) {
      const book = entity.category === 'npc' ? books.npcs : books.props, where = `${levelId}: ${entity.id ?? entity.name ?? entity.prop}`;
      const behavior = entity.behavior ?? book[entity.prop].behavior, merchant = entity.merchant ?? book[entity.prop].merchant;
      for (const entry of [...(behavior?.contents ?? []), ...(behavior?.loot?.entries ?? [])]) item(entry.item, where);
      for (const id of Object.keys(merchant?.stock ?? {})) item(id, `${where} (stock)`);
    }
  }
  for (const { id, stage } of audit(loaded).quests) {
    const quest = campaign.quests?.[id];
    if (!quest) problems.push(`code names an unknown quest "${id}"`);
    else if (stage !== undefined && !Object.hasOwn(quest.stages, stage)) problems.push(`code moves quest "${id}" to an unknown stage "${stage}"`);
  }
  return problems;
}

// The map: floor is enclosed by walls, the start, every exit and every floor tile can be reached. A door tile counts as floor: it can be opened.
export function mapProblems(loaded) {
  const { campaign, levels } = loaded, problems = [];
  for (const [id, def] of Object.entries(levels)) {
    const { tiles, start, exits = [] } = def.level, label = `level "${id}"`;
    if (new Set(tiles.map(row => row.length)).size > 1) problems.push(`${label}: the rows of the map are not all as long`);
    if (!isFloor(def, start.x, start.z)) problems.push(`${label}: the start is not on a floor tile`);
    const seen = new Set(), queue = [[start.x, start.z]];
    while (queue.length) {
      const [x, z] = queue.pop(), key = `${x},${z}`;
      if (seen.has(key) || !isFloor(def, x, z)) continue;
      seen.add(key);
      for (const [dx, dz] of DIRS) queue.push([x + dx, z + dz]);
    }
    tiles.forEach((row, z) => [...row].forEach((_, x) => { if (isFloor(def, x, z) && !seen.has(`${x},${z}`)) problems.push(`${label}: the floor tile ${x},${z} cannot be reached from the start`); }));
    tiles.forEach((row, z) => [...row].forEach((_, x) => {
      if (isFloor(def, x, z) && DIRS.some(([dx, dz]) => tiles[z + dz]?.[x + dx] === undefined)) problems.push(`${label}: the floor tile ${x},${z} is on the edge of the map: enclose the floor with walls`);
    }));
    for (const exit of exits) {
      const where = `${label}: the exit at ${exit.x},${exit.z}`, [dx, dz] = DIRS[exit.dir] ?? [0, 0];
      if (!isFloor(def, exit.x, exit.z)) problems.push(`${where} is not on a floor tile`);
      if (!isWall(def, exit.x + dx, exit.z + dz)) problems.push(`${where} does not face a wall`);
      if (exit.worldMap && !campaign.worldMap?.locations?.length) problems.push(`${where} opens the world map, but the campaign has none`);
      const target = levels[exit.to], spawn = exit.spawn ?? target?.level.start;
      if (target && !isFloor(target, spawn.x, spawn.z)) problems.push(`${where} lands on ${spawn.x},${spawn.z} of "${exit.to}", which is not floor`);
    }
  }
  const reachable = new Set([campaign.start]), queue = [campaign.start];
  const targets = id => [...(levels[id]?.level.exits ?? []).map(exit => exit.to), ...(levels[id]?.level.exits?.some(exit => exit.worldMap) ? (campaign.worldMap?.locations ?? []).map(l => l.level) : [])];
  while (queue.length) for (const to of targets(queue.pop())) if (to && levels[to] && !reachable.has(to)) { reachable.add(to); queue.push(to); }
  for (const id of Object.keys(levels)) if (!reachable.has(id)) problems.push(`level "${id}" cannot be reached from the start by exits or the world map`);
  return problems;
}

// Art: every file URL (the campaign, its levels and the merged books, engine's included) the campaign and its levels name exists, and
// what a level places has the images the engine loads for it (artSlots: the file names and sizes). In Node a campaign's
// `new URL('./x.png', import.meta.url).href` is a file: URL, which is what makes this check possible. `files` is the file
// system: { exists(url), size(url) (optional: { width, height } of a PNG, or null if it is not one; without it sizes are not checked),
// show(url) (the name in a message) }, see nodeFiles.
export function artProblems(loaded, { files } = {}) {
  if (!files) throw new Error('artProblems needs { files }: nodeFiles from campaignChecks() in Node');
  const { campaign, books, levels } = loaded, problems = [], seen = new Set();
  const walk = (value, where) => {
    if (typeof value === 'string') { if (value.startsWith('file:') && !files.exists(value)) problems.push(`${where}: missing ${files.show(value)}`); return; }
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    for (const [key, inner] of Object.entries(value)) walk(inner, `${where}.${key}`);
  };
  walk({ ...campaign, content: undefined }, 'campaign');
  walk(books.icons, 'icons'); // the merged books: icon sheets, portraits
  for (const kind of ['npcs', 'props', 'buildings', 'items', 'monsters']) walk(books[kind], kind);
  // The images `entry` needs in its art folder: a missing one (unless optional), an unreadable one or one of the wrong size is
  // a problem. A size is right at the slot's size or at its native scale (artSlots' `native`, within a pixel of rounding):
  // art baked for the 320 x 180 canvas is deliberate (docs/art/rebake.md).
  const slots = (kind, entry, view, where) => {
    for (const { file, width, height, required, native } of artSlots(kind, entry, view)) {
      const url = new URL(file, entry.assets).href;
      if (!files.exists(url)) { if (required) problems.push(`${where} lacks ${file} in ${files.show(entry.assets)}`); continue; }
      if (!width || !files.size) continue;
      const size = files.size(url), near = (a, b) => Math.abs(a - b) <= 1;
      if (!size) problems.push(`${where}: ${file} is not a readable PNG`);
      else if (!(size.width === width && size.height === height) && !(near(size.width, native.width) && near(size.height, native.height))) {
        problems.push(`${where}: ${file} is ${size.width}x${size.height}, should be ${width}x${height} (or ${Math.round(native.width)}x${Math.round(native.height)} at the native scale)`);
      }
    }
  };
  for (const [levelId, def] of Object.entries(levels)) {
    const view = def.level.view;
    walk(def.level, `${levelId}`); walk(def.environment, `${levelId}.environment`);
    if (def.environment.assets) slots('environment', def.environment, view, `${levelId}: environment`);
    for (const [id, prop] of Object.entries(def.props)) slots(prop.category, prop, view, `${levelId}: ${prop.category} "${id}"`);
    for (const [char, tile] of Object.entries(def.tileTypes)) if (tile.assets) slots(tile.door ? 'door' : 'building', { ...books.buildings[tile.building], assets: tile.assets }, view, `${levelId}: "${tile.building}" (map "${char}")`);
    for (const { monster } of def.level.monsters) slots('monster', books.monsters[monster], view, `${levelId}: monster "${monster}"`);
  }
  return [...new Set(problems)];
}

// All the checks on a campaign: { dialogue, flags, ids, map, art } (art only with `files`), each a list of problems.
export function checkCampaign(campaign, { files } = {}) {
  const loaded = loadCampaign(campaign);
  return { dialogue: dialogueProblems(loaded), flags: flagProblems(loaded), ids: idProblems(loaded), map: mapProblems(loaded), ...(files && { art: artProblems(loaded, { files }) }) };
}
