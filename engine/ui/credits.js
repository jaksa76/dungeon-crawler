// The credits: a campaign's own (`credits: [{ title, text }]` in its campaign), then the engine's, which are always
// shown. Reached from the main menu (ui/title-screen.js) and after the ending (a menu, see ui/menus.js).
// Up and Down scroll both. Only what the
// repository records belongs here: keep it in step with the CREDITS.md files beside the assets.
//
//   creditEntries({ title, credits })      -> [{ heading } | { title, text }], in the order shown
//   drawCredits(kit, entries, width)       draws them from the top of a scroll area, returns their height
//   createCreditsScreen({ kit, entries })  the in-game screen, in the 320x180 panel; scrollBy(pixels)

import { THEME, wrapText } from './canvas.js';

export const engineCredits = [
  { title: 'Sound effects (CC0)', text: '"50 RPG sound effects" by Kenney (www.kenney.nl)\n"80 CC0 RPG SFX" by rubberduck\nFrom OpenGameArt.org' },
  { title: 'Font', text: 'X11 misc-fixed 5x8, public domain.' },
  { title: 'Art', text: "Made with AI image generation, OpenAI's tools among them, and the engine's own art tools." },
];

export function creditEntries({ title = 'The game', credits = [] } = {}) {
  return [
    ...(credits.length ? [{ heading: title }, ...credits] : []),
    { heading: 'Dungeon Crawler engine' }, ...engineCredits,
  ];
}

export function drawCredits(kit, entries, width) {
  const centre = Math.floor(width / 2);
  let y = 2;
  for (const entry of entries) {
    if (entry.heading) {
      const lines = wrapText(entry.heading.toUpperCase(), width - 8); // a long game title takes more than one
      lines.forEach((line, i) => kit.text(line, centre, y + 2 + i * kit.LINE, THEME.white, { align: 'center' }));
      const height = lines.length * kit.LINE;
      kit.fill(4, y + 3 + height, width - 8, 1, THEME.frameLo);
      y += 9 + height;
      continue;
    }
    if (entry.title) y += kit.paragraph(entry.title, 4, y, width - 8, THEME.select) + 2;
    y += kit.paragraph(entry.text ?? '', 4, y, width - 8, THEME.text) + 7;
  }
  return y;
}

export function createCreditsScreen({ kit, entries }) {
  return {
    kind: 'credits', title: 'Credits',
    scrollBy(by) { const s = kit.scrollState('credits'); if (s) s.y += by; }, // kept in range as it is drawn
    draw() { kit.scroll('credits', 5, 20, 310, 155, width => drawCredits(kit, entries, width)); },
  };
}
