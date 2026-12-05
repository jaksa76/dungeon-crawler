// What a wall tile looks like: house fronts, shops, town walls, dungeon masonry. A level's legend maps a map character
// to one of these ids. Art: engine/assets/walls/<id>/, one image per wall slot of the view.
export const buildings = {
  'house-a': { description: 'a timber-framed house', wallArtScale: 2 },
  'house-b': { description: 'a plastered house' },
  'house-door': { description: 'a house with its front door' },
  'shop-alchemist': { description: 'the alchemist’s shop' },
  'shop-smith': { description: 'the smithy' },
  'stone-wall': { description: 'a town wall of rough stone' },
  'dungeon-stone': { description: 'dungeon masonry' },
  'dungeon-door': { description: 'an ironbound dungeon door' },
};
