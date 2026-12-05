// What the player should notice without reading the log (docs/engine/ui.md): banners (a new level, a quest), shown one
// after another, and the HUD's short cues for gold gained and damage taken. Presentation only; no DOM, time is passed in.
//
//   const notices = createNotices({ onShow })     // onShow(notice) when a banner appears: its sound goes with it
//   notices.push({ text, colour, sound, key? })   // a queued notice with the same `key` is replaced by this one
//   notices.gold(qty) / notices.hurt()
//   notices.update(now, held)                     // every frame; while `held` (nobody can see them) banners and gold wait
//   notices.drawBanner(kit, overMenu)             // at the origin of the 320x180 scene
//   notices.gained / notices.hurting              // what the HUD shows: the gold just gained (0: none), a blow just taken

import { THEME, fitText } from './canvas.js';

export const BANNER_MS = 2000, GOLD_MS = 1600, HURT_MS = 300;
const STEP_MS = 100; // the most one frame ages a cue: a pause (a hidden page, a phone held upright) does not use it up

export function createNotices({ onShow = () => {} } = {}) {
  let queue = [], current = null, age = 0, gained = 0, goldLeft = 0, hurtLeft = 0, last = null;
  return {
    push(notice) {
      const at = notice.key ? queue.findIndex(n => n.key === notice.key) : -1;
      if (at >= 0) queue[at] = notice; else queue.push(notice);
    },
    gold(qty) { gained += qty; goldLeft = GOLD_MS; },
    hurt() { hurtLeft = HURT_MS; },
    update(now, held = false) {
      const step = last === null ? 0 : Math.min(STEP_MS, Math.max(0, now - last));
      last = now;
      hurtLeft -= step; // the blow is now, seen or not: it must not linger behind the defeat screen
      if (held) return;
      goldLeft -= step;
      if (goldLeft <= 0) gained = 0;
      if (current && (age += step) >= BANNER_MS) current = null;
      if (!current && queue.length) { current = queue.shift(); age = 0; onShow(current); }
    },
    clear() { queue = []; current = null; gained = 0; goldLeft = hurtLeft = 0; },
    get banner() { return current; },
    get gained() { return gained; },
    get hurting() { return hurtLeft > 0; },
    // The banner: one line centred at the top of the scene. Over a menu it takes the title's place, on two lines, and
    // leaves the title bar's news (ui/menus.js, right of x 154) and the Close button in view.
    // It registers no region, so a press goes to what is under it.
    drawBanner(kit, overMenu = false) {
      if (!current) return;
      // "Quest completed: The Raven Seal" breaks after its label.
      const lines = (overMenu ? current.text.split(/(?<=^[^:!]*[:!]) /) : [current.text]).map(line => fitText(line, overMenu ? 140 : 250));
      const w = overMenu ? 146 : kit.width(lines[0]) + 16, x = overMenu ? 5 : Math.round((320 - w) / 2);
      const y = overMenu ? 3 : 5; // the two lines end above where a screen's content starts to be read (y 22)
      kit.frame(x, y, w, overMenu ? 19 : 13, { fill: THEME.well, edge: current.colour });
      lines.forEach((line, i) => kit.text(line, x + Math.round(w / 2), (overMenu ? 4 : 8) + 9 * i, current.colour, { align: 'center' }));
    },
  };
}
