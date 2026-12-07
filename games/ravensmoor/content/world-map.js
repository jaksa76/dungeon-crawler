export const worldMap = {
  image: new URL('../assets/world-map.png', import.meta.url).href,
  locations: [
    { id: 'old-quarter', name: 'Old Quarter', level: 'village', x: 27, y: 59, known: true, spawn: { x: 1, z: 1, dir: 1 } },
    { id: 'undercrypt', name: 'Undercrypt', level: 'dungeon', x: 60, y: 33 },
    // The forest is a sample level, not part of the main quest: a known stop from the start, in the woods south-west of the village. Use `requires` instead of `known` to gate it.
    { id: 'elderwood', name: 'Elderwood', level: 'forest', x: 14, y: 80, known: true },
    { id: 'greybridge', name: 'Greybridge', level: 'market', x: 76, y: 63, requires: 'ravensmoor:heard-of-market' },
  ],
};
