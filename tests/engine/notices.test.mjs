import test from 'node:test';
import assert from 'node:assert/strict';
import { createNotices, BANNER_MS, GOLD_MS, HURT_MS } from '../../engine/ui/notices.js';

// Notices on a clock moved a frame at a time.
function setup() {
  const shown = [];
  const notices = createNotices({ onShow: n => shown.push(n.text) });
  let now = 0;
  notices.update(now);
  const pass = (ms, held = false) => { for (let left = ms; left > 0; left -= 50) notices.update(now += Math.min(50, left), held); };
  return { notices, shown, pass, jump: ms => notices.update(now += ms) };
}

test('banners that arrive together are shown one after another, each announced as it appears', () => {
  const { notices, shown, pass } = setup();
  notices.push({ text: 'Quest completed' }); notices.push({ text: 'Level up' });
  pass(50);
  assert.deepEqual([shown, notices.banner.text], [['Quest completed'], 'Quest completed']);
  pass(BANNER_MS);
  assert.deepEqual([shown, notices.banner.text], [['Quest completed', 'Level up'], 'Level up']);
  pass(BANNER_MS);
  assert.equal(notices.banner, null);
});

test('banners and gold wait while they cannot be seen, and one long frame does not use a banner up', () => {
  const { notices, shown, pass, jump } = setup();
  notices.push({ text: 'New quest' }); notices.gold(40); notices.hurt();
  pass(10000, true);
  assert.deepEqual([shown, notices.banner, notices.gained, notices.hurting], [[], null, 40, false], 'the blow does not wait');
  pass(50); jump(60000);
  assert.equal(notices.banner.text, 'New quest');
  pass(BANNER_MS);
  assert.equal(notices.banner, null);
});

test('a queued notice with the same key is replaced, and gold gained close together adds up', () => {
  const { notices, shown, pass } = setup();
  notices.push({ key: 'level-up', text: 'Level 2' }); notices.push({ key: 'level-up', text: 'Level 3' });
  notices.gold(30); pass(GOLD_MS / 2); notices.gold(10);
  assert.equal(notices.gained, 40);
  pass(GOLD_MS);
  assert.equal(notices.gained, 0);
  pass(BANNER_MS);
  assert.deepEqual(shown, ['Level 3']);
  notices.hurt(); assert.equal(notices.hurting, true);
  pass(HURT_MS); assert.equal(notices.hurting, false);
});

test('clear drops the banner, the queue and the cues', () => {
  const { notices, shown, pass } = setup();
  notices.push({ text: 'One' }); notices.push({ text: 'Two' }); pass(50); notices.gold(5); notices.hurt();
  notices.clear(); pass(BANNER_MS);
  assert.deepEqual([shown, notices.banner, notices.gained, notices.hurting], [['One'], null, 0, false]);
});
