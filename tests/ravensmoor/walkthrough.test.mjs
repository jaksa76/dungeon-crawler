import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSimulation } from '../../engine/index.js';
import { campaign } from '../../games/ravensmoor/campaign.js';
import { milestones } from '../../games/ravensmoor/milestones.js';
import { checkpointsFrom, playMilestones, buildCheckpoints, loadCheckpoint, fingerprint, MilestoneError } from '../../tools/bots/walkthrough.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const campaignDir = path.join(ROOT, 'games', 'ravensmoor');
// The checkpoint tests only need the milestones up to the warden's key: a break in progression fails one of them once.
const upToKey = milestones.slice(0, milestones.findIndex(m => m.id === 'has-warden-key') + 1);
function tmp(t) {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'checkpoints-')), 'saves');
  t.after(() => fs.rmSync(path.dirname(dir), { recursive: true, force: true }));
  return dir;
}

test('a bot plays the main quest from a new game to the ending, reaching every milestone in order', async () => {
  const reached = [];
  const sim = await playMilestones({ campaign, milestones, seed: 1, onMilestone: milestone => reached.push(milestone.id) });
  assert.deepEqual(reached, milestones.map(m => m.id));
  assert.equal(sim.outcome, 'won');
  assert.equal(sim.events.find(event => event.type === 'ending').title, 'The Quiet Bell');
});

test('the milestones have unique ids and each says how it is reached', () => {
  assert.equal(new Set(milestones.map(m => m.id)).size, milestones.length);
  for (const m of milestones) assert.ok(m.name && typeof m.reached === 'function' && typeof m.play === 'function', m.id);
});

test('a checkpoint is saved at each milestone and a session can start from it', async t => {
  const dir = tmp(t), options = { campaign, milestones: upToKey, campaignDir, dir, seed: 1 };
  await buildCheckpoints(options);
  assert.deepEqual(fs.readdirSync(dir).sort(), upToKey.map(m => `${m.id}.json`).sort());
  assert.deepEqual(fs.readdirSync(path.dirname(dir)), ['saves'], 'no temporary files are left');
  const save = await loadCheckpoint('has-warden-key', options);
  const sim = await createSimulation({ campaign, scenario: { save } });
  assert.equal(sim.inventory.count('key'), 1);
  assert.equal(sim.level, 'dungeon');
  assert.equal(sim.equipment.worn.weapon, 'rusty-sword');
  assert.equal(sim.flags.get('ravensmoor:seal-returned'), undefined, 'a checkpoint is the game as it was at that milestone, not later');
});

test('checkpoints made from other contents are rebuilt', async t => {
  const dir = tmp(t), options = { campaign, milestones: upToKey, campaignDir, dir, seed: 1 };
  await buildCheckpoints(options);
  const file = path.join(dir, 'has-warden-key.json'), stale = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, JSON.stringify({ ...stale, fingerprint: 'an older build', save: null }));
  const save = await loadCheckpoint('has-warden-key', options);
  assert.ok(save, 'a stale checkpoint is not used');
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).fingerprint, fingerprint(campaignDir));
  const mtime = fs.statSync(file).mtimeMs;
  await loadCheckpoint('has-warden-key', options);
  assert.equal(fs.statSync(file).mtimeMs, mtime, 'a current checkpoint is read, not rebuilt');
  await assert.rejects(loadCheckpoint('no-such-milestone', options), /no milestone/);
});

test('a change that breaks progression fails the run and names the milestone it could not reach', async () => {
  const undercrypt = campaign.levels.dungeon;
  const noKey = { ...undercrypt, entities: undercrypt.entities.map(e => e.id === 'warden-lockbox' ? { ...e, behavior: { ...e.behavior, contents: [] } } : e) };
  const broken = { ...campaign, levels: { ...campaign.levels, dungeon: noKey } };
  const reached = [];
  const error = await playMilestones({ campaign: broken, milestones, seed: 1, onMilestone: m => reached.push(m.id) }).then(() => null, e => e);
  assert.ok(error instanceof MilestoneError);
  assert.equal(error.milestone, 'has-warden-key');
  assert.match(error.message, /Milestone 5 of 9 not reached: "has the warden's key"/);
  assert.match(error.message, /"dungeon" at \(\d+, \d+\)/);
  assert.deepEqual(reached, ['accepted-quest', 'supplied', 'in-undercrypt', 'crypt-gate-open']);
});

test('a checkpoint can be played in memory, stopping at its milestone', async () => {
  const checkpoint = checkpointsFrom(milestones);
  const save = await checkpoint('supplied', { campaign });
  const sim = await createSimulation({ campaign, scenario: { save } });
  assert.equal(sim.equipment.worn.weapon, 'rusty-sword');
  assert.equal(sim.level, 'village', 'not yet at the next milestone, in the Undercrypt');
  await assert.rejects(checkpoint('nowhere', { campaign }), /no milestone "nowhere"/);
});
