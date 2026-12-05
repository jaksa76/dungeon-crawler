// Taking a container's last item closes its window (TODO-53), by Take or Take all; with something left it stays open,
// and an empty container still opens. Start a static server at the repo root, then: node tests/browser/container-close.browser.mjs
// SHOTS=<dir> also saves screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const base = process.env.TEST_URL || 'http://127.0.0.1:8000';
const errors = [];
try {
  for (const mobile of [false, true]) {
    const label = mobile ? 'mobile' : 'desktop';
    const context = await browser.newContext(mobile ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : { viewport: { width: 1100, height: 800 } });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`${base}/games/ravensmoor/?level=village`);
    await page.waitForFunction(() => window.__game2d?.phase === 'playing', null, { timeout: 20000 });
    const shoot = async name => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${label}-${name}.png` }); };
    const kind = () => page.evaluate(() => __game2d.ui.menus.kind);
    const left = () => page.evaluate(() => __game2d.session.openBox.stacks.length);
    // Press the first region on the canvas that `key` or `title` names.
    const press = async ({ key, title }) => {
      const p = await page.evaluate(({ key, title }) => {
        const r = __game2d.ui.regions().find(r => (key ? r.key === key : r.title === title));
        return r && __game2d.ui.client(r.x + r.w / 2, r.y + r.h / 2);
      }, { key, title });
      assert.ok(p, `${label}: ${key ?? title} is on screen`);
      await (mobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
      await page.waitForTimeout(250);
    };
    const use = async () => { await page.keyboard.press('Space'); await page.waitForTimeout(300); };

    // The village chest, from in front of it.
    await page.evaluate(() => Object.assign(__game2d.p, { x: 3, z: 2, dir: 0 }));
    await use();
    assert.equal(await kind(), 'container');
    await press({ key: 'take:0' });
    assert.equal(await kind(), 'container', `${label}: with items left the window stays open`);
    await shoot('chest-items-left');
    while (await left() > 1) await press({ key: 'take:0' });
    assert.equal(await kind(), 'container');
    await press({ key: 'take:0' });
    assert.equal(await kind(), null, `${label}: taking the last item closes the window`);
    await shoot('chest-closed');
    await use();
    assert.equal(await kind(), 'container', `${label}: an empty container still opens`);
    await page.waitForTimeout(500);
    assert.equal(await kind(), 'container', `${label}: and stays open`);
    await shoot('chest-empty-reopened');
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);

    // Make room for one more thing (swords do not stack, so removing one frees its slot).
    const freeSlot = () => page.evaluate(() => __game2d.inventory.remove(__game2d.inventory.slots.findIndex(s => s?.id === 'rusty-sword'), 1));

    // A pile underfoot (where nothing else is in reach): Take all with a full pack, with room for part of it, then for all of it.
    await page.evaluate(() => {
      Object.assign(__game2d.p, { x: 2, z: 3, dir: 0 });
      __game2d.session.piles.set('village:2,3', [{ id: 'iron-sword', qty: 1 }, { id: 'iron-mace', qty: 1 }]);
      while (__game2d.inventory.add('rusty-sword', 1) === 0);
    });
    await use();
    assert.equal(await kind(), 'container');
    await press({ title: 'Take all' });
    assert.deepEqual([await kind(), await left()], ['container', 2], `${label}: a full pack leaves the window open`);
    await freeSlot();
    await press({ title: 'Take all' });
    assert.deepEqual([await kind(), await left()], ['container', 1], `${label}: a partial Take all leaves the window open`);
    await shoot('pile-partial');
    await freeSlot();
    await press({ title: 'Take all' });
    assert.equal(await kind(), null, `${label}: Take all that empties it closes the window`);
    await shoot('pile-closed');
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log('container close: ok');
} finally { await browser.close(); }
