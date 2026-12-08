export const worldMap = {
  image: new URL('../assets/world-map.png', import.meta.url).href,
  locations: [
    { id: 'old-quarter', name: 'Old Quarter', level: 'village', x: 27, y: 59, known: true, spawn: { x: 1, z: 1, dir: 1 } },
    { id: 'undercrypt', name: 'Undercrypt', level: 'dungeon', x: 60, y: 33 },
    // The forest is a sample level, not part of the main quest: a known stop from the start, in the woods south-west of the village. Use `requires` instead of `known` to gate it.
    { id: 'elderwood', name: 'Elderwood', level: 'forest', x: 14, y: 80, known: true },
    // Another sample, not part of the main quest: the natural caves under the Elderwood (the engine's cave kit).
    { id: 'root-hollows', name: 'Root Hollows', level: 'cave', x: 22, y: 88, known: true },
    // And another: old burial vaults under the north-eastern hills (the engine's catacomb kit).
    { id: 'bone-vaults', name: 'Bone Vaults', level: 'catacomb', x: 77, y: 19, known: true },
    // And another: an old keep above the northern forest (the engine's castle kit).
    { id: 'greyhall-keep', name: 'Greyhall Keep', level: 'castle', x: 46, y: 15, known: true },
    // And the last: the outfall of the old sewers, where the river road crosses the water (the engine's sewer kit).
    { id: 'muckwater-outfall', name: 'Muckwater Outfall', level: 'sewer', x: 25, y: 31, known: true },
    { id: 'greybridge', name: 'Greybridge', level: 'market', x: 76, y: 63, requires: 'ravensmoor:heard-of-market' },
  ],
};
