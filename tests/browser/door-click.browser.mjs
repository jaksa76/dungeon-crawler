// Pointing at a shut door uses it, as Use does (TODO-52): the Undercrypt's warded gate opens for its key on a click or
// a tap. Start a static server at the repo root, then: node tests/browser/door-click.browser.mjs
// SHOTS=<dir> also saves screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const base = process.env.TEST_URL || 'http://127.0.0.1:8000';
const errors = [];
// The hero stands at (x, z) facing dir in the Undercrypt, with no creatures about.
async function fixture({ x, z, dir }, mobile = false) {
  const page = await browser.newPage(mobile ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : { viewport: { width: 1100, height: 800 } });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${base}/games/ravensmoor/?level=dungeon`);
  await page.waitForFunction(() => window.__game2d?.phase === 'playing', null, { timeout: 20000 });
  await page.evaluate(at => { __game2d.monsters.actors.splice(0); Object.assign(__game2d.p, at); }, { x, z, dir: (dir + 1) % 4 });
  await page.keyboard.press('KeyQ'); await page.waitForTimeout(700); // turn to face `dir`, which draws the new view
  return page;
}
// The middle of the scene, where the face of the tile ahead is.
const middle = page => page.evaluate(() => { const v = __game2d.ui.spec.view; return __game2d.ui.client(v.x + v.w / 2, v.y + v.h / 2); });
const gate = page => page.evaluate(() => ({ ...__game2d.things.find('dungeon', 'seal-gate').state }));
const shoot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
try {
  for (const mobile of [false, true]) {
    const label = mobile ? 'mobile' : 'desktop';
    const page = await fixture({ x: 15, z: 15, dir: 2 }, mobile);
    const p = await middle(page);
    const press = () => mobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y);
    await press(); await page.waitForTimeout(300);
    assert.equal((await gate(page)).open, false, `${label}: without the key the gate stays shut`);
    assert.ok(await page.evaluate(() => __game2d.session.messages.some(m => /locked/.test(m.text ?? m))), `${label}: it says it is locked`);
    await page.evaluate(() => __game2d.inventory.add('key', 1));
    if (!mobile) {
      await page.mouse.move(p.x, p.y); await page.waitForTimeout(200);
      assert.equal(await page.locator('#game').evaluate(e => e.title), 'Use the warded gate');
    }
    await shoot(page, `${label}-gate-shut`);
    await press(); await page.waitForTimeout(700);
    assert.deepEqual(await gate(page), { open: true, locked: false, revealed: true }, `${label}: the key opens the clicked gate`);
    await shoot(page, `${label}-gate-open`);
    await page.close();
  }
  // A hidden door gives nothing away to the pointer.
  const page = await fixture({ x: 3, z: 15, dir: 2 });
  const p = await middle(page);
  await page.mouse.move(p.x, p.y); await page.waitForTimeout(200);
  assert.equal(await page.locator('#game').evaluate(e => e.title), '');
  await page.mouse.click(p.x, p.y); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => __game2d.things.find('dungeon', 'secret-passage').state.open), false);
  // Once found (and shut again) it is a door like any other, though it has no name of its own.
  await page.keyboard.press('Space'); await page.waitForTimeout(500);
  await page.keyboard.press('Space'); await page.waitForTimeout(500);
  await page.mouse.move(p.x + 2, p.y); await page.waitForTimeout(200);
  assert.equal(await page.locator('#game').evaluate(e => e.title), 'Use the door');
  assert.deepEqual(errors, []);
  console.log('door click: ok');
} finally { await browser.close(); }
