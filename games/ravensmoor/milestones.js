// Ravensmoor's main quest as a bot plays it (docs/engine/bots.md, "Playing the whole campaign"): each milestone says how to
// tell it has been reached and how to get there from the one before.
//
// The Old Quarter's tile (3, 2) has the start chest (north side), the hooded stranger (south side) and the eastern door to
// the Undercrypt. Directions are 0 N, 1 E, 2 S, 3 W.
const square = { x: 3, z: 2 }, gate = { x: 15, z: 15 };
const door = { ...square, dir: 1 }, ensureCrypt = (sim, p) => p.ensureLevel('dungeon', door);
const quest = sim => sim.session.quests.status('raven-seal');

export const milestones = [
  { id: 'accepted-quest', name: 'accepted the Raven Seal quest',
    reached: sim => ['accepted', 'search'].includes(quest(sim)) && sim.inventory.count('raven-horn') === 1,
    play(sim, p) {
      p.goTo(square);
      sim.face(2);
      if (!sim.talk().dialogue) throw new Error('the hooded stranger did not speak');
      sim.choose(0);
    } },
  { id: 'supplied', name: 'took the supplies from the village chest, wore the sword and read the scroll',
    reached: sim => sim.equipment.worn.weapon === 'rusty-sword' && sim.spells().some(s => s.id === 'firebolt'),
    play(sim, p) {
      p.loot(square, 0, 'the village chest');
      p.wear('rusty-sword');
      sim.use('scroll-firebolt');
    } },
  { id: 'in-undercrypt', name: 'entered the Undercrypt',
    reached: sim => sim.level === 'dungeon' && quest(sim) === 'search',
    play(sim, p) { ensureCrypt(sim, p); } },
  { id: 'crypt-gate-open', name: 'sounded the Raven horn and opened the crypt gate',
    reached: sim => sim.session.api.find('dungeon', 'crypt-gate').isOpen(),
    play(sim, p) { ensureCrypt(sim, p); sim.use('raven-horn'); } },
  { id: 'has-warden-key', name: 'has the warden\'s key',
    reached: sim => sim.inventory.count('key') === 1,
    play(sim, p) { ensureCrypt(sim, p); p.loot({ x: 11, z: 1 }, 1, 'the warden\'s lockbox'); } },
  { id: 'seal-gate-open', name: 'unlocked the warded gate',
    reached: sim => sim.session.api.find('dungeon', 'seal-gate').isOpen(),
    play(sim, p) { ensureCrypt(sim, p); p.useAt(gate, 2); sim.forward(); } },
  { id: 'warden-defeated', name: 'defeated the Seal Warden',
    reached: sim => !!sim.session.api.find('dungeon', 'seal-warden').state.dead,
    play(sim, p) { ensureCrypt(sim, p); p.kill('seal-warden'); } },
  { id: 'has-raven-seal', name: 'has the Raven Seal',
    reached: sim => sim.inventory.count('raven-seal') === 1,
    play(sim, p) { ensureCrypt(sim, p); p.loot({ x: 12, z: 19 }, 3, 'the stone reliquary'); } },
  { id: 'seal-returned', name: 'returned the Raven Seal and reached the ending',
    reached: sim => sim.outcome === 'won' && sim.flags.get('ravensmoor:seal-returned') === true,
    play(sim, p) {
      if (sim.level === 'dungeon') p.through({ x: 1, z: 1, dir: 3 });
      p.goTo(square);
      sim.face(2);
      sim.talk();
      sim.choose(0);
    } },
];
