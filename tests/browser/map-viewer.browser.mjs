// The map viewer (games/ravensmoor/map.html): every level as a map, ids on hover, a click on a floor tile starts the game there
// from a new game or a checkpoint, a click on a wall does nothing, and the game page never loads the viewer.
// Start a static server at the repo root, then: node tests/browser/map-viewer.browser.mjs (SCREENSHOT_DIR for pictures)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const base = process.env.TEST_URL || 'http://127.0.0.1:8000';
const errors = [];
const open = async (url, size = { width: 1100, height: 900 }) => {
  const page = await (await browser.newContext({ viewport: size })).newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.requests = [];
  page.on('request', r => page.requests.push(r.url()));
  await page.goto(`${base}/games/ravensmoor/${url}`);
  return page;
};
const shot = async (page, name) => { if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/map-viewer-${name}.png` }); };
// The viewport position of the centre of a tile.
const centre = async (page, x, z) => {
  const box = await page.locator('canvas#map').boundingBox(), cell = await page.evaluate(() => __mapViewer.cell);
  return { x: box.x + (x + .5) * cell, y: box.y + (z + .5) * cell };
};
const hover = async (page, x, z) => { const at = await centre(page, x, z); await page.mouse.move(at.x, at.y); return page.locator('#tip').innerText(); };
try {
  let page = await open('map.html');
  await page.waitForFunction(() => window.__mapViewer);
  // Every level of the campaign is in the picker, starting with the campaign's start level.
  assert.deepEqual(await page.locator('#level option').evaluateAll(o => o.map(x => x.value)), ['village', 'dungeon', 'market', 'forest', 'cave', 'catacomb', 'castle', 'sewer']);
  assert.equal(await page.evaluate(() => __mapViewer.map.id), 'village');
  await shot(page, 'village');
  await page.selectOption('#level', 'dungeon');
  assert.equal(await page.evaluate(() => __mapViewer.map.id), 'dungeon');
  assert.equal(new URL(page.url()).searchParams.get('level'), 'dungeon');
  // The model: the Undercrypt's warded gate and the Warden's lockbox are there with their ids.
  const ids = await page.evaluate(() => __mapViewer.map.things.map(t => t.id).filter(Boolean));
  assert.ok(ids.includes('seal-gate') && ids.includes('warden-lockbox'));
  await shot(page, 'undercrypt');
  // Hover: the ids and details of what stands on the tile.
  let text = await hover(page, 15, 16);
  assert.match(text, /\(15, 16\) door/); assert.match(text, /id: seal-gate/); assert.match(text, /state: locked/);
  text = await hover(page, 11, 1);
  assert.match(text, /id: warden-lockbox/); assert.match(text, /id: kobold-1/);
  await shot(page, 'hover');
  assert.match(await hover(page, 0, 0), /wall: dungeon-stone/);
  // A layer can be switched off, and the hover then leaves it out.
  await page.uncheck('input[data-layer="monsters"]');
  assert.doesNotMatch(await hover(page, 11, 1), /kobold/);
  // The levels reachable only by a parameter are there too, and ?level= opens one.
  page = await open('map.html?level=forest');
  await page.waitForFunction(() => window.__mapViewer?.map.id === 'forest');
  // A click on a wall starts nothing.
  page = await open('map.html?level=dungeon');
  await page.waitForFunction(() => window.__mapViewer);
  let at = await centre(page, 0, 0);
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(300);
  assert.match(page.url(), /map\.html/);
  // A doorway and a creature's tile are refused on the page, with the reason, instead of starting a game that fails.
  at = await centre(page, 15, 16);
  await page.mouse.click(at.x, at.y);
  assert.match(await page.locator('#msg').innerText(), /doorway/);
  at = await centre(page, 11, 1);
  await page.mouse.click(at.x, at.y);
  await page.waitForFunction(() => /where kobold stands/.test(document.getElementById('msg').textContent));
  assert.match(page.url(), /map\.html/);
  assert.match(await hover(page, 15, 16), /\(15, 16\) door/);
  assert.equal(await page.locator('#walls').innerText(), 'walls: dungeon-stone dungeon-door');
  await shot(page, 'refused');
  // A click on a floor tile starts a new game there, unsaved.
  at = await centre(page, 3, 3);
  await Promise.all([page.waitForURL(/index\.html\?scenario=/), page.mouse.click(at.x, at.y)]);
  await page.waitForFunction(() => window.__game2d?.phase === 'playing', null, { timeout: 30000 });
  assert.deepEqual(await page.evaluate(() => [__game2d.session.levelId, __game2d.p.x, __game2d.p.z, __game2d.p.dir]), ['dungeon', 3, 3, 1]);
  await shot(page, 'started');
  // From a checkpoint: the game starts there with the checkpoint's state.
  page = await open('map.html?level=dungeon');
  await page.waitForFunction(() => window.__mapViewer);
  await page.selectOption('#from', 'has-warden-key');
  at = await centre(page, 1, 3);
  await Promise.all([page.waitForURL(/scenario=/), page.mouse.click(at.x, at.y)]);
  await page.waitForFunction(() => window.__game2d?.phase === 'playing', null, { timeout: 30000 });
  assert.deepEqual(await page.evaluate(() => [__game2d.p.x, __game2d.p.z]), [1, 3]);
  assert.equal(await page.evaluate(() => __game2d.inventory.count('key')), 1);
  assert.equal(await page.evaluate(() => __game2d.session.levelId), 'dungeon');
  await page.waitForTimeout(500);
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ravensmoor'))), [], 'nothing is saved');
  // A level that does not resolve is listed with its error, and the others still work.
  page = await open('map.html');
  await page.waitForFunction(() => window.__mapViewer);
  await page.evaluate(async () => {
    const { mapViewer } = await import('../../engine/index.js'), { campaign } = await import('./campaign.js');
    await mapViewer({ campaign: { ...campaign, levels: { ...campaign.levels, broken: { ...campaign.levels.village, environment: 'nowhere' } } } });
  });
  assert.match(await page.locator('#level option[value="broken"]').innerText(), /does not load: .*nowhere/);
  await page.selectOption('#level', 'broken');
  assert.match(await page.locator('#msg').innerText(), /failed to resolve: .*unknown environment "nowhere"/);
  await shot(page, 'broken');
  await page.selectOption('#level', 'dungeon');
  assert.equal(await page.locator('#msg').innerText(), '');
  assert.match(await hover(page, 15, 16), /id: seal-gate/);
  // The game page itself never loads the viewer (its own requests, not the other pages').
  page = await open('');
  await page.waitForTimeout(1500);
  assert.ok(page.requests.some(url => /\/engine\/core\/game\.js/.test(url)), 'the game page did load');
  assert.deepEqual(page.requests.filter(url => /engine\/dev\/|map\.html/.test(url)), []);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
console.log('ok');
