// The image files an entry's art folder holds, with their sizes: the one table of what the loaders ask for. The compositor
// (loadSlotImages in compositor.js) requests exactly these files, a test holds it to that (tests/engine/art-slots.test.mjs),
// and the campaign art check reads this table (engine/dev/campaign-checks.js, docs/engine/campaign-checks.md).
//
//   artSlots(kind, entry, view?) -> [{ file, width, height, required }]
//
// `kind`: 'npc' | 'prop' (a billboard slot image per prop slot), 'building' | 'door' (a wall slot image per wall slot, or the
// billboard images of a thicket), 'monster' (four directions at every depth, and the animation sheets), 'environment'
// (floor and backdrop). `entry` is the merged book's entry (its `w`, `h`, `sideW`, `billboards`, `animations`, `backdrop`).
// `view`: the options of the level's view (`level.view`, see createView); slot sizes depend on it. `file` is a name in the
// entry's art folder (`entry.assets`). `width` and `height` are the pixels the painted image must have, or null when the
// loaders take any size (monster frames, the floor and the sky). `native` is the same size at the game's native scale, the
// canvas width VIEW_W over the view's width (half, for the default 640 x 360 view): the game draws the view onto a 320 x 180
// canvas, so art baked at that scale lands 1:1, and Ravensmoor's forest props are (docs/art/rebake.md); either size is right. `required` is false for a file the game does without
// (a monster's animation sheet: it falls back to its still frames).
import { ART_DEPTH } from './far-slots.js';
import { createView } from './view.js';
import { VIEW_W } from '../ui/screen.js';

const views = new Map();
const viewOf = options => { const key = JSON.stringify(options ?? {}); if (!views.has(key)) views.set(key, createView(options)); return views.get(key); };
const slot = (file, width = null, height = null, required = true, k = 1) =>
  ({ file, width, height, required, native: width ? { width: width * k, height: height * k } : null });

export function artSlots(kind, entry, view) {
  const v = viewOf(view);
  if (kind === 'npc' || kind === 'prop') {
    return v.propSlots(entry.w, entry.h, entry.sideW).list.filter(s => !s.borrows && s.d <= ART_DEPTH)
      .map(s => slot(`${s.id}.png`, Math.round(s.full.w), Math.round(s.full.h), true, VIEW_W / v.V.W));
  }
  if (kind === 'building' || kind === 'door') {
    if (entry.billboards) return [...new Set(entry.billboards.map(b => b.image))].map(image => slot(image));
    return v.wallSlots.filter(s => s.d <= ART_DEPTH).map(s => slot(`${s.id}.png`, s.w, s.h, true, VIEW_W / v.V.W));
  }
  if (kind === 'monster') {
    const found = [];
    for (let d = 0; d <= Math.min(ART_DEPTH, v.V.maxDepth); d++) {
      for (const direction of ['front', 'back', 'left', 'right']) found.push(slot(`${direction}-d${d}.png`));
      if (entry.animations) found.push(slot(`animation-d${d}.png`, null, null, false));
    }
    return found;
  }
  if (kind === 'environment') {
    return [slot('floor.png'), ...(entry.backdrop === true ? [...'NESW'].map(dir => slot(`backdrop-${dir}.png`)) : [])];
  }
  throw new Error(`artSlots: unknown kind "${kind}" (npc, prop, building, door, monster or environment)`);
}
