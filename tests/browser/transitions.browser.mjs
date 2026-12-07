// Fades between screens (TODO-35), on a desktop and a phone: a level change and a loaded save go through black with input
// held, menus and story pages cross fade without holding it, and leaving for the main menu fades out. Start a static server
// at the repo root, then: node tests/browser/transitions.browser.mjs        SHOTS=<dir> also saves mid-fade screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const base = process.env.TEST_URL || 'http://127.0.0.1:8000';
const errors = [];

// Note, for every frame from now on, how bright the canvas is and which fade is running (after the game has drawn it).
const record = page => page.evaluate(() => {
  const canvas = __game2d.ui.canvas, g = canvas.getContext('2d'), frames = window.__frames = [];
  const sample = () => {
    if (window.__frames !== frames) return;
    const d = g.getImageData(0, 0, canvas.width, canvas.height).data;
    let sum = 0; for (let i = 0; i < d.length; i += 16) sum += d[i] + d[i + 1] + d[i + 2];
    frames.push({ light: sum, fade: __game2d.ui.fade, phase: __game2d.phase, level: __game2d.session.levelId });
    requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
});
const frames = page => page.evaluate(() => window.__frames);
const playing = page => page.waitForFunction(() => window.__game2d?.phase === 'playing' && !__game2d.ui.fade, null, { timeout: 20000 });
const pose = page => page.evaluate(() => [__game2d.session.levelId, __game2d.p.x, __game2d.p.z, __game2d.p.dir]);

// The recorded frames of a trip through black: it darkens well below both ends, and the phase says 'transition'.
function assertThroughBlack(list, label) {
  const dark = list.filter(f => f.fade === 'black');
  assert.ok(dark.length >= 3, `${label}: the fade is on screen for several frames (${dark.length})`);
  const least = Math.min(...dark.map(f => f.light));
  assert.ok(least < list[0].light * 0.25 && least < list.at(-1).light * 0.25, `${label}: it goes dark in between (${list[0].light} > ${least} < ${list.at(-1).light})`);
  assert.ok(dark.slice(0, -1).every(f => f.phase !== 'playing'), `${label}: not 'playing' while dark`);
}

try {
  for (const [name, viewport, mobile] of [['desktop', { width: 1100, height: 800 }, false], ['phone', { width: 844, height: 390 }, true]]) {
    const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    const shoot = async what => { if (process.env.SHOTS) await page.locator('canvas').screenshot({ path: `${process.env.SHOTS}/${name}-${what}.png` }); };
    // Stop the page's clock part way through a fade, to photograph it.
    const freeze = ms => page.evaluate(ms => new Promise(resolve => setTimeout(() => {
      const real = performance.now.bind(performance), at = real();
      performance.now = () => at;
      window.__thaw = () => { performance.now = real; };
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    }, ms)), ms);
    const thaw = () => page.evaluate(() => window.__thaw());
    await page.goto(`${base}/games/ravensmoor/?new&seed=1`);
    // Character creation, by its button: the first screen of a new game.
    await page.waitForFunction(() => window.__stage?.kit.regions().some(r => r.title.startsWith('Begin')));
    await page.keyboard.press('Enter');
    await playing(page);
    const press = async region => {
      const c = await page.evaluate(([x, y]) => __game2d.ui.client(x, y), [region.x + region.w / 2, region.y + region.h / 2]);
      if (mobile) await page.touchscreen.tap(c.x, c.y); else await page.mouse.click(c.x, c.y);
    };
    const region = async test => (await page.evaluate(() => __game2d.ui.regions())).find(test);

    // A menu cross fades and is live at once.
    await record(page);
    await page.keyboard.press('KeyI');
    await page.waitForTimeout(60);
    assert.equal(await page.evaluate(() => __game2d.phase), 'playing', `${name}: a cross fade holds nothing`);
    await page.waitForTimeout(300);
    assert.ok((await frames(page)).some(f => f.fade === 'cross'), `${name}: the satchel fades in`);
    await page.keyboard.press('Escape'); await playing(page);
    await page.keyboard.press('KeyI'); await freeze(60); await shoot('menu-mid'); await thaw();
    await page.keyboard.press('Escape'); await playing(page);

    // Walking out of the village's west gate opens the world map: it fades in, and travelling goes through black.
    await page.evaluate(() => { __game2d.session.api.discoverLocation('undercrypt'); });
    const exit = await page.evaluate(() => __game2d.session.level.exits.find(e => e.worldMap));
    const stand = () => page.evaluate(e => Object.assign(__game2d.p, { x: e.x, z: e.z, dir: e.dir }), exit);
    await stand();
    await record(page);
    await page.keyboard.press('KeyW');
    await page.waitForFunction(() => __game2d.ui.menus.kind === 'world-map');
    await page.waitForTimeout(500);
    assert.ok((await frames(page)).some(f => f.fade === 'cross'), `${name}: the world map fades in`);
    await shoot('world-map');
    const marker = await region(r => r.key.startsWith('map:') && r.title === 'Undercrypt');
    await record(page);
    await press(marker);
    await page.waitForFunction(() => __game2d.session.levelId === 'dungeon');
    // Input is held while dark: neither a key nor the HUD does anything.
    const arrived = await pose(page);
    assert.equal(await page.evaluate(() => __game2d.phase), 'transition');
    await page.keyboard.press('KeyQ'); await page.keyboard.press('KeyI');
    assert.deepEqual(await pose(page), arrived, `${name}: no turning in the dark`);
    assert.equal(await page.evaluate(() => __game2d.ui.menus.kind), null, `${name}: no satchel in the dark`);
    await playing(page);
    assertThroughBlack(await frames(page), `${name} map travel`);
    await page.keyboard.press('KeyQ'); await page.waitForTimeout(250);
    assert.notDeepEqual(await pose(page), arrived, `${name}: play resumes`);

    // A walked exit, both ways of it, with pictures part way through.
    await page.evaluate(() => __game2d.session.travel({ to: 'village', spawn: { x: 3, z: 2, dir: 1 } }));
    await playing(page);
    const door = await page.evaluate(() => __game2d.session.level.exits.find(e => e.to === 'dungeon'));
    await page.evaluate(e => Object.assign(__game2d.p, { x: e.x, z: e.z, dir: e.dir }), door);
    await page.keyboard.press('KeyQ'); await page.waitForTimeout(250); await page.keyboard.press('KeyE'); await page.waitForTimeout(250);
    await shoot('exit-before');
    await page.keyboard.press('KeyW'); await page.waitForFunction(() => __game2d.session.levelId === 'dungeon');
    await freeze(90); await shoot('exit-out'); await thaw();
    await playing(page);
    await shoot('exit-after');
    await record(page);
    await page.evaluate(() => __game2d.session.travel({ to: 'village', spawn: { x: 1, z: 1, dir: 1 } }));
    await page.waitForTimeout(700);
    assertThroughBlack(await frames(page), `${name} exit`);

    // Loading a save from the other level, and from the same one.
    const snapshot = await page.evaluate(() => __game2d.persistence.snapshot());
    for (const [what, level] of [['another level', 'dungeon'], ['the same level', 'village']]) {
      await page.evaluate(level => __game2d.session.travel({ to: level }), level);
      await playing(page);
      await record(page);
      // On the same level the old picture is held at once; another level is held from its 'level' event.
      const [held, loaded] = await page.evaluate(async snapshot => { const done = __game2d.loadState(snapshot); const held = __game2d.ui.fade; return [held, await done]; }, snapshot);
      assert.equal(loaded, true);
      if (level === 'village') assert.equal(held, 'hold', `${name}: the old picture is held while loading`);
      assert.equal(await page.evaluate(() => __game2d.phase), 'transition', `${name}: loading ${what} fades`);
      await playing(page);
      await page.waitForTimeout(100);
      const list = await frames(page);
      assert.ok(list.some(f => f.fade === 'black'), `${name}: loading ${what} goes through black`);
      assert.equal(list.at(-1).level, 'village');
    }

    // Story pages and the defeat screen.
    await record(page);
    await page.evaluate(() => __game2d.game.showStory({ pages: [{ text: 'One.' }, { text: 'Two.' }] }));
    await page.waitForTimeout(500);
    await page.keyboard.press('Enter');
    await freeze(150); await shoot('story-page-mid'); await thaw();
    await page.waitForTimeout(500);
    await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    assert.ok((await frames(page)).filter(f => f.fade === 'slow').length > 6, `${name}: story pages fade`);
    await record(page);
    await page.evaluate(() => { __game2d.hero.hp = 1; __game2d.session.applyEffect('hero', 'poisoned', 1); });
    await page.waitForFunction(() => __game2d.phase === 'game-over', null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => __game2d.ui.menus.gameOver.text), 'The poison overcame you. You will awaken in the village.', `${name}: the defeat screen names the poison`);
    await freeze(150); await shoot('defeat-mid'); await thaw();
    await page.waitForTimeout(500);
    assert.ok((await frames(page)).some(f => f.fade === 'slow'), `${name}: the defeat screen fades in`);
    await record(page);
    await page.waitForFunction(() => __game2d.phase === 'playing' && !__game2d.session.dead, null, { timeout: 10000 });
    assert.ok((await frames(page)).some(f => f.fade === 'black'), `${name}: waking goes through black`);

    // Leaving for the main menu: out to black, and the menu fades in.
    await page.evaluate(() => __game2d.ui.menus.menu.settings()); await page.waitForTimeout(400);
    await press(await region(r => r.title === 'Main menu')); await page.waitForTimeout(250);
    const leave = await region(r => r.title === 'Save and leave?');
    await press(leave);
    assert.equal(await page.evaluate(() => __game2d.ui.fade), 'out', `${name}: leaving fades out`);
    await page.waitForFunction(() => window.__stage && !window.__game2d, null, { timeout: 15000 });
    await page.waitForFunction(() => __stage.kit.regions().length > 0 && !__stage.fade.kind);
    await shoot('main-menu');
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log('transitions: ok');
} finally { await browser.close(); }
