// What the map viewer draws (engine/dev/map-viewer.js), as plain data: a level as resolveLevel returns it (so a hand-written
// level and a generated one are the same thing) turned into tiles and the things standing on them, each with the text a
// designer wants on hover. No DOM, so a test can check it. See docs/engine/map-viewer.md.
import { resolveLevel } from '../core/levels.js';

// The layers the viewer can switch on and off, in drawing order.
export const LAYERS = ['entities', 'doors', 'traps', 'triggers', 'exits', 'monsters', 'start'];
const SINGULAR = { entities: 'entity', doors: 'door', traps: 'trap', triggers: 'trigger', exits: 'exit', monsters: 'monster', start: 'start' };
export const DIRECTIONS = ['north', 'east', 'south', 'west'];

// A side of a tile (N, E, S, W) and a facing (0 north .. 3 west) as a step on the map: x grows east, z grows south.
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const sideVector = side => STEPS['NESW'.indexOf(side)] ?? [0, 0];
export const dirVector = dir => STEPS[dir] ?? [0, 0];
const facing = dir => DIRECTIONS[dir] ?? 'no direction';

const own = value => (value && typeof value === 'object' ? value : {});

// `resolved`: resolveLevel's result for the level (`{ level, tileTypes }`); `books`: the merged content, to name what is placed.
// Returns { id, name, width, height, tiles: [[{ x, z, char, kind: 'wall' | 'floor' | 'door', building? }]], things, unplaced, start, counts }.
// `things` are { layer, id, ref, label, x, z, side?, dir?, lines: [text] }: `id` is the placement's own id (or null), `ref` what
// to call it when it has none. `unplaced` are triggers that name no tile (a flag being set).
export function levelMap(id, resolved, books = {}) {
  const { level, tileTypes } = resolved;
  const doorTiles = new Set((level.doors ?? []).map(d => `${d.x},${d.z}`));
  const tiles = level.tiles.map((row, z) => [...row].map((char, x) => {
    const type = tileTypes[char];
    if (doorTiles.has(`${x},${z}`)) return { x, z, char, kind: 'door' }; // a floor tile in the legend, but the hero cannot stand in a doorway
    return type.wall ? { x, z, char, kind: 'wall', building: type.building } : { x, z, char, kind: 'floor' };
  }));
  const things = [], unplaced = [];
  const add = (thing, to = things) => { to.push({ id: null, side: null, dir: null, ...thing }); };
  for (const entity of level.entities ?? []) {
    const kind = entity.category, name = entity.name ?? entity.prop, behavior = entity.behavior ?? books[entity.category === 'npc' ? 'npcs' : 'props']?.[entity.prop]?.behavior;
    add({ layer: 'entities', id: entity.id ?? null, ref: `${entity.prop} at ${entity.x},${entity.z} ${entity.side}`, label: `${name} (${kind} ${entity.prop})`, x: entity.x, z: entity.z, side: entity.side,
      lines: [`${kind}: ${entity.prop}`, `side: ${entity.side}`, ...(behavior?.type ? [`behaviour: ${behavior.type}`] : []), ...(entity.state ? [`state: ${JSON.stringify(entity.state)}`] : [])] });
  }
  for (const door of level.doors ?? []) {
    const kind = own(books.doors?.[door.door]), key = door.key !== undefined ? door.key : kind.key, state = own(door.state);
    add({ layer: 'doors', id: door.id ?? null, ref: `${door.door} at ${door.x},${door.z}`, label: `${door.name ?? door.door} (door ${door.door})`, x: door.x, z: door.z,
      lines: [`state: ${state.locked ? 'locked' : state.open ? 'open' : 'closed'}`, `key: ${key ?? 'none'}`, ...((door.hidden ?? kind.hidden) ? ['hidden until found'] : [])] });
  }
  (level.monsters ?? []).forEach((m, i) => add({ layer: 'monsters', id: m.id ?? null, ref: `monster ${i}`, label: `${m.name ?? m.monster} (monster ${m.monster})`, x: m.x, z: m.z, dir: m.dir ?? 0,
    lines: [`monster: ${m.monster}`, `facing: ${facing(m.dir ?? 0)}`, ...(m.hp ? [`hp: ${m.hp}`] : []), ...(m.tactics?.type ? [`tactics: ${m.tactics.type}`] : []), ...(m.sight ? [`sight: ${m.sight}`] : [])] }));
  (level.traps ?? []).forEach((t, i) => add({ layer: 'traps', id: null, ref: `trap ${i}`, label: `${t.name} (trap)`, x: t.x, z: t.z,
    lines: [`damage: ${t.damage}`, ...(t.type ? [`type: ${t.type}`] : []), ...(t.hint ? [`hint: ${t.hint}`] : [])] }));
  (level.triggers ?? []).forEach((t, i) => {
    const lines = [`on: ${t.on}`, ...(t.side ? [`side: ${t.side}`] : []), ...(t.flag ? [`flag: ${t.flag}`] : []), ...(t.when ? ['has a condition'] : [])];
    const thing = { layer: 'triggers', id: null, ref: `trigger ${i}`, label: `trigger ${i} (${t.on})`, x: t.x, z: t.z, side: t.side ?? null, lines };
    add(thing, Number.isInteger(t.x) && Number.isInteger(t.z) ? things : unplaced);
  });
  (level.exits ?? []).forEach((e, i) => add({ layer: 'exits', id: null, ref: `exit ${i}`, label: e.worldMap ? 'exit to the world map' : `exit to ${e.to}`, x: e.x, z: e.z, dir: e.dir,
    lines: [e.worldMap ? 'opens the world map' : `to: ${e.to}`, `facing: ${facing(e.dir)}`, ...(e.spawn ? [`arrives at: ${e.spawn.x},${e.spawn.z}`] : []), ...(e.message ? [`message: ${e.message}`] : [])] }));
  add({ layer: 'start', id: null, ref: 'start', label: 'where the hero starts', x: level.start.x, z: level.start.z, dir: level.start.dir ?? 0, lines: [`facing: ${facing(level.start.dir ?? 0)}`] });
  const counts = Object.fromEntries(LAYERS.map(layer => [layer, things.filter(t => t.layer === layer).length]));
  return { id, name: level.name ?? id, error: null, width: Math.max(0, ...level.tiles.map(r => r.length)), height: level.tiles.length, tiles, things, unplaced, start: level.start, counts };
}

// Every level of a campaign (what the engine resolves when a game starts) as a map, by id. A level that does not resolve (or
// cannot be drawn) does not stop the others: its entry is { id, name: id, error: the message, width: 0, height: 0, tiles: [], ... }.
export function campaignMaps(campaign, books) {
  return Object.fromEntries(Object.entries(campaign.levels).map(([id, def]) => {
    try { return [id, levelMap(id, resolveLevel(id, def, books), books)]; }
    catch (error) {
      return [id, { id, name: id, error: error.message, width: 0, height: 0, tiles: [], things: [], unplaced: [], start: null, counts: Object.fromEntries(LAYERS.map(l => [l, 0])) }];
    }
  }));
}

// The things on one tile (those whose x, z it is), in layer order.
export const thingsAt = (map, x, z) => map.things.filter(t => t.x === x && t.z === z).sort((a, b) => LAYERS.indexOf(a.layer) - LAYERS.indexOf(b.layer));

// What to show when the pointer is over a tile: { title, lines }, the ids first. Wall tiles say what they are.
export function hoverInfo(map, x, z, layers = LAYERS) {
  const tile = map.tiles[z]?.[x];
  if (!tile) return null;
  const lines = [];
  for (const thing of thingsAt(map, x, z).filter(t => layers.includes(t.layer))) {
    lines.push(`${SINGULAR[thing.layer]}: ${thing.label}${thing.side ? ` [${thing.side}]` : ''}`);
    lines.push(`  id: ${thing.id ?? `(none; ${thing.ref})`}`, ...thing.lines.map(line => `  ${line}`));
  }
  return { title: `(${x}, ${z}) ${tile.kind === 'wall' ? `wall: ${tile.building ?? tile.char}` : tile.kind}`, lines };
}

// Where a click on a tile starts the game: a scenario ({ level, at: { x, z, dir } }, from a checkpoint when `from` is given,
// docs/engine/bots.md), or null for a wall or a doorway (the engine refuses both; it also refuses a tile a creature stands on,
// which only the engine's own check, scenarioSave, tells). The hero faces the first open neighbour (north first), else north.
export function startScenario(map, x, z, from) {
  if (map.tiles[z]?.[x]?.kind !== 'floor') return null;
  const open = [[0, -1], [1, 0], [0, 1], [-1, 0]].findIndex(([dx, dz]) => map.tiles[z + dz]?.[x + dx]?.kind === 'floor');
  return { ...(from ? { from } : {}), level: map.id, at: { x, z, dir: Math.max(0, open) } };
}
