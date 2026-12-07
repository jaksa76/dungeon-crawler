// Where bots and tests start when Ravensmoor is balanced (node tools/play.mjs --scenario <name>; see docs/engine/bots.md), and
// the rules that tell a state the game can reach from one it cannot. In the browser: ?scenario=<name> (the campaign opts in with devTools).
//
// A scenario is plain data for the engine's simulation. Most start from a checkpoint (`from`: a milestone id of milestones.js,
// the game as the walkthrough bot has it there) with a few changes on top, so they stay true when the game changes.

export const scenarios = {
  // The whole game from the first step, as a new player starts it.
  start: {},
  // The Undercrypt as a player first enters it: the starting kit plus the village chest (the rusty sword worn, potions, a
  // torch, the scroll read), the quest accepted.
  undercrypt: { from: 'in-undercrypt' },
  // The same with the gear Ravensmoor hides: the village crate's mail, the Undercrypt hoard's mace and shield, a helmet.
  // (The village crate and the Undercrypt hoard are emptied into the pack first, so the gear is not also still in them.)
  'undercrypt-geared': { from: 'in-undercrypt', loot: ['village:1,3,S', 'dungeon:crypt-hoard'], equip: ['iron-mace', 'iron-shield', 'rusty-mail', 'iron-helmet'] },
  // The same, bare-handed: what happens to a player who skipped the chest (they took the quest, nothing else).
  'undercrypt-unarmed': { from: 'accepted-quest', level: 'dungeon' },
  // The Seal Warden's fight: the warded gate unlocked, the hero level 6 in the hoard's gear with potions and gold, in the passage
  // beyond the gate, to test the warden and the way back.
  'warden-fight': { from: 'seal-gate-open', loot: ['village:1,3,S', 'dungeon:crypt-hoard'], equip: ['iron-mace', 'iron-shield', 'rusty-mail', 'iron-helmet'],
    hero: { level: 6 }, gold: 120, items: [{ item: 'health-potion', qty: 4 }], at: { x: 15, z: 16, dir: 2 } },
  // One snake, one armed hero, nothing else: a duel to measure the snake alone.
  'snake-duel': {
    level: 'dungeon', at: { x: 1, z: 1, dir: 2 }, clear: true, grace: 0, equip: ['rusty-sword'], items: [{ item: 'health-potion', qty: 2 }],
    spawn: [{ kind: 'snake', id: 'duel-snake', x: 1, z: 3, dir: 0 }],
  },
};

// What a real game of Ravensmoor always obeys, whatever the player did (engine/sim/scenario.js, checkRules). The Raven Seal
// quest, the one-of-a-kind items the levels hand out once, and the warden who guards the seal.
const QUEST = 'raven-seal', RETURNED = 'ravensmoor:seal-returned', RELIQUARY = 'dungeon:seal-reliquary';
// Containers whose contents are put there by code, not by a placement's `contents`: key -> items.
const HIDDEN_HOMES = { [RELIQUARY]: ['raven-seal'] };
const stacksOf = list => (list ?? []).reduce((sum, stack) => sum + (stack.qty ?? 1), 0);
const sum = places => Object.values(places).reduce((a, b) => a + b, 0);
const describe = places => Object.entries(places).map(([place, n]) => `${n} in ${place}`).join(', ');

// Where each item is placed by the levels: item -> [container key] (a placement's static `contents`, and HIDDEN_HOMES).
function homesOf(sim) {
  const homes = new Map(), put = (item, key, qty = 1) => homes.set(item, [...(homes.get(item) ?? []), ...Array(qty).fill(key)]);
  for (const levelId of Object.keys(sim.session.definitions)) {
    for (const box of sim.session.world.all(levelId, 'prop')) {
      for (const { item, qty = 1 } of box.placement?.behavior?.contents ?? []) put(item, `${levelId}:${box.id ?? `${box.x},${box.z},${box.side}`}`, qty);
    }
  }
  for (const [key, items] of Object.entries(HIDDEN_HOMES)) for (const item of items) put(item, key);
  return homes;
}
// One-of-a-kind items: placed exactly once, one at a time, and never dropped by creatures (no value or `drop: false`), so a
// real game holds at most one of them. Gear that creatures can drop (the iron mace, the rusty mail) is not here: a second
// one can be real.
function uniqueItems(sim) {
  const defs = sim.session.itemDefs;
  return [...homesOf(sim)].filter(([item, at]) => at.length === 1 && !(defs[item].stack > 1) && (defs[item].drop === false || !(defs[item].value > 0))).map(([item, [home]]) => ({ item, home }));
}
// Where an item is: the pack, worn, a container that has been opened (its stacks), the floor, and the container that has not
// been opened yet (it still holds what the level puts in it).
function whereIs(sim, item, home) {
  const { containers, piles } = sim.session, places = {};
  const add = (place, n) => { if (n > 0) places[place] = (places[place] ?? 0) + n; };
  add('the pack', sim.inventory.count(item));
  add('the worn gear', Object.values(sim.equipment.worn).filter(id => id === item).length);
  for (const [key, stacks] of containers) add(`the container ${key.split(':')[1]}`, stacksOf(stacks.filter(s => s.id === item)));
  for (const [key, stacks] of piles) add(`the floor at ${key}`, stacksOf(stacks.filter(s => s.id === item)));
  if (home && !containers.has(home)) add(`its unopened container ${home.split(':')[1]}`, 1);
  return places;
}
const stranger = sim => sim.session.world.all('village', 'npc').find(npc => npc.kind === 'hooded');

export const rules = [
  { id: 'quest-matches-flags', name: 'the Raven Seal quest stage matches its flags',
    check(sim) {
      const stage = sim.session.quests.status(QUEST), returned = sim.flags.get(RETURNED) === true;
      if (stage === 'completed' && !returned) return `the quest is completed but the flag ${RETURNED} is not set`;
      if (stage !== 'completed' && returned) return `the flag ${RETURNED} is set but the quest is ${stage === null ? 'not started' : `at "${stage}"`}, not completed`;
    } },
  { id: 'horn-given-by-stranger', name: 'the Raven horn only exists once the stranger has given it',
    check(sim) {
      const gave = stranger(sim)?.state.gaveHorn === true, stage = sim.session.quests.status(QUEST);
      // The stranger hands the horn over on the first talk, before the offer: a horn with the quest not started is a declined offer.
      if (!gave && sim.inventory.count('raven-horn')) return 'the hero has the Raven horn but the hooded stranger has not given it (his state says he has not)';
      if (!gave && stage !== null) return `the quest is ${stage === 'completed' ? 'completed' : `at "${stage}"`} but the hooded stranger, who gives the quest, never spoke to the hero (no horn given)`;
    } },
  { id: 'one-of-a-kind-items', name: 'each one-of-a-kind item the levels place once is in one place',
    check(sim) {
      const problems = [];
      for (const { item, home } of uniqueItems(sim)) {
        const places = whereIs(sim, item, home);
        if (sum(places) > 1) problems.push(`there is one ${sim.session.itemDefs[item].name} and the state has ${sum(places)}: ${describe(places)}`);
      }
      return problems;
    } },
  { id: 'seal-exists-until-returned', name: 'the Raven Seal exists until the quest is completed, and is gone after',
    check(sim) {
      const places = whereIs(sim, 'raven-seal', RELIQUARY), total = sum(places);
      if (sim.session.quests.status(QUEST) === 'completed') return total ? `the quest is completed, so the seal went to the stranger, but there is still ${describe(places)}` : undefined;
      if (total === 0) return 'the Raven Seal is nowhere (not in the pack, the floor or the reliquary), so the quest cannot be finished';
    } },
  { id: 'warden-guards-seal', name: 'the reliquary opens only once the Seal Warden is dead',
    check(sim) {
      const warden = sim.session.api.find('dungeon', 'seal-warden');
      if (warden?.state.dead) return;
      if (sim.session.containers.has(RELIQUARY)) return 'the stone reliquary has been opened (its seal taken or left) but the Seal Warden is alive';
      if (sim.inventory.count('raven-seal')) return 'the hero has the Raven Seal but the Seal Warden, who guards it, is alive';
    } },
];
