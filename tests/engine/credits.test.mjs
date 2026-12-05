import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { creditEntries, engineCredits, drawCredits } from '../../engine/ui/credits.js';
import { createMenus } from '../../engine/ui/menus.js';

test('a campaign\'s credits come first, and the engine adds its own', () => {
  const own = { title: 'Engine', text: 'Written by the campaign.' };
  const entries = creditEntries({ title: 'Ravensmoor', credits: [own, engineCredits[0]] });
  assert.deepEqual(entries.slice(0, 3), [{ heading: 'Ravensmoor' }, own, engineCredits[0]]);
  assert.deepEqual(entries.slice(3), [{ heading: 'Dungeon Crawler engine' }, ...engineCredits], 'a campaign cannot replace them');
});

test('a campaign without credits still shows the engine\'s', () => {
  assert.deepEqual(creditEntries({ title: 'Bare' }), [{ heading: 'Dungeon Crawler engine' }, ...engineCredits]);
});

test('every source of the engine\'s sounds is credited', () => {
  const file = fs.readFileSync(new URL('../../engine/assets/sound/CREDITS.md', import.meta.url), 'utf8');
  const rows = file.split('\n').filter(line => line.startsWith('| ') && line.includes('http'));
  assert.ok(rows.length, 'the table was read');
  const text = engineCredits.map(c => c.text).join('\n');
  for (const row of rows) {
    const [, , pack, author] = row.split('|').map(cell => cell.trim());
    assert.ok(text.includes(pack) && text.includes(author), `${pack} by ${author}`);
  }
});

// The menus as far as these need them: nothing is drawn.
const menusFor = () => createMenus({ kit: { resetScroll() {} }, hero: { attrs: {} } });

test('the credits wait for the ending to go, whatever replaces it', () => {
  const menus = menusFor();
  menus.open('The end', 'It is over.', 'ending');
  menus.creditsAfterEnding();
  menus.settle();
  assert.equal(menus.kind, 'ending');
  menus.openLog(); menus.settle(); // a menu key over the ending
  assert.equal(menus.kind, 'log');
  menus.showDialogue({ title: 'Stranger', text: 'One more thing.', choices: [] }, () => {}); menus.settle();
  assert.equal(menus.kind, 'dialogue');
  menus.close(); menus.settle();
  assert.equal(menus.kind, 'credits');
  menus.close(); menus.settle();
  assert.equal(menus.kind, null, 'once only');
});

test('loading a save drops credits still owed', () => {
  const menus = menusFor();
  menus.creditsAfterEnding(); menus.dropCredits(); menus.settle();
  assert.equal(menus.kind, null);
});

test('a long heading or section title wraps instead of running off the screen', () => {
  const drawn = [];
  const kit = { LINE: 9, fill() {}, text: line => drawn.push(line), paragraph: (text, x, y, w) => { drawn.push(text); return 9 * Math.ceil(text.length * 5 / w); } };
  const long = 'The Exceedingly Long Chronicle of the Raven Seal and the Quiet Bell';
  const short = drawCredits(kit, [{ heading: 'Short' }], 200);
  drawn.length = 0;
  const height = drawCredits(kit, [{ heading: long }], 200);
  assert.ok(drawn.length > 1 && drawn.every(line => line.length * 5 <= 192));
  assert.equal(drawn.join(' '), long.toUpperCase());
  assert.equal(height, short + 9 * (drawn.length - 1));
});
