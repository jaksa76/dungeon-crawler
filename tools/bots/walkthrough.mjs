// A scripted bot that plays a campaign's main quest from a new game to the ending, one milestone at a time, and writes a
// checkpoint save at each. The campaign declares the milestones (games/<campaign>/milestones.js); the engine runs them
// (engine/sim/playthrough.js, which also works in a browser); this file adds the checkpoint files.
// See docs/engine/bots.md.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { playMilestones } from '../../engine/index.js';

export { MilestoneError, milestoneHelpers, playMilestones, checkpointsFrom } from '../../engine/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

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
