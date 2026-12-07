// Scenarios built from checkpoints: start from a saved milestone of the campaign, change a few things (level, place, gold,
// items, flags, hero level), and check the result against rules a real game always obeys. No DOM and no file system, so
// tests, bots (tools/play.mjs) and the browser (the ?scenario= parameter, startGame, for campaigns that define devTools) all use it.
// See docs/engine/bots.md ("Scenarios from checkpoints").
//
// A scenario is the object createSimulation takes (docs/engine/bots.md) plus `from`, the id of a milestone whose checkpoint
// the run starts from. The changes are made through the game's own API, on top of the loaded save, so what the engine
// normally guarantees (a pack that fits, worn gear that can be worn, a hero that is on a floor tile) still holds. The
// campaign adds the rules only it knows, as a list:
//
//   { id: 'one-of-a-kind-items', name: 'each unique item is in one place', check(sim) { return problem(s) as a string or a list, or nothing } }
//
// `check` reads the simulation (`sim.session` is the whole session: flags, quests, containers, world). A rule that fails
// is named in the error, with what is wrong. The campaign's `rules` should hold in every state a player can reach, which a
// test can show by running them on each checkpoint.
import { createSimulation } from './simulation.js';
import { checkpointsFrom } from './playthrough.js';

export class ScenarioError extends Error {
  constructor(name, problems) {
    super(`The scenario ${name ? `"${name}" ` : ''}is not a state the game can reach. ${problems.length === 1 ? 'It breaks' : `It breaks ${problems.length} rules`}:\n` +
      problems.map(p => `  - ${p.rule} (${p.name}): ${p.message}`).join('\n'));
    this.name = 'ScenarioError';
    this.problems = problems;
  }
}

// Run the rules on a simulation: [{ rule, name, message }], empty when the state is consistent.
export function checkRules(sim, rules = []) {
  const problems = [];
  for (const rule of rules) {
    if (!rule?.id || typeof rule.check !== 'function') throw new Error('a scenario rule needs an id and a check(sim) function');
    let found;
    try { found = rule.check(sim); } catch (error) { found = `the rule itself failed: ${error.message}`; }
    for (const message of [found].flat().filter(Boolean)) problems.push({ rule: rule.id, name: rule.name ?? rule.id, message: String(message) });
  }
  return problems;
}

// Make a scenario ready to run: find its checkpoint, build it once and check the rules.
//   campaign    as for createSimulation
//   scenario    the scenario (`from`: a milestone id; or `save`, or neither: a new game)
//   rules       the campaign's rules (above)
//   checkpoint  async (id, { campaign, seed }) => save: how to get a checkpoint (tools/bots/walkthrough.mjs offers two ways:
//               files, and playing it in memory with checkpointsFrom)
//   name        what to call the scenario in an error
// Returns { scenario, sim }: `scenario` has the checkpoint as its `save` (and no `from`), ready for createSimulation,
// runBot or runBots, which apply the changes themselves for every run; `sim` is the first state, checked. Throws a
// ScenarioError naming each rule the state breaks.
export async function createScenario({ campaign, scenario = {}, rules = [], checkpoint, seed = 1, name = '' }) {
  const { from, ...rest } = scenario;
  let resolved = rest;
  if (from !== undefined) {
    if (scenario.save) throw new Error(`scenario ${name ? `"${name}" ` : ''}names both a checkpoint (from) and a save`);
    if (!checkpoint) throw new Error(`scenario ${name ? `"${name}" ` : ''}starts from the checkpoint "${from}", but there is no way to find checkpoints here`);
    resolved = { ...rest, save: await checkpoint(from, { campaign, seed }) };
  }
  const sim = await createSimulation({ campaign, seed, scenario: resolved });
  const problems = checkRules(sim, rules);
  if (problems.length) throw new ScenarioError(name, problems);
  return { scenario: resolved, sim };
}

// For the browser's ?scenario= parameter: `asked` is a scenario's name from the campaign's `devTools()` (`{ scenarios, rules,
// milestones }`: scenarios.js, its rules and milestones.js), or a scenario as JSON. There are no checkpoint files in a
// browser: the milestones are played up to the one the scenario starts from, in the page. Returns a save of the state to
// start the game from.
export async function scenarioSave(campaign, asked) {
  if (typeof campaign.devTools !== 'function') throw new Error('This campaign has no devTools(), so ?scenario= does nothing here.');
  const { scenarios = {}, rules = [], milestones = [] } = await campaign.devTools(), checkpoint = checkpointsFrom(milestones);
  let scenario, name = asked;
  if (asked.trim().startsWith('{')) {
    try { scenario = JSON.parse(asked); } catch (error) { throw new Error(`?scenario= is not a scenario name or JSON: ${error.message}`); }
    name = '';
  } else {
    if (!Object.hasOwn(scenarios, asked)) throw new Error(`No scenario "${asked}" (there are: ${Object.keys(scenarios).join(', ')}).`);
    scenario = scenarios[asked];
  }
  const { sim } = await createScenario({ campaign, scenario, rules, checkpoint, name });
  return sim.snapshot();
}
