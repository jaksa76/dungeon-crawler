import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveLevel } from '../../engine/core/levels.js';
import { engineBooks } from '../support.mjs';


const square = {
  name: 'Test square', environment: 'town',
  legend: { '.': 'floor', '#': 'stone-wall', D: 'house-door' },
  tiles: ['#D#', '#.#', '###'],
  start: { x: 1, z: 1, dir: 0 },
  entities: [{ id: 'box', prop: 'chest', x: 1, z: 1, side: 'N' }, { npc: 'guard', name: 'a guard', x: 1, z: 1, side: 'W' }],
};
const resolve = (changes = {}) => resolveLevel('square', { ...square, ...changes }, engineBooks);

test('a level names buildings, props, NPCs and its environment by id, and gets their art folders', () => {
  const { level, tileTypes, props, environment } = resolve();
  assert.deepEqual(tileTypes['.'], { floor: true });
  assert.equal(tileTypes.D.art, 'house-door'); assert.match(tileTypes.D.assets, /engine\/assets\/walls\/house-door\/$/);
  assert.match(props.chest.assets, /engine\/assets\/props\/chest\/$/);
  assert.match(props.guard.assets, /engine\/assets\/npcs\/guard\/$/);
  assert.deepEqual(level.entities.map(e => e.prop), ['chest', 'guard']);
  assert.equal(environment.backdrop, true); assert.equal(level.atmosphere, undefined);
});

test('a dungeon environment brings its darkness and fog of war, and a level may override them', () => {
  const dark = resolve({ environment: 'dungeon' });
  assert.ok(dark.level.atmosphere && dark.level.exploration.radius > 0);
  assert.equal(dark.environment.backdrop, false);
  assert.equal(resolve({ environment: 'dungeon', exploration: { radius: 1 } }).level.exploration.radius, 1);
});

test('forest fog allows a sky while ordinary dungeon fog hides backdrops', () => {
  const forest = resolve({ environment: 'forest' });
  assert.equal(forest.level.atmosphere.showBackdrop, true);
  assert.match(forest.environment.backdrop, /forest\/backdrop\.png$/);
  assert.equal(resolve({ environment: 'dungeon', backdrop: forest.environment.backdrop }).environment.backdrop, false);
});

test('the cave is a dark, fogged environment with its own rock walls, ceiling backdrop and props', () => {
  const cave = resolve({ environment: 'cave', legend: { '.': 'floor', '#': 'cave-rock', C: 'cave-crystal-rock' }, tiles: ['#C#', '#.#', '###'],
    entities: [{ prop: 'cave-stalagmites', x: 1, z: 1, side: 'W' }, { prop: 'cave-pool', x: 1, z: 1, side: 'S' }, { prop: 'cave-crystals', x: 1, z: 1, side: 'E' },
      { prop: 'cave-brazier', x: 1, z: 1, side: 'N' }] });
  assert.match(cave.environment.assets, /environments\/cave\/$/);
  assert.match(cave.environment.backdrop, /cave\/backdrop\.png$/);
  assert.equal(cave.level.atmosphere.showBackdrop, true);
  assert.ok(cave.level.atmosphere.far > cave.level.atmosphere.near && cave.level.exploration.radius > 0);
  assert.match(cave.tileTypes['#'].assets, /walls\/cave-rock\/$/);
  assert.match(cave.tileTypes.C.assets, /walls\/cave-crystal-rock\/$/);
  assert.match(cave.props['cave-pool'].assets, /props\/cave-pool\/$/);
});

test('the catacomb is a dark, fogged environment with its own masonry walls, vault backdrop and props', () => {
  const catacomb = resolve({ environment: 'catacomb', legend: { '.': 'floor', '#': 'catacomb-wall', N: 'catacomb-niches', C: 'catacomb-crypt' }, tiles: ['#N#', '#.C', '###'],
    entities: [{ prop: 'catacomb-sarcophagus', x: 1, z: 1, side: 'W' }, { prop: 'catacomb-candelabrum', x: 1, z: 1, side: 'S' }, { prop: 'catacomb-skulls', x: 1, z: 1, side: 'N' }] });
  assert.match(catacomb.environment.assets, /environments\/catacomb\/$/);
  assert.match(catacomb.environment.backdrop, /catacomb\/backdrop\.png$/);
  assert.equal(catacomb.level.atmosphere.showBackdrop, true);
  assert.ok(catacomb.level.atmosphere.far > catacomb.level.atmosphere.near && catacomb.level.exploration.radius > 0);
  assert.match(catacomb.tileTypes.N.assets, /walls\/catacomb-niches\/$/);
  assert.match(catacomb.tileTypes.C.assets, /walls\/catacomb-crypt\/$/);
  assert.match(catacomb.props['catacomb-sarcophagus'].assets, /props\/catacomb-sarcophagus\/$/);
});

test('the castle is a dim, warm, fogged environment with its own ashlar walls, timber ceiling and props', () => {
  const castle = resolve({ environment: 'castle', legend: { '.': 'floor', '#': 'castle-wall', B: 'castle-banner', P: 'castle-tapestry', T: 'castle-torch', S: 'castle-slit' }, tiles: ['#BT', 'P.S', '###'],
    entities: [{ prop: 'castle-throne', x: 1, z: 1, side: 'N' }, { prop: 'castle-table', x: 1, z: 1, side: 'W' }, { prop: 'castle-armour', x: 1, z: 1, side: 'S' }] });
  assert.match(castle.environment.assets, /environments\/castle\/$/);
  assert.match(castle.environment.backdrop, /castle\/backdrop\.png$/);
  assert.equal(castle.level.atmosphere.showBackdrop, true);
  assert.ok(castle.level.atmosphere.far > castle.level.atmosphere.near && castle.level.exploration.radius > 0);
  assert.match(castle.tileTypes.B.assets, /walls\/castle-banner\/$/);
  assert.match(castle.tileTypes.S.assets, /walls\/castle-slit\/$/);
  assert.match(castle.tileTypes.P.assets, /walls\/castle-tapestry\/$/);
  assert.match(castle.props['castle-table'].assets, /props\/castle-table\/$/);
});

test('the sewer is a murky, fogged environment with its own brick walls, brick vault and props', () => {
  const sewer = resolve({ environment: 'sewer', legend: { '.': 'floor', '#': 'sewer-wall', O: 'sewer-outflow', G: 'sewer-grate', L: 'sewer-ladder' }, tiles: ['#OG', 'L.#', '###'],
    entities: [{ prop: 'sewer-lantern', x: 1, z: 1, side: 'N' }, { prop: 'sewer-gate', x: 1, z: 1, side: 'W' }, { prop: 'sewer-nest', x: 1, z: 1, side: 'S' }] });
  assert.match(sewer.environment.assets, /environments\/sewer\/$/);
  assert.match(sewer.environment.backdrop, /sewer\/backdrop\.png$/);
  assert.equal(sewer.level.atmosphere.showBackdrop, true);
  assert.ok(sewer.level.atmosphere.far > sewer.level.atmosphere.near && sewer.level.exploration.radius > 0);
  assert.match(sewer.tileTypes.O.assets, /walls\/sewer-outflow\/$/);
  assert.match(sewer.tileTypes.G.assets, /walls\/sewer-grate\/$/);
  assert.match(sewer.tileTypes.L.assets, /walls\/sewer-ladder\/$/);
  assert.match(sewer.props['sewer-gate'].assets, /props\/sewer-gate\/$/);
});

test('creatures, doors and things are placements, checked when the level is resolved', () => {
  const { level } = resolve({ monsters: [{ monster: 'rat', id: 'rat-1', x: 1, z: 1, dir: 2 }], doors: [{ door: 'iron-door', id: 'gate', x: 1, z: 0 }],
    tiles: ['#.#', '#.#', '###'], start: { x: 1, z: 1, dir: 0 }, entities: [] });
  assert.deepEqual(level.monsters, [{ monster: 'rat', id: 'rat-1', x: 1, z: 1, dir: 2 }]);
  assert.equal(level.doors[0].id, 'gate');
  assert.throws(() => resolve({ doors: [{ door: 'iron-door', x: 0, z: 0 }] }), /not on a floor tile/);
  assert.throws(() => resolve({ doors: [{ door: 'portcullis', x: 1, z: 1 }] }), /unknown door/);
  assert.throws(() => resolve({ doors: [{ door: 'iron-door', x: 1, z: 1 }] }), /player's entrance/);
});

test('unknown names and unmapped map characters are errors', () => {
  assert.throws(() => resolve({ environment: 'moon' }), /unknown environment/);
  assert.throws(() => resolve({ legend: { ...square.legend, D: 'castle' } }), /unknown building/);
  assert.throws(() => resolve({ tiles: ['#X#', '#.#', '###'] }), /not in the legend/);
  assert.throws(() => resolve({ entities: [{ prop: 'throne', x: 1, z: 1, side: 'N' }] }), /unknown prop/);
  assert.throws(() => resolve({ entities: [{ npc: 'king', x: 1, z: 1, side: 'N' }] }), /unknown NPC/);
  assert.throws(() => resolve({ entities: [{ prop: 'chest', npc: 'guard', x: 1, z: 1, side: 'N' }] }), /one of prop or npc/);
  assert.throws(() => resolve({ monsters: [{ monster: 'dragon', x: 1, z: 1 }] }), /unknown monster/);
  assert.throws(() => resolve({ entities: [{ prop: 'chest', x: 1, z: 1 }] }), /needs a side/);
  assert.throws(() => resolve({ entities: [{ prop: 'chest', x: 0, z: 0, side: 'N' }] }), /not on a floor tile/);
  assert.throws(() => resolve({ entities: [{ prop: 'chest', x: 1, z: 1, side: 'N' }, { prop: 'barrel', x: 1, z: 1, side: 'N' }] }), /two things on the N side/);
  assert.throws(() => resolve({ entities: [{ prop: 'chest', x: 1, z: 1, side: 'N', behavior: { type: 'dance' } }] }), /unknown behavior/);
});

test('entity ids are optional but unique within a level', () => {
  assert.doesNotThrow(() => resolve());
  assert.throws(() => resolve({ entities: [...square.entities, { id: 'box', prop: 'barrel', x: 1, z: 1, side: 'S' }] }), /used twice/);
});
