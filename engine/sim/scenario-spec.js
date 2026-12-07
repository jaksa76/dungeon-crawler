// Checks a scenario's fields before anything is built from it, so a typo in a URL or a JSON file fails with a message naming
// the key instead of being ignored or doing something odd (the scenario can come from ?scenario={...}). See simulation.js for the fields.
const KEYS = ['save', 'from', 'level', 'at', 'hero', 'gold', 'remove', 'items', 'equip', 'spells', 'loot', 'clear', 'spawn', 'flags', 'grace', 'goal', 'setup'];
const HERO_KEYS = ['name', 'spent', 'xp', 'level', 'hp', 'mp'];
const AT_KEYS = ['x', 'z', 'dir'];
const ENTRY_KEYS = ['item', 'qty'];

export function validateScenario(scenario, { items, levels, spells = {} }) {
  const bad = (key, message) => { throw new Error(`scenario: "${key}" ${message}`); };
  const own = (object, key) => Object.hasOwn(object, key);
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const whole = (key, value, min = 0) => { if (!Number.isInteger(value) || value < min) bad(key, `must be a whole number of at least ${min}, not ${JSON.stringify(value)}`); };
  const known = (key, object, allowed) => { for (const name of Object.keys(object)) if (!allowed.includes(name)) bad(`${key}.${name}`.replace(/^\./, ''), `is not a known field (known: ${allowed.join(', ')})`); };
  const itemId = (key, id) => { if (typeof id !== 'string' || !own(items, id)) bad(key, `names ${JSON.stringify(id)}, which is not an item of this campaign`); };
  if (!isObject(scenario)) throw new Error('scenario: must be an object');
  known('', scenario, KEYS);
  if (scenario.from !== undefined && typeof scenario.from !== 'string') bad('from', 'must be a milestone id (a string)');
  if (scenario.level !== undefined) { if (typeof scenario.level !== 'string' || !own(levels, scenario.level)) bad('level', `names ${JSON.stringify(scenario.level)}, which is not a level (there are: ${Object.keys(levels).join(', ')})`); }
  if (scenario.at !== undefined) {
    if (!isObject(scenario.at)) bad('at', 'must be { x, z, dir }');
    known('at', scenario.at, AT_KEYS);
    whole('at.x', scenario.at.x); whole('at.z', scenario.at.z);
    if (scenario.at.dir !== undefined && ![0, 1, 2, 3].includes(scenario.at.dir)) bad('at.dir', 'must be 0 (north), 1, 2 or 3');
  }
  if (scenario.hero !== undefined) {
    const hero = scenario.hero;
    if (!isObject(hero)) bad('hero', 'must be an object');
    known('hero', hero, HERO_KEYS);
    if (hero.name !== undefined && typeof hero.name !== 'string') bad('hero.name', 'must be a string');
    for (const key of ['xp', 'hp', 'mp']) if (hero[key] !== undefined) whole(`hero.${key}`, hero[key]);
    if (hero.level !== undefined) whole('hero.level', hero.level, 1);
    if (hero.spent !== undefined) {
      if (!isObject(hero.spent)) bad('hero.spent', 'must be an object of attribute points');
      for (const [attribute, points] of Object.entries(hero.spent)) whole(`hero.spent.${attribute}`, points);
    }
  }
  if (scenario.gold !== undefined) whole('gold', scenario.gold);
  if (scenario.grace !== undefined) whole('grace', scenario.grace);
  if (scenario.clear !== undefined && typeof scenario.clear !== 'boolean') bad('clear', 'must be true or false');
  for (const key of ['items', 'remove']) {
    if (scenario[key] === undefined) continue;
    if (!Array.isArray(scenario[key])) bad(key, 'must be a list of { item, qty }');
    scenario[key].forEach((entry, i) => {
      if (!isObject(entry)) bad(`${key}[${i}]`, 'must be { item, qty }');
      known(`${key}[${i}]`, entry, ENTRY_KEYS);
      itemId(`${key}[${i}].item`, entry.item);
      if (entry.qty !== undefined) whole(`${key}[${i}].qty`, entry.qty, 1);
    });
  }
  if (scenario.equip !== undefined) {
    if (!Array.isArray(scenario.equip)) bad('equip', 'must be a list of item ids');
    scenario.equip.forEach((id, i) => itemId(`equip[${i}]`, id));
  }
  if (scenario.spells !== undefined) {
    if (!Array.isArray(scenario.spells)) bad('spells', 'must be a list of spell ids');
    scenario.spells.forEach((id, i) => { if (typeof id !== 'string' || !own(spells, id)) bad(`spells[${i}]`, `names ${JSON.stringify(id)}, which is not a spell of this campaign`); });
  }
  if (scenario.loot !== undefined) {
    if (!Array.isArray(scenario.loot) || scenario.loot.some(key => typeof key !== 'string' || !/^[^:]+:.+$/.test(key))) bad('loot', 'must be a list of container keys like "dungeon:crypt-hoard"');
  }
  if (scenario.flags !== undefined) {
    if (!isObject(scenario.flags)) bad('flags', 'must be an object of flag names and values');
    for (const [name, value] of Object.entries(scenario.flags)) {
      if (!/^[A-Za-z][\w.:-]*$/.test(name) || name === '__proto__') bad(`flags.${name}`, 'is not a usable flag name');
      if (!['string', 'number', 'boolean'].includes(typeof value) && value !== null) bad(`flags.${name}`, 'must be a string, number, boolean or null');
    }
  }
  if (scenario.spawn !== undefined && (!Array.isArray(scenario.spawn) || scenario.spawn.some(s => !isObject(s) || typeof s.kind !== 'string'))) bad('spawn', 'must be a list of { kind, x, z, ... }');
  for (const key of ['goal', 'setup']) if (scenario[key] !== undefined && typeof scenario[key] !== 'function') bad(key, 'must be a function');
}
