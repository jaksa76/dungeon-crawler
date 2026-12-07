import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VIEW_H } from '../../engine/ui/screen.js';
import { font5x8 as FONT } from '../../engine/ui/font-5x8.js';
import { LOG_LINES, FLOAT_RISE, logTop, logLineY, heroFloatY } from '../../engine/ui/log-layout.js';

test('a number over the hero starts, and stays while it rises, clear of the full message log', () => {
  const y0 = heroFloatY(VIEW_H, FONT.h);
  assert.equal(logTop(VIEW_H, FONT.h), logLineY(VIEW_H, FONT.h, 0, LOG_LINES));
  assert.ok(y0 + FONT.h < logTop(VIEW_H, FONT.h), 'the number ends above the top log line');
  assert.ok(y0 - FLOAT_RISE - 1 >= 18, 'and (outline included) stays below the banner, which ends at y 18 (ui/notices.js)');
});

test('game.js spawns the hero numbers at heroFloatY, not a fraction of the scene', () => {
  const src = readFileSync(new URL('../../engine/core/game.js', import.meta.url), 'utf8');
  assert.equal((src.match(/cw \/ 2, heroY\)/g) ?? []).length, 3);
  assert.ok(!/cw \/ 2, ch \* \.8/.test(src));
});
