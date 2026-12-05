// The credits: from the main menu (button and keyboard) and after the ending, on a desktop and a phone held sideways.
// Start a static server at the repo root, then: node tests/browser/credits.browser.mjs (SCREENSHOT_DIR for pictures)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const base = process.env.TEST_URL || 'http://127.0.0.1:8000';
const errors = [];
const open = async (viewport, mobile, query = '') => {
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${base}/games/ravensmoor/${query}`);
  await page.waitForFunction(() => window.__stage);
  return page;
};
const find = (page, title) => page.evaluate(t => __stage.kit.regions().find(r => r.title === t) ?? null, title);
const press = async (page, region, mobile) => {
  const c = await page.evaluate(([x, y]) => { const b = __stage.canvas.getBoundingClientRect(); return { x: b.left + x * b.width / __stage.canvas.width, y: b.top + y * b.height / __stage.canvas.height }; }, [region.x + region.w / 2, region.y + region.h / 2]);
  if (mobile) await page.touchscreen.tap(c.x, c.y); else await page.mouse.click(c.x, c.y);
  await page.waitForTimeout(400);
};
const key = async (page, name) => { await page.keyboard.press(name); await page.waitForTimeout(400); };
const shot = async (page, name) => { if (process.env.SCREENSHOT_DIR) await page.locator('canvas').screenshot({ path: `${process.env.SCREENSHOT_DIR}/credits-${name}.png` }); };
const scrolled = (page, id) => page.evaluate(k => { const s = __stage.kit.scrollState(k); return { y: s.y, max: s.max }; }, id);
try {
  for (const [name, viewport, mobile] of [['desktop', { width: 1100, height: 800 }, false], ['phone', { width: 844, height: 390 }, true]]) {
    // From the main menu, and back
    let page = await open(viewport, mobile);
    await page.waitForTimeout(800);
    const button = await find(page, 'Credits');
    assert.ok(button, `${name}: the main menu has Credits`);
    assert.ok(button.y + button.h <= await page.evaluate(() => __stage.canvas.height), `${name}: on the canvas`);
    await shot(page, `${name}-main`);
    await press(page, button, mobile);
    assert.ok(await find(page, 'Back'), `${name}: the credits screen`);
    await shot(page, `${name}-title-top`);
    const { max } = await scrolled(page, 'title-credits');
    assert.ok(max > 0, `${name}: more than a screenful`);
    for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(200);
    assert.equal((await scrolled(page, 'title-credits')).y, max, `${name}: Down scrolls to the end and stops`);
    await shot(page, `${name}-title-end`);
    await press(page, await find(page, 'Back'), mobile);
    assert.ok(await find(page, 'New game'), `${name}: Back returns to the main menu`);
    await press(page, await find(page, 'Credits'), mobile);
    assert.equal((await scrolled(page, 'title-credits')).y, 0, `${name}: it opens at the top`);
    await key(page, 'Escape');
    assert.ok(await find(page, 'New game'), `${name}: so does Escape`);
    // Keyboard: Up from the first choice wraps to Credits, Enter opens it and Enter goes back
    await key(page, 'ArrowUp'); await key(page, 'Enter');
    assert.ok(await find(page, 'Back'), `${name}: chosen with the keyboard`);
    await key(page, 'Enter');
    assert.ok(await find(page, 'New game'));
    // A held Enter that leaves the credits does not go on to press the main menu's button
    await key(page, 'ArrowUp'); await key(page, 'Enter');
    await page.keyboard.down('Enter'); await page.waitForTimeout(400);
    await page.keyboard.down('Enter'); await page.waitForTimeout(400); // the repeat
    await page.keyboard.up('Enter');
    assert.ok(await find(page, 'New game'), `${name}: still on the main menu`);
    await page.context().close();

    // After the ending
    page = await open(viewport, mobile, '?level=village');
    await page.waitForFunction(() => window.__game2d?.phase === 'playing', null, { timeout: 20000 });
    const menu = () => page.evaluate(() => ({ kind: __game2d.ui.menus.kind, story: !!__game2d.ui.menus.story }));
    const ending = () => page.evaluate(async () => { const { ravenSealEnding } = await import('/games/ravensmoor/content/ending.js'); __game2d.game.showEnding(ravenSealEnding); });
    await ending();
    await page.waitForTimeout(800);
    assert.deepEqual(await menu(), { kind: null, story: true }, `${name}: the ending first`);
    await key(page, 'Enter');
    assert.deepEqual(await menu(), { kind: 'credits', story: false }, `${name}: then the credits`);
    await shot(page, `${name}-ending`);
    const at = () => page.evaluate(() => __stage.kit.scrollState('credits').y);
    await key(page, 'ArrowDown');
    assert.equal(await at(), 20, `${name}: Down scrolls`);
    await key(page, 'ArrowUp');
    assert.equal(await at(), 0, `${name}: and Up`);
    await key(page, 'Escape');
    assert.deepEqual(await menu(), { kind: null, story: false }, `${name}: Escape returns to play`);
    await ending(); await page.waitForTimeout(500);
    await key(page, 'Escape'); // skipping the ending still leads to the credits
    assert.equal((await menu()).kind, 'credits', `${name}: after a skipped ending too`);
    const close = await page.evaluate(() => __game2d.ui.regions().find(r => r.key === 'menu:close'));
    await press(page, close, mobile);
    assert.equal((await menu()).kind, null, `${name}: Close returns to play`);
    // An ending without a picture is a text screen; closing it leads to the credits
    await page.evaluate(() => __game2d.game.showEnding({ title: 'The end', text: 'It is over.' }));
    await page.waitForTimeout(300);
    assert.equal((await menu()).kind, 'ending');
    await key(page, 'Escape');
    assert.equal((await menu()).kind, 'credits', `${name}: after a text ending`);
    await key(page, 'Escape');
    // A menu key over a text ending: the credits follow that menu
    await page.evaluate(() => __game2d.game.showEnding({ title: 'The end', text: 'It is over.' }));
    await page.waitForTimeout(300);
    await key(page, 'KeyJ');
    assert.equal((await menu()).kind, 'journal');
    await key(page, 'Escape');
    assert.equal((await menu()).kind, 'credits', `${name}: after what replaced the ending`);
    await key(page, 'Escape');
    // A conversation that carries on after the ending, with a text ending and with a picture
    for (const picture of [false, true]) {
      await page.evaluate(async withPicture => {
        const { ravenSealEnding } = await import('/games/ravensmoor/content/ending.js');
        const ending = withPicture ? ravenSealEnding : { title: 'The end', text: 'It is over.' };
        __game2d.game.talk({ name: 'Stranger' }, { start: 'a', nodes: {
          a: { text: 'Is it done?', choices: [{ label: 'Done.', to: 'b', effect: game => game.showEnding(ending) }] },
          b: { text: 'Then farewell.', choices: [{ label: 'Farewell.' }] },
        } });
      }, picture);
      await page.waitForTimeout(400);
      const choose = async () => press(page, await page.evaluate(() => __game2d.ui.regions().find(r => r.key === 'choice:0')), mobile);
      await choose();
      if (picture) await key(page, 'Enter');
      assert.deepEqual(await menu(), { kind: 'dialogue', story: false }, `${name}: the conversation carries on`);
      await choose();
      assert.equal((await menu()).kind, 'credits', `${name}: and then the credits`);
      await key(page, 'Escape');
      assert.equal((await menu()).kind, null);
    }
    await page.context().close();
  }
  assert.deepEqual(errors, []);
  console.log('credits: ok');
} finally { await browser.close(); }
