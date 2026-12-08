// Things that stand in a level: furniture, containers, fixtures. Size in tiles (w/h must match the art's proportions;
// `sideW` is the width seen from the side when it differs). `behavior` is the default for Use; a placement in a level
// may give its own (see engine/rules/interaction.js and loot.js). Art: engine/assets/props/<id>/.
export const props = {
  stall: { w: 1.295, h: 1.05, sideW: 0.49, behavior: { type: 'examine', text: 'Wares crowd the stall’s counter.' } },
  well: { w: 0.619, h: 0.8, behavior: { type: 'examine', text: 'Moss clings to the old stones of the well.' } },
  barrel: { w: 0.231, h: 0.32, behavior: { type: 'open', title: 'Barrel', text: 'You pry up the lid of the sealed barrel. It smells faintly of pickled fish.',
    loot: { entries: [{ item: 'health-potion', weight: 2 }, { item: 'mana-potion' }] } } },
  crate: { w: 0.265, h: 0.28, behavior: { type: 'open', title: 'Crate', text: 'The nails are loose. Under the straw there is something wrapped in cloth.',
    loot: { entries: [{ item: 'torch' }, { item: 'scroll' }, { item: 'leather-cap' }] } } },
  chest: { w: 0.289, h: 0.26 },
  lamppost: { w: 0.62, h: 1.35, behavior: { type: 'examine', text: 'The lamp burns steadily, keeping the shadows at bay.' } },
  'woodland-fern': { w: 0.59, h: 0.36, behavior: { type: 'examine', text: 'Rain beads on the fern’s fronds.' } },
  'glowcap-cluster': { w: 0.40, h: 0.25, behavior: { type: 'examine', text: 'The caps shine pale green in the shade.' } },
  'cave-stalagmites': { w: 0.5, h: 0.78, behavior: { type: 'examine', text: 'Water has dripped on this spot for ten thousand years, and left a pale spire.' } },
  'cave-rubble': { w: 0.6, h: 0.26, behavior: { type: 'examine', text: 'Fallen rock lies in a heap. Nothing hides in it but spiders.' } },
  'cave-pool': { w: 0.7, h: 0.2, behavior: { type: 'examine', text: 'The water is black, still and very cold.' } },
  'cave-crystals': { w: 0.42, h: 0.52, behavior: { type: 'examine', text: 'The crystals glow a soft blue, and hum faintly when you touch them.' } },
  'cave-brazier': { w: 0.34, h: 0.62, behavior: { type: 'examine', text: 'An iron brazier, still burning. Someone has been here lately.' } },
  'cave-bones': { w: 0.5, h: 0.2, behavior: { type: 'examine', text: 'Old bones, gnawed clean and scattered. Whatever it was, it did not leave.' } },
  'catacomb-sarcophagus': { w: 0.7, h: 0.42, behavior: { type: 'examine', text: 'A stone sarcophagus, its lid sealed with dust. The carved cross has worn almost smooth.' } },
  'catacomb-sarcophagus-open': { w: 0.72, h: 0.42, behavior: { type: 'examine', text: 'The lid has been broken and thrown aside. The bones inside lie as if someone had looked through them.' } },
  'catacomb-candelabrum': { w: 0.3, h: 0.62, behavior: { type: 'examine', text: 'Three candles burn on an iron stand, and the flames lean towards you.' } },
  'catacomb-candles': { w: 0.34, h: 0.24, behavior: { type: 'examine', text: 'A cluster of stubs in a puddle of wax. Someone leaves these for the dead.' } },
  'catacomb-skulls': { w: 0.5, h: 0.3, behavior: { type: 'examine', text: 'Skulls, stacked in a neat pyramid. Whoever did it took care.' } },
  'catacomb-bones': { w: 0.56, h: 0.18, behavior: { type: 'examine', text: 'Long bones and a few ribs lie in a heap, sorted by nobody.' } },
  'catacomb-urn': { w: 0.3, h: 0.46, behavior: { type: 'examine', text: 'A funerary urn, banded with a black meander. It is sealed with wax and full of ash.' } },
  'catacomb-altar': { w: 0.64, h: 0.5, behavior: { type: 'examine', text: 'A stone altar with a skull and a burning stub. The wax is still soft.' } },
};
