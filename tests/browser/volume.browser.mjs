// Music and effects volume (TODO-37), on a desktop and a phone: the settings buttons change and store each level, the sound
// follows, the levels and the mute are still there after a reload, and the screen fits at its tallest. Start a static server at the repo root, then:
// node tests/browser/volume.browser.mjs        SHOTS=<dir> also saves screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const base = process.env.TEST_URL || 'http://127.0.0.1:8000';
const errors = [];
try {
  for (const [name, viewport, mobile] of [['desktop', { width: 1100, height: 800 }, false], ['phone', { width: 844, height: 390 }, true]]) {
    const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    const shoot = async what => { if (process.env.SHOTS) await page.locator('canvas').screenshot({ path: `${process.env.SHOTS}/${name}-${what}.png` }); };
    const playing = () => page.waitForFunction(() => window.__game2d?.phase === 'playing' && !__game2d.ui.fade, null, { timeout: 20000 });
    const regions = () => page.evaluate(() => __game2d.ui.regions());
    const region = async title => (await regions()).find(r => r.title.startsWith(title));
    const press = async r => {
      const at = await page.evaluate(([x, y]) => __game2d.ui.client(x, y), [r.x + r.w / 2, r.y + r.h / 2]);
      if (mobile) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
      await page.waitForTimeout(150);
    };
    const open = async () => {
      await page.goto(`${base}/games/ravensmoor/?level=village`);
      await playing();
      await press((await page.evaluate(() => __game2d.ui.rects().buttons))[5]); // the sixth menu button: settings
      await page.waitForTimeout(250);
    };
    // Every settings button is inside the panel (below the title bar, above its rim) and none overlaps another.
    const assertLaidOut = async count => {
      const view = await page.evaluate(() => __game2d.ui.spec.view);
      const buttons = (await regions()).filter(r => /^(Save|Load|Help|Sound|Music|Effects|Full|Swipe|Big|Reload|Main|Slot)/.test(r.title)
        && r.x >= view.x && r.x < view.x + 320 && r.y < view.y + 180); // not the HUD's own buttons
      assert.ok(buttons.length >= count, `${name}: the settings buttons are all there`);
      for (const a of buttons) {
        assert.ok(a.x >= view.x + 5 && a.x + a.w <= view.x + 315 && a.y >= view.y + 20 && a.y + a.h <= view.y + 175, `${name}: ${a.title} is inside the panel`);
        for (const b of buttons) if (a !== b) assert.ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h, `${name}: ${a.title} overlaps ${b.title}`);
      }
    };
    const levels = () => page.evaluate(() => ['music', 'effects'].map(bus => __game2d.sound.volume(bus)));
    const gains = () => page.evaluate(() => __game2d.sound.status().gains);
    const stored = () => page.evaluate(() => ['volume.music', 'volume.effects', 'muted'].map(k => localStorage.getItem(`ravensmoor.${k}`)));

    await open();
    assert.deepEqual(await levels(), [100, 100]);
    assert.ok((await region('Music louder')).disabled, 'nothing above full volume');
    await shoot('settings-full');
    for (let i = 0; i < 4; i++) await press(await region('Music quieter'));
    for (let i = 0; i < 10; i++) await press(await region('Effects quieter'));
    assert.ok((await region('Effects quieter')).disabled, 'nothing below silence');
    await press(await region('Effects louder'));
    await press(await region('Effects louder'));
    assert.deepEqual(await levels(), [60, 20]);
    assert.deepEqual(await stored(), ['60', '20', null]);
    await page.waitForFunction(() => { const g = __game2d.sound.status().gains; return Math.abs(g.music - .36) < .01 && Math.abs(g.effects - .04) < .01; });
    assert.ok((await page.evaluate(() => __game2d.sound.status().played)).includes('pickup'), 'the effects level is heard as it is set');
    await shoot('settings-changed');
    await assertLaidOut(mobile ? 11 : 9);
    const [less, more] = [await region('Music quieter'), await region('Effects quieter')];
    assert.equal(less.y, more.y, 'the two volumes share a row');
    await press(await region('Sound'));
    assert.deepEqual(await stored(), ['60', '20', 'true']);

    await open(); // a new session
    assert.deepEqual(await levels(), [60, 20]);
    assert.equal((await region('Sound')).title, 'Sound: off');
    await shoot('settings-reloaded');
    await press(await region('Sound'));
    await page.waitForFunction(() => __game2d.sound.status().playing && __game2d.sound.status().gains);
    const g = await gains();
    assert.ok(Math.abs(g.music - .36) < .01 && Math.abs(g.effects - .04) < .01, `${name}: the stored levels apply, ${JSON.stringify(g)}`);

    // The tallest settings screen: a saved game (Save and Load) with the slot outlines button, and on a phone its two settings.
    await page.goto(`${base}/games/ravensmoor/?new&debug&seed=1`);
    await page.waitForFunction(() => window.__stage?.kit.regions().some(r => r.title.startsWith('Begin')));
    await page.keyboard.press('Enter');
    await playing();
    for (let i = 0; i < 5 && await page.evaluate(() => !!__game2d.ui.menus.story); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(600); }
    await press((await page.evaluate(() => __game2d.ui.rects().buttons))[5]);
    await page.waitForTimeout(250);
    assert.ok(await region('Save') && await region('Load'), `${name}: saving is on`);
    await assertLaidOut(mobile ? 14 : 12);
    assert.equal((await region('Music quieter')).y, (await region('Effects quieter')).y);
    await shoot('settings-tallest');
    await context.close();
  }
  // A game whose levels have no `sound` (the property is renamed as the modules load) still has the sound system, its Settings
  // controls and its effects; there is just no music.
  {
    const context = await browser.newContext({ viewport: { width: 1100, height: 800 } });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.route(/\/games\/ravensmoor\/levels\/[a-z-]+\.js$/, async route => {
      if (route.request().headers()['x-raw']) return route.fallback(); // the page's own request for the original text
      const text = await page.evaluate(url => fetch(url, { headers: { 'x-raw': '1' } }).then(r => r.text()), route.request().url());
      await route.fulfill({ contentType: 'text/javascript', body: text.replace(/\bsound:/g, 'noSound:') });
    });
    await page.goto(`${base}/games/ravensmoor/?level=village`);
    await page.waitForFunction(() => window.__game2d?.phase === 'playing' && !__game2d.ui.fade, null, { timeout: 20000 });
    assert.ok(await page.evaluate(() => !!__game2d.sound), 'no level sound: the sound system exists');
    await page.keyboard.press('KeyQ'); // a gesture: the sound starts
    await page.waitForFunction(() => Object.keys(__game2d.sound.status().samples).length >= 6, null, { timeout: 15000 });
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(500);
    await page.evaluate(() => __game2d.sound.effect('gold'));
    const status = await page.evaluate(() => __game2d.sound.status());
    assert.equal(status.track, null, 'no level sound: no music');
    assert.ok(status.played.includes('gold'), `no level sound: effects play, ${status.played}`);
    const button = (await page.evaluate(() => __game2d.ui.rects().buttons))[5];
    const at = await page.evaluate(([x, y]) => __game2d.ui.client(x, y), [button.x + button.w / 2, button.y + button.h / 2]);
    await page.mouse.click(at.x, at.y);
    await page.waitForTimeout(250);
    const titles = (await page.evaluate(() => __game2d.ui.regions())).map(r => r.title);
    for (const t of ['Music quieter', 'Effects louder']) assert.ok(titles.includes(t), `no level sound: Settings has ${t}`);
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log('volume: ok');
} finally { await browser.close(); }
