// The ?scenario= parameter: a scenario of the campaign (a checkpoint played in the page, plus changes) starts the
// game; a state the rules refuse is reported on the page; without the parameter nothing of it is fetched; saves are left alone.
// Start a static server at the repo root, then: node tests/browser/scenario.browser.mjs (SCREENSHOT_DIR for pictures)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const base = process.env.TEST_URL || 'http://127.0.0.1:8000';
const errors = [], fetched = [];
const open = async (query, { wait = true } = {}) => {
  const context = await browser.newContext({ viewport: { width: 1100, height: 800 } });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => fetched.push(r.url()));
  await page.goto(`${base}/games/ravensmoor/${query}`);
  await page.waitForFunction(() => window.__stage);
  if (wait) await page.waitForFunction(() => window.__game2d?.phase === 'playing', null, { timeout: 30000 });
  return page;
};
const shot = async (page, name) => { if (process.env.SCREENSHOT_DIR) await page.locator('canvas').screenshot({ path: `${process.env.SCREENSHOT_DIR}/scenario-${name}.png` }); };
try {
  // A named scenario: the Undercrypt with the village chest's gear, from the checkpoint played in the page.
  let page = await open('?scenario=undercrypt-geared');
  assert.equal(await page.evaluate(() => __game2d.session.levelId), 'dungeon');
  assert.equal(await page.evaluate(() => __game2d.equipment.worn.weapon), 'iron-mace');
  assert.equal(await page.evaluate(() => __game2d.session.quests.status('raven-seal')), 'search');
  assert.ok(fetched.some(url => url.endsWith('/games/ravensmoor/scenarios.js')), 'the scenario files are fetched when asked for');
  await shot(page, 'undercrypt-geared');
  // Changes as JSON on a checkpoint: level, gold, items.
  page = await open(`?scenario=${encodeURIComponent(JSON.stringify({ from: 'has-warden-key', hero: { level: 4 }, gold: 321, items: [{ item: 'torch' }] }))}`);
  assert.equal(await page.evaluate(() => __game2d.hero.level), 4);
  assert.equal(await page.evaluate(() => __game2d.session.wallet.amount), 321);
  assert.equal(await page.evaluate(() => __game2d.inventory.count('key')), 1);
  await shot(page, 'json-changes');
  // It plays without saving: no slot is written, and the scenario's own state is not offered as a save.
  await page.waitForTimeout(500);
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ravensmoor'))), [], 'nothing is saved');
  // A state a real game cannot reach is refused, naming the rule.
  page = await open(`?scenario=${encodeURIComponent(JSON.stringify({ from: 'in-undercrypt', items: [{ item: 'raven-seal' }] }))}`, { wait: false });
  await page.waitForFunction(() => /not a state the game can reach/.test(document.getElementById('status').textContent), null, { timeout: 30000 });
  const text = await page.evaluate(() => document.getElementById('status').textContent);
  assert.match(text, /one-of-a-kind-items/);
  // The error screen shows the whole of a long message: it scrolls, to the end by keys, wheel or Home/End; a short one just sits there.
  const fail = p => p.evaluate(() => { const s = __stage.kit.scrollState('fail'); return s && { y: s.y, max: s.max, height: s.height, status: document.getElementById('status').textContent }; });
  await shot(page, 'refused');
  page = await open(`?scenario=${'a-very-long-scenario-name-'.repeat(2)}${'x'.repeat(900)}`, { wait: false }); // a long unbroken token, cut by character
  await page.waitForFunction(() => __stage.kit.scrollState('fail'), null, { timeout: 30000 });
  const long = await fail(page);
  assert.ok(long.max > 0, `a long message is longer than the box (${JSON.stringify(long)})`);
  await shot(page, 'refused-top');
  // The text itself is drawn: record what goes through kit.text, and the last line shows once the end is reached.
  await page.evaluate(() => { const k = __stage.kit, t = k.text; window.__drawn = []; k.text = (s, ...a) => { __drawn.push(s); return t(s, ...a); }; });
  const drawn = async () => { await page.waitForTimeout(200); const d = await page.evaluate(() => { const r = __drawn.join('\n'); __drawn.length = 0; return r; }); return d; };
  await drawn();
  await page.keyboard.press('PageDown'); await page.waitForTimeout(200);
  assert.ok((await fail(page)).y > 0, 'Page Down scrolls');
  await page.keyboard.press('End'); await page.waitForTimeout(200);
  assert.equal((await fail(page)).y, long.max, 'End reaches the last line');
  assert.match(await drawn(), /snake-duel\)/, 'the last line is drawn');
  assert.ok(long.status.includes('snake-duel).') && long.status.includes('x'.repeat(900)), 'the status line holds the whole text');
  await shot(page, 'refused-end');
  await page.keyboard.press('Home'); await page.waitForTimeout(200);
  assert.equal((await fail(page)).y, 0);
  const box = await page.locator('canvas').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.wheel(0, 40); await page.waitForTimeout(200);
  assert.ok((await fail(page)).y > 0, 'the wheel scrolls');
  assert.ok((await page.evaluate(() => __stage.kit.regions())).some(r => r.title === 'Reload'), 'Reload stays on screen');
  page = await open('?scenario=nope', { wait: false });
  await page.waitForFunction(() => __stage.kit.scrollState('fail'), null, { timeout: 30000 });
  assert.equal((await fail(page)).max, 0, 'a short message does not scroll');
  await shot(page, 'short');
  await page.waitForFunction(() => /No scenario "nope"/.test(document.getElementById('status').textContent), null, { timeout: 30000 });
  // Without the parameter, none of it is loaded and the game opens on the main menu.
  fetched.length = 0;
  page = await open('', { wait: false });
  await page.waitForTimeout(1500);
  assert.deepEqual(fetched.filter(url => /games\/ravensmoor\/(scenarios|dev|milestones)\.js/.test(url)), [], 'a normal page does not fetch the dev files');
  assert.ok(await page.evaluate(() => __stage.kit.regions().some(r => r.title === 'New game')), 'the main menu');
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
console.log('ok');
