# TODO-67: List the art slot files an NPC, prop or building needs

## Design

`engine/render/art-slots.js` holds `artSlots(kind, entry, view?)` -> `[{ file, width, height, required }]`, exported from
`engine/index.js` (it only imports the view and far-slots modules the game loads anyway; the checks module stays lazy).
Kinds: npc/prop (prop slots, sizes from the view), building/door (wall slots, or the billboard images of a thicket), monster
(four directions at d0..d3, animation sheets optional), environment (floor, backdrops). Sizes are null where the loaders take
any size (monster frames, floors, skies). The loaders stay as they are: a test stubs `Image` and proves `loadSlotImages`
requests exactly the files the table lists, at several view depths (walls, doors, billboard buildings, string backdrops).

`artProblems` uses the table per level (its `view`): a missing required file is named with its folder, a wrong-sized PNG is
reported with both sizes. `files` gains an optional `size(url)` (PNG header, 24 bytes) in `nodeFiles`; without it sizes are
skipped and the pure module stays Node-free. This replaces the "folder has a PNG" check and the hard-coded monster frames.

## Sizes

An image is right at the slot size or at the native scale (`VIEW_W / view width`, within a pixel): the forest props are baked
for the 320 x 180 canvas on purpose (tools/forest-art.mjs, docs/art/rebake.md), so they pass; every other size is reported, and
so is an existing file that is not a PNG. Ravensmoor and the engine's content pass with an empty art list.

## Files

- `engine/render/art-slots.js` (new), `engine/index.js`, `engine/dev/campaign-checks.js`, `engine/dev/node-files.js`
- `tests/engine/art-slots.test.mjs` (new), `tests/ravensmoor/validation.test.mjs`
- `docs/engine/content.md`, `docs/engine/campaign-checks.md`, `docs/campaign-guide.md`, `TODO.md`
