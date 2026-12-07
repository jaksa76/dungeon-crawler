// What the ?scenario= parameter loads (engine/sim/scenario.js): the named scenarios, the rules their states must obey
// and the milestones whose checkpoints they start from (there are no checkpoint files in a browser, so the engine plays the
// milestones up to the one wanted, in the page). campaign.js reaches this only through devTools(), so a normal page load
// never fetches it.
export { scenarios, rules } from './scenarios.js';
export { milestones } from './milestones.js';
