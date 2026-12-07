// What the defeat screen says about the death, from the death event's `source` (see session.js: { type, id, kind, name }):
// a creature ("The goblin overcame you in the dark."), a status effect ("The poison overcame you."), a trap ("A dart trap
// struck you down."), or nothing known. `effects` is the effect definitions (for the noun). A campaign's own wording is
// `respawn.defeat` (a string, or `source => string`; the source may be undefined); see docs/campaign-guide.md.
// A name is trimmed, loses trailing punctuation and a leading "The", and keeps its case. The article for a trap is
// chosen by the first letter ("An elf trap"); a campaign that needs better words sets `respawn.defeat`.
import { effectWords } from '../rules/effects.js';

export const DEFAULT_CAUSE = 'You fell in the dark.';

const clean = name => (typeof name === 'string' ? name.trim().replace(/[\s.!?,;:]+$/, '').replace(/^the\s+/i, '') : '');

export function defeatText(source, effects = {}, custom = undefined) {
  try {
    const own = typeof custom === 'function' ? custom(source) : custom;
    if (typeof own === 'string' && own.trim()) return own.trim();
  } catch (error) { console.warn(`respawn.defeat: ${error.message}`); }
  const name = clean(source?.name);
  switch (source?.type) {
    case 'effect': {
      const def = effects && Object.hasOwn(effects, source.id) ? effects[source.id] : null;
      return `The ${def ? effectWords(def).noun : name || 'sickness'} overcame you.`;
    }
    case 'trap': return `${/^[aeiou]/i.test(name) ? 'An' : 'A'} ${name || 'trap'} struck you down.`;
    case 'creature': return `The ${name || 'creature'} overcame you in the dark.`;
    default: return DEFAULT_CAUSE;
  }
}
