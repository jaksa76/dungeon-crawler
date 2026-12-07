// Ravensmoor checks itself the way docs/campaign-guide.md advises: on the loaded levels, books and dialogues.
import test from 'node:test';
import assert from 'node:assert/strict';
import { campaign } from '../support.mjs';
import { strangerDialogue } from '../../games/ravensmoor/content/quests.js';
import { loadCampaign, dialoguesOf, dialogueProblems, flagProblems, idProblems, mapProblems, artProblems } from '../campaign-checks.mjs';

const loaded = loadCampaign(campaign);
// The stranger talks from an `interact` method, so the engine cannot find his dialogue on its own.
const extra = [{ where: 'village: the hooded stranger', dialogue: strangerDialogue }];

test('every dialogue starts on a line, every choice leads to a line, and every line can be reached', () => {
  assert.ok(dialoguesOf(loaded).length >= 10, 'the dialogues were found');
  assert.deepEqual(dialogueProblems(loaded, extra), []);
});

test('every flag that is set is read somewhere, and every flag that is read can be set', () => {
  assert.deepEqual(flagProblems(loaded, extra), []);
});

test('items, levels and quests named in data and code exist', () => {
  assert.deepEqual(idProblems(loaded, extra), []);
});

test('every floor tile and every level can be reached, and exits lead somewhere real', () => {
  // The forest is a sample, opened with ?level=forest: nothing leads to it yet.
  assert.deepEqual(mapProblems(loaded), ['level "forest" cannot be reached from the start by exits or the world map']);
});

test('every file URL the campaign, its levels and the books name exists, and what a level places has art in its folder', () => {
  assert.deepEqual(artProblems(loaded), []);
});

test('the checks report broken campaigns instead of crashing', () => {
  const { worldMap, ...withoutMap } = campaign;
  assert.ok(mapProblems(loadCampaign(withoutMap)).some(problem => /opens the world map, but the campaign has none/.test(problem)));
  const talk = { type: 'talk', dialogue: { start: 'a', nodes: { a: { text: 'x', choices: [{ label: 'bye', to: '' }, { label: 'oops', to: 'b' }] } } } };
  const village = { ...campaign.levels.village, entities: [{ ...campaign.levels.village.entities[1], behavior: talk }] };
  const broken = loadCampaign({ ...campaign, levels: { ...campaign.levels, village } });
  assert.deepEqual(dialogueProblems(broken), ['village: a town guard: "a" -> "b" is not a line']);
});
