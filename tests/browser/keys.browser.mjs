// The Keys screen (TODO-38): on a desktop, keys are changed there and the game, the HUD, the help, the journal and the page's
// key line follow; they are still there after a reload; reset brings the defaults back. A phone has no Keys button. Start a
// static server at the repo root, then: node tests/browser/keys.browser.mjs        SHOTS=<dir> also saves screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const base = process.env.TEST_URL || 'http://127.0.0.1:8000';
const errors = [];
try {
  const context = await browser.newContext({ viewport: { width: 1100, height: 800 } });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  const shoot = async (what, whole = false) => { if (process.env.SHOTS) await (whole ? page : page.locator('canvas')).screenshot({ path: `${process.env.SHOTS}/keys-${what}.png` }); };
  const playing = () => page.waitForFunction(() => window.__game2d?.phase === 'playing' && !__game2d.ui.fade, null, { timeout: 20000 });
  const settle = () => page.waitForTimeout(300);
  const regions = () => page.evaluate(() => __game2d.ui.regions());
  const region = async name => (await regions()).find(r => r.title === name || r.key === name);
  const press = async name => {
    const r = typeof name === 'string' ? await region(name) : name;
    assert.ok(r, `there is a ${name}`);
    const at = await page.evaluate(([x, y]) => __game2d.ui.client(x, y), [r.x + r.w / 2, r.y + r.h / 2]);
    await page.mouse.click(at.x, at.y);
    await settle();
  };
  const key = async code => { await page.keyboard.press(code); await settle(); };
  const kind = () => page.evaluate(() => __game2d.ui.menus.kind);
  const keys = id => page.evaluate(i => __game2d.bindings.keys(i), id);
  const dir = () => page.evaluate(() => __game2d.session.player.dir);
  const line = () => page.locator('#keys').innerText();
  const hudButton = async i => press({ ...(await page.evaluate(n => __game2d.ui.rects().buttons[n], i)) });
  const openKeys = async () => { await hudButton(5); await press('Keys'); assert.equal(await kind(), 'keys'); };
  // Wheel the list until a row's button is wholly inside it.
  const reach = async name => {
    const view = await page.evaluate(() => __game2d.ui.spec.view);
    const at = await page.evaluate(([x, y]) => __game2d.ui.client(x, y), [view.x + 100, view.y + 80]);
    await page.mouse.move(at.x, at.y);
    for (let i = 0; i < 60; i++) {
      const r = await region(name);
      if (r && r.y >= view.y + 20 && r.y + r.h <= view.y + 145) return;
      await page.mouse.wheel(0, 100); await page.waitForTimeout(60);
    }
    assert.fail(`could not scroll to ${name}`);
  };
  const open = async () => { await page.goto(`${base}/games/ravensmoor/?level=village&seed=1`); await playing(); await settle(); };

  await open();
  assert.match(await line(), /W\/S or ↑\/↓ move · A\/D strafe · Q\/E or ←\/→ turn · Space use/);
  await openKeys();
  assert.ok((await region('keys:reset')).disabled, 'nothing to reset yet');
  await shoot('defaults');

  // Escape leaves the slot as it was and stays on the screen.
  await press('bind:left:0');
  await shoot('waiting');
  await key('Escape');
  assert.equal(await kind(), 'keys');
  assert.deepEqual(await keys('left'), ['KeyQ', 'ArrowLeft']);
  // A reserved key is refused and the screen keeps waiting; the next one is taken, even one that opens a screen.
  await press('bind:left:0');
  await key('Tab');
  await shoot('refused');
  // A modifier alone is refused out loud; a chord is the browser's and binds nothing.
  await press('bind:left:0'); await press('bind:left:0');
  await page.evaluate(() => { const { kit } = __stage, text = kit.text; window.__said = new Set(); kit.text = (s, ...rest) => { __said.add(s); return text(s, ...rest); }; });
  await key('Control');
  assert.ok(await page.evaluate(() => __said.has('That key cannot be used. Try another.')), 'Ctrl alone is answered');
  await key('Control+KeyR');
  await playing();
  assert.deepEqual(await keys('left'), ['KeyQ', 'ArrowLeft']);
  assert.ok(await page.evaluate(() => __game2d.ui.menus.capturing), 'still waiting');
  await key('KeyI');
  assert.equal(await kind(), 'keys', 'the satchel did not open');
  assert.deepEqual(await keys('left'), ['KeyI', 'ArrowLeft']);
  assert.deepEqual(await keys('inventory'), ['KeyQ', null], 'swapped');
  await shoot('swapped');
  await press('bind:left:0'); await key('KeyR');
  // Delete takes a key off.
  await press('bind:left:1'); await key('Delete');
  assert.deepEqual(await keys('left'), ['KeyR', null]);
  await reach('bind:quick1:0');
  await press('bind:quick1:0'); await key('KeyZ');
  assert.deepEqual(await keys('quick1'), ['KeyZ', null]);
  await shoot('quickbar-rows');
  assert.match(await line(), /R turn left · E or → turn right/);

  // Closing while waiting does not leave a key to be swallowed.
  await press('bind:quick1:0'); await press('menu:close');
  const before = await dir();
  await key('KeyR');
  assert.notEqual(await dir(), before, 'the new key turns');
  assert.deepEqual(await keys('quick1'), ['KeyZ', null]);
  const turned = await dir();
  await key('ArrowLeft');
  assert.equal(await dir(), turned, 'the key taken off does nothing');
  await key('KeyQ');
  assert.equal(await kind(), 'inventory', 'the satchel has the swapped key');
  await key('KeyQ');
  assert.equal(await kind(), null);
  await shoot('hud');
  await key('KeyH');
  assert.equal(await kind(), 'help');
  await shoot('help');
  await key('Escape');

  // Still there after a reload, and the browser's shortcuts are not the game's.
  await open();
  assert.deepEqual(await keys('left'), ['KeyR', null]);
  assert.deepEqual(await keys('quick1'), ['KeyZ', null]);
  const still = await dir();
  await key('Control+KeyR').catch(() => {});
  await playing();
  assert.equal(await dir(), still);
  await shoot('reloaded', true);

  // Reset takes two presses.
  await openKeys();
  await press('keys:reset');
  assert.deepEqual(await keys('left'), ['KeyR', null]);
  await shoot('reset-asked');
  await press('keys:reset');
  assert.deepEqual(await keys('left'), ['KeyQ', 'ArrowLeft']);
  assert.deepEqual(await keys('inventory'), ['KeyI', null]);
  assert.equal(await page.evaluate(() => localStorage.getItem('keyBindings')), null);
  await shoot('reset-done');
  await press('Back to settings');
  assert.equal(await kind(), 'settings');
  await shoot('settings');

  // The journal names the attack and first quick keys.
  await page.evaluate(() => { __game2d.bindings.assign('attack', 0, 'KeyT'); __game2d.bindings.assign('quick1', 0, 'KeyZ'); });
  await page.goto(`${base}/games/ravensmoor/?level=dungeon&seed=1`);
  await playing();
  assert.match(await page.evaluate(() => __game2d.world.journal), /press T\), and drink a potion \(Z\)/);
  await context.close();

  // Where the browser tells what is printed on the keys (here: an AZERTY one), they are named that way.
  const french = await browser.newContext({ viewport: { width: 1100, height: 800 } });
  await french.addInitScript(() => Object.defineProperty(navigator, 'keyboard', { configurable: true,
    value: { getLayoutMap: async () => new Map([['KeyW', 'z'], ['KeyA', 'q'], ['KeyQ', 'a'], ['Digit1', '&']]) } }));
  const azerty = await french.newPage();
  azerty.on('pageerror', e => errors.push(e.message));
  await azerty.goto(`${base}/games/ravensmoor/?level=village`);
  await azerty.waitForFunction(() => document.querySelector('#keys')?.innerText.startsWith('Z/S'), null, { timeout: 20000 });
  assert.match(await azerty.locator('#keys').innerText(), /Z\/S or ↑\/↓ move · Q\/D strafe · A\/E/);
  await french.close();

  const phone = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  const small = await phone.newPage();
  small.on('pageerror', e => errors.push(e.message));
  await small.goto(`${base}/games/ravensmoor/?level=village`);
  await small.waitForFunction(() => window.__game2d?.phase === 'playing' && !__game2d.ui.fade, null, { timeout: 20000 });
  const r = await small.evaluate(() => __game2d.ui.rects().buttons[5]);
  const at = await small.evaluate(([x, y]) => __game2d.ui.client(x, y), [r.x + r.w / 2, r.y + r.h / 2]);
  await small.touchscreen.tap(at.x, at.y);
  await small.waitForTimeout(400);
  const titles = (await small.evaluate(() => __game2d.ui.regions())).map(x => x.title);
  assert.ok(titles.includes('Help') && !titles.includes('Keys'), 'no Keys button on a phone');
  if (process.env.SHOTS) await small.locator('canvas').screenshot({ path: `${process.env.SHOTS}/keys-phone-settings.png` });
  await phone.close();
  assert.deepEqual(errors, []);
  console.log('keys: ok');
} finally { await browser.close(); }
