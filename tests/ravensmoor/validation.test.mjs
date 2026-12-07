// Ravensmoor checks itself the way docs/campaign-guide.md advises: on the loaded levels, books and dialogues.
import test from 'node:test';
import assert from 'node:assert/strict';
import { campaign } from '../support.mjs';
import { campaignChecks } from '../../engine/index.js';

const { loadCampaign, dialoguesOf, dialogueProblems, flagProblems, idProblems, mapProblems, artProblems, checkCampaign } = await campaignChecks();

const loaded = loadCampaign(campaign);

test('every dialogue starts on a line, every choice leads to a line, and every line can be reached', () => {
  assert.ok(dialoguesOf(loaded).length >= 10, 'the dialogues were found');
  assert.ok(dialoguesOf(loaded).some(({ dialogue }) => dialogue.title === 'Hooded stranger'), 'the stranger talks from an interact method');
  assert.deepEqual(dialogueProblems(loaded), []);
});

test('every flag that is set is read somewhere, and every flag that is read can be set', () => {
  assert.deepEqual(flagProblems(loaded), []);
});

test('items, levels and quests named in data and code exist', () => {
  assert.deepEqual(idProblems(loaded), []);
});

test('every floor tile and every level can be reached, and exits lead somewhere real', () => {
  // The forest is a sample, opened with ?level=forest: nothing leads to it yet.
  assert.deepEqual(mapProblems(loaded), ['level "forest" cannot be reached from the start by exits or the world map']);
});

test('every file URL the campaign, its levels and the books name exists, and what a level places has the images it needs, at their sizes', () => {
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

test('the checks find a dialogue that is only started from an interact method', () => {
  const dialogue = { start: 'a', nodes: { a: { text: 'x', choices: [{ label: 'oops', to: 'b' }, { label: 'go', when: game => game.flags.get('hidden:seen'), to: 'a' }] } } };
  const interact = function (game) { game.talk(this, dialogue); };
  const npc = campaign.levels.village.entities.find(entity => entity.npc === 'guard');
  const village = { ...campaign.levels.village, entities: [{ ...npc, interact }] };
  const hidden = loadCampaign({ ...campaign, levels: { ...campaign.levels, village } });
  assert.ok(dialoguesOf(hidden).some(found => found.dialogue === dialogue));
  assert.ok(dialogueProblems(hidden).some(problem => /"a" -> "b" is not a line/.test(problem)));
  assert.ok(flagProblems(hidden).includes('flag "hidden:seen" is read but never set'));
});

test('a dialogue built fresh on each call is listed once, and a stand-in answer is not taken for a dialogue', () => {
  const npc = campaign.levels.village.entities.find(entity => entity.npc === 'guard');
  const interact = function (game) {
    const dialogue = { title: 'Fresh', start: 'a', nodes: { a: { text: 'x' } } };
    if (game.flags.has('fresh:either')) game.talk(this, dialogue); else game.talk(this, { ...dialogue });
    game.talk(this, game.inventory.slots); // the stand-in answers with something that is not a dialogue
    game.flags.set('fresh:either', true);
  };
  const village = { ...campaign.levels.village, entities: [{ ...npc, interact }] };
  const fresh = loadCampaign({ ...campaign, levels: { ...campaign.levels, village } });
  assert.equal(dialoguesOf(fresh).filter(found => found.dialogue.title === 'Fresh').length, 1);
  assert.deepEqual(dialogueProblems(fresh), []);
});

test('checkCampaign runs every check and groups the problems', () => {
  assert.deepEqual(checkCampaign(campaign), { dialogue: [], flags: [], ids: [], map: ['level "forest" cannot be reached from the start by exits or the world map'], art: [] });
});

test('an explicit undefined file system falls back to the Node one', () => {
  assert.deepEqual(checkCampaign(campaign, { files: undefined }).art, []);
  assert.deepEqual(artProblems(loaded, { files: undefined }), []);
});
