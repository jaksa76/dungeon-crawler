// Feedback for what happens (TODO-36), on a desktop and a phone: a quest and a new level show a banner with their jingle, one
// after another and only once they can be seen; gold and damage show in the HUD and are heard. Start a static server at the
// repo root, then: node tests/browser/feedback.browser.mjs        SHOTS=<dir> also saves screenshots.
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
    const banner = () => page.evaluate(() => __game2d.notices.banner?.text ?? null);
    const heard = () => page.evaluate(() => __game2d.sound.status().played);
    const bannerIs = text => page.waitForFunction(text => __game2d.notices.banner?.text === text, text, { timeout: 15000 });
    const playing = () => page.waitForFunction(() => window.__game2d?.phase === 'playing' && !__game2d.ui.fade, null, { timeout: 20000 });
    await page.goto(`${base}/games/ravensmoor/?level=dungeon&seed=1`);
    await playing();
    await page.keyboard.press('KeyQ'); // a gesture: the sound starts
    await page.waitForFunction(() => __game2d.sound.status().state === 'running' && Object.keys(__game2d.sound.status().samples).length >= 6);
    await page.evaluate(() => { for (const m of __game2d.things.all('dungeon', 'monster')) __game2d.game.remove(m); });
    await page.waitForTimeout(300);

    // A quest starting: a banner and its jingle.
    await page.evaluate(() => __game2d.game.quests.start('raven-seal'));
    await bannerIs('New quest: The Raven Seal');
    assert.ok((await heard()).includes('questStart'), `${name}: the new quest is heard`);
    await shoot('quest-new');
    // Over a menu it takes the title bar, and the Close button still works.
    await page.keyboard.press('KeyI'); await page.waitForTimeout(250);
    await page.evaluate(() => __game2d.session.say('You drink a potion.')); // the title bar's news stays beside the banner
    await page.waitForTimeout(100);
    await shoot('quest-over-menu');
    await page.keyboard.press('Escape'); await playing();
    await page.waitForFunction(() => !__game2d.notices.banner, null, { timeout: 15000 });

    // A quest completed with its reward while a story is shown: gold is heard at once; the banner waits for the story.
    await page.evaluate(() => {
      __game2d.game.quests.advance('raven-seal', 'search');
      __game2d.game.quests.complete('raven-seal');
      __game2d.game.showStory({ pages: [{ text: 'The end.' }] });
    });
    await page.waitForTimeout(2500);
    assert.equal(await banner(), null, `${name}: no banner behind a story`);
    assert.ok((await heard()).includes('gold'), `${name}: the reward is heard`);
    assert.ok(!(await heard()).includes('questAdvance'), `${name}: its jingle waits`);
    assert.equal(await page.evaluate(() => __game2d.notices.gained), 40, `${name}: and so does the gold cue`);
    await page.keyboard.press('Enter');
    await bannerIs('Quest updated: The Raven Seal');
    await page.waitForTimeout(450);
    await shoot('quest-updated-gold');
    assert.ok(!(await heard()).includes('questComplete'), `${name}: one at a time`);
    await bannerIs('Quest completed: The Raven Seal');
    await shoot('quest-completed');
    assert.ok((await heard()).includes('questAdvance') && (await heard()).includes('questComplete'));

    // A new level, from a real kill.
    await page.evaluate(async () => {
      __game2d.p.dir = 2; // down the passage from the entrance
      const { x, z, dir } = __game2d.p, [dx, dz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir];
      const rat = await __game2d.game.spawn('rat', { x: x + dx, z: z + dz, dir: (dir + 2) % 4 });
      rat.xp = 25; rat.hp = 1;
    });
    for (let i = 0; i < 40 && await page.evaluate(() => __game2d.hero.level) === 1; i++) {
      await page.keyboard.press('KeyX'); await page.waitForTimeout(250);
    }
    await bannerIs('Level up! You are level 2');
    assert.ok((await heard()).includes('levelUp'), `${name}: the new level is heard`);
    await shoot('level-up');
    await page.waitForFunction(() => !__game2d.notices.banner, null, { timeout: 15000 });

    // A level from experience content gives (`game.hero.gain`): the same banner and jingle, though no creature died.
    const jingles = async () => (await heard()).filter(n => n === 'levelUp').length;
    const before = await jingles(), level = await page.evaluate(() => __game2d.hero.level);
    await page.evaluate(() => __game2d.game.hero.gain(__game2d.hero.progress.to - __game2d.hero.xp));
    await bannerIs(`Level up! You are level ${level + 1}`);
    assert.equal(await jingles(), before + 1, `${name}: a level from content is heard`);
    await page.waitForFunction(() => !__game2d.notices.banner, null, { timeout: 15000 });

    // Damage from a trap or a blow is `hurt`, over time `ache`; both mark the health bar.
    for (const [effect, sound] of [[undefined, 'hurt'], ['poisoned', 'ache']]) {
      await page.evaluate(effect => {
        if (effect) __game2d.session.applyEffect('hero', effect, 1);
        else { Object.assign(__game2d.p, { x: 14, z: 14, dir: 2 }); __game2d.session.move('forward'); } // onto the dart trap
      }, effect);
      await page.waitForFunction(() => __game2d.notices.hurting, null, { timeout: 15000, polling: 'raf' });
      await shoot(`damage-${sound}`);
      assert.ok((await heard()).includes(sound), `${name}: ${sound} is heard`);
      await page.waitForFunction(() => !__game2d.notices.hurting);
    }

    // Loading a save drops what was waiting to be shown.
    const snapshot = await page.evaluate(() => __game2d.persistence.snapshot());
    await page.evaluate(async snapshot => {
      __game2d.session.api.gainGold(5);
      __game2d.notices.push({ text: 'Stale', colour: '#fff', sound: 'questStart' });
      await __game2d.loadState(snapshot);
    }, snapshot);
    await playing();
    assert.deepEqual([await banner(), await page.evaluate(() => __game2d.notices.gained)], [null, 0]);
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log('feedback: ok');
} finally { await browser.close(); }
