// The engine's public API. A campaign imports from here and nowhere else in engine/. Everything but startGame also
// works outside a browser (tests, art tools), so the game loop is loaded only when a game starts. The dev tools
// (mapViewer, campaignChecks) are loaded only when called.
export { defineContent, mergeContent } from './content/catalog.js';
export { engineContent } from './content/index.js';
export { resolveLevel } from './core/levels.js';
// The image files an entry's art folder needs, and their sizes (docs/engine/content.md#art-files).
export { artSlots } from './render/art-slots.js';
// Behaviour factories for content methods (see docs/engine/behaviour.md).
export { examine, container, restore, door } from './rules/behaviours.js';

// Playing without a screen, for bots and balancing (see docs/engine/bots.md).
export { createSimulation } from './sim/simulation.js';
export { playMilestones, checkpointsFrom, MilestoneError, milestoneHelpers } from './sim/playthrough.js';
export { createScenario, checkRules, ScenarioError } from './sim/scenario.js';
export { runBot, runBots, summarise, toCsv, compareReports } from './sim/runner.js';
export { createRng } from './core/rng.js';

// The map viewer (docs/engine/map-viewer.md): a dev page of a campaign calls this; loaded only then.
export async function mapViewer(options) {
  const { mapViewer: open } = await import('./dev/map-viewer.js');
  return open(options);
}

// The campaign checks (docs/engine/campaign-checks.md): `const { loadCampaign, checkCampaign, dialogueProblems, ... } =
// await campaignChecks()`. Loaded only then; in Node the art check reads the real files, elsewhere pass `{ files }`.
export async function campaignChecks() {
  const checks = await import('./dev/campaign-checks.js');
  const node = typeof process !== 'undefined' && process.versions?.node ? (await import('./dev/node-files.js')).nodeFiles : undefined;
  const withFiles = fn => (arg, options = {}) => fn(arg, { ...options, files: options.files ?? node });
  return { ...checks, nodeFiles: node, artProblems: withFiles(checks.artProblems), checkCampaign: withFiles(checks.checkCampaign) };
}

export async function startGame(options) {
  const { startGame: start } = await import('./core/game.js');
  return start(options);
}
