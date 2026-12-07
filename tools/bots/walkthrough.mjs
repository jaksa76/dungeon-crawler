// A scripted bot that plays a campaign's main quest from a new game to the ending, one milestone at a time, and writes a
// checkpoint save at each. The campaign declares the milestones (games/<campaign>/milestones.js); this file runs them.
// See docs/engine/bots.md.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createSimulation } from '../../engine/index.js';
import { heal, fight, grow } from './tactics.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// Raised when a milestone cannot be reached: names the milestone and says where the bot stood.
export class MilestoneError extends Error {
  constructor(milestone, index, total, why, sim) {
    const { x, z } = sim.position, { hero } = sim.state();
    const lastSaid = sim.messages.at(-1);
    super(`Milestone ${index + 1} of ${total} not reached: "${milestone.name}" (${milestone.id}). ${why}\n` +
      `  The bot was on "${sim.level}" at (${x}, ${z}), hero level ${hero.level}, hp ${hero.hp}/${hero.maxHp}` +
      `${lastSaid ? `; last message: ${lastSaid}` : ''}.`);
    this.name = 'MilestoneError';
    Object.assign(this, { milestone: milestone.id, index });
  }
}

// What a milestone's `play(sim, p)` can do. Each throws an Error with a plain reason when it cannot.
export function helpers(sim) {
  let deaths = 0;
  sim.on('death', () => deaths++);
  const p = {
    get deaths() { return deaths; },
    // Spend skill points from levelling up, alternating strength (damage) and vitality (health).
    grow() {
      for (let n = 0; sim.state().hero.unspent > 0 && n < 20; n++) sim.spend(n % 2 === 0 ? 'strength' : 'vitality');
    },
    // Be on this level, going through `via` (a passage: { x, z, dir }) if not. A hero who died wakes at the respawn point and
    // a milestone's steps start again from there.
    ensureLevel(level, via) {
      if (sim.level !== level) p.through(via);
    },
    // Fight what is next to the hero, drinking a potion when hurt, until nothing is adjacent. Throws if the hero dies.
    brawl() {
      const base = deaths;
      for (let i = 0; i < 600 && !sim.over && deaths === base && sim.monsters().some(m => m.adjacent); i++) { heal(sim); fight(sim); }
      if (deaths !== base) throw new Error('the hero died');
    },
    // Walk to a tile (on any floor, as a scripted bot knows the map), or until it is `within` that many steps away. Awake
    // creatures that come close are fought by hit and run (kill) and the rest are outrun; `except` is one to leave alone.
    goTo({ x, z }, { level, within = 0, except = null } = {}) {
      if (level && sim.level !== level) throw new Error(`expected to be on "${level}" but was on "${sim.level}"`);
      const base = deaths;
      for (let i = 0; i < 2000; i++) {
        if (deaths !== base || sim.over) throw new Error(deaths !== base ? 'the hero died' : 'the run ended early');
        if (sim.position.x === x && sim.position.z === z) return;
        if (within && (sim.path({ x, z }, { known: false })?.length ?? Infinity) <= within) return;
        heal(sim); p.grow();
        // Something is about to reach the hero: deal with it first.
        const near = sim.state({ omniscient: true }).monsters.map(m => ({ m, steps: sim.path(m, { known: false })?.length ?? Infinity }))
          .filter(({ m, steps }) => steps <= 4 && m.mode !== 'idle' && m.id !== except).sort((a, b) => a.steps - b.steps)[0];
        if (near) { p.kill(near.m.id); continue; }
        let route = sim.path({ x, z }, { known: false });
        // Creatures block the way: go and fight the nearest one that can be reached (its tile is a goal).
        if (!route?.length) route = sim.state({ omniscient: true }).monsters.map(m => sim.path(m, { known: false })).filter(r => r?.length).sort((a, b) => a.length - b.length)[0];
        if (!route?.length) throw new Error(`no way to (${x}, ${z}): a wall or a locked door is in the way`);
        sim.face(route[0]);
        const result = sim.forward();
        if (!result.ok && result.reason === 'creature') p.brawl(); // it stands in the way: fight it (the rest are outrun)
        else if (!result.ok) throw new Error(`blocked on the way to (${x}, ${z}): ${result.reason}`);
      }
      throw new Error(`could not get to (${x}, ${z})`);
    },
    // Stand at a tile, face a direction (0 N, 1 E, 2 S, 3 W) and use what is there. Returns the open container, if any.
    useAt(at, dir) {
      p.goTo(at);
      sim.face(dir);
      return sim.interact().container;
    },
    // Open the container at a tile and take everything in it.
    loot(at, dir, what) {
      const box = p.useAt(at, dir);
      if (!box) throw new Error(`${what ?? 'the container'} at (${at.x}, ${at.z}) did not open: ${sim.messages.at(-1) ?? 'no message'}`);
      if (!sim.takeAll().ok) throw new Error(`${what ?? 'the container'} at (${at.x}, ${at.z}) was empty`);
    },
    // Wear these items, in order (each taken from the pack).
    wear(...items) {
      for (const item of items) if (sim.inventory.count(item)) { const r = sim.equip(item); if (!r.ok) throw new Error(`cannot wear ${item}: ${r.reason ?? r.message}`); }
    },
    // Walk through a passage: stand on its tile and step the way it faces.
    through(exit) {
      p.goTo(exit);
      sim.face(exit.dir);
      const result = sim.forward();
      if (!result.travelled) throw new Error(`the passage at (${exit.x}, ${exit.z}) did not lead anywhere (${result.reason})`);
    },
    // Kill a creature by hit and run. Creatures step once in 1.1 s and need 0.9 s to wind up a blow when they arrive, so
    // the hero swings once when one comes into reach and steps back before it strikes. It works against anything that
    // walks, and costs no health (a potion is drunk when the hero is hurt all the same).
    kill(id) {
      const away = (foe, at) => Math.abs(foe.x - at.x) + Math.abs(foe.z - at.z);
      let idle = 0;
      const base = deaths;
      for (let i = 0; i < 3000 && deaths === base && !sim.over; i++) {
        const foe = sim.state({ omniscient: true }).monsters.find(m => m.id === id);
        if (!foe) return;
        heal(sim); p.grow();
        const me = sim.position;
        if (away(foe, me) <= 1) {
          idle = 0;
          const dir = DIRS.findIndex(([dx, dz]) => me.x + dx === foe.x && me.z + dz === foe.z);
          sim.face(dir);
          sim.attack(foe.id);
          const map = sim.map(), taken = new Set(sim.state({ omniscient: true }).monsters.map(m => `${m.x},${m.z}`));
          const back = DIRS.map(([dx, dz], d) => ({ d, x: me.x + dx, z: me.z + dz })).filter(c => map.open(c.x, c.z) && !taken.has(`${c.x},${c.z}`))
            .sort((a, b) => away(foe, b) - away(foe, a))[0];
          if (back && away(foe, back) >= 2 && !foe.dead) { sim.face(back.d); sim.forward(); }
        } else if ((sim.path(foe, { known: false })?.length ?? Infinity) > 4) p.goTo(foe, { within: 4, except: id }); // far off: go there
        else if (idle++ < 12) sim.wait(150); // let it come
        else { idle = 0; sim.face(sim.path(foe, { known: false })[0]); sim.forward(); }
      }
      if (deaths !== base) throw new Error('the hero died');
    },
  };
  return p;
}

// Everything the milestones' result depends on: every .js, .mjs and .json file in engine/, tools/bots/ (this bot and its
// tactics) and the campaign's folder (levels, content, milestones, scenarios; not its assets). A checkpoint made from other
// contents is stale.
export function fingerprint(campaignDir) {
  const hash = crypto.createHash('sha256');
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== 'assets') walk(file); } else if (/\.(js|mjs|json)$/.test(entry.name)) hash.update(path.relative(ROOT, file)).update(fs.readFileSync(file));
    }
  };
  walk(path.join(ROOT, 'engine'));
  walk(path.join(ROOT, 'tools', 'bots'));
  walk(campaignDir);
  return hash.digest('hex').slice(0, 16);
}

// Play the milestones in order from a new game. After each, check `reached(sim)` and call `onMilestone(milestone, snapshot)`.
// Throws a MilestoneError naming the first milestone it could not reach.
export async function playMilestones({ campaign, milestones, seed = 1, maxDeaths = 8, onMilestone }) {
  const sim = await createSimulation({ campaign, seed, respawn: true }); // a hero who dies wakes at the respawn point, as a player does
  const p = helpers(sim);
  for (const [index, milestone] of milestones.entries()) {
    let why = null;
    for (let attempt = 0; ; attempt++) {
      const base = p.deaths;
      why = null;
      try { await milestone.play(sim, p); } catch (error) { why = `The bot stopped: ${error.message}`; }
      if (why === null && !milestone.reached(sim)) why = 'The bot finished its steps, but the milestone\'s condition does not hold.';
      if (why === null) break;
      if (p.deaths === base) break; // not a death: trying again would change nothing
      if (p.deaths >= maxDeaths) { why += ` (the hero has died ${p.deaths} times)`; break; }
    }
    if (why !== null) throw new MilestoneError(milestone, index, milestones.length, why, sim);
    await onMilestone?.(milestone, sim.snapshot(), sim);
  }
  return sim;
}

// Checkpoints are saves written at each milestone: <dir>/<milestone id>.json = { milestone, fingerprint, seed, save }.
// They are generated (and git-ignored), and rebuilt whenever the fingerprint of the contents changes. A build goes into a
// fresh temporary folder that then replaces `dir`, so a reader never sees a half-written set and two builds do not tangle.
export async function buildCheckpoints({ campaign, milestones, campaignDir, dir, seed = 1 }) {
  const print = fingerprint(campaignDir), work = `${dir}.${process.pid}.${Date.now()}.tmp`, checkpoints = {};
  fs.mkdirSync(work, { recursive: true });
  try {
    const sim = await playMilestones({ campaign, milestones, seed, onMilestone: (milestone, save) => {
      checkpoints[milestone.id] = { milestone: milestone.id, fingerprint: print, seed, save };
      const file = path.join(work, `${milestone.id}.json`);
      fs.writeFileSync(`${file}.part`, JSON.stringify(checkpoints[milestone.id]));
      fs.renameSync(`${file}.part`, file);
    } });
    fs.rmSync(dir, { recursive: true, force: true });
    try { fs.renameSync(work, dir); } catch { /* another build replaced it first: its files are as good */ }
    return { sim, fingerprint: print, checkpoints };
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
}

// The save at a milestone: read from disk when it is there and current, otherwise every checkpoint is rebuilt first.
export async function loadCheckpoint(id, options) {
  if (!options.milestones.some(m => m.id === id)) throw new Error(`no milestone "${id}"`);
  const print = fingerprint(options.campaignDir), seed = options.seed ?? 1;
  let checkpoint = null;
  try { checkpoint = JSON.parse(fs.readFileSync(path.join(options.dir, `${id}.json`), 'utf8')); } catch { /* missing or unreadable: rebuild */ }
  if (checkpoint?.fingerprint === print && checkpoint.seed === seed) return checkpoint.save;
  const built = (await buildCheckpoints(options)).checkpoints[id];
  if (!built) throw new Error(`rebuilding the checkpoints did not produce "${id}"`);
  return built.save;
}
