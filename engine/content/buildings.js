// What a wall tile looks like: house fronts, shops, masonry or forest thickets. A level's legend maps a map character
// to one of these ids. Optional `blockMessage` is shown when a player steps into the tile.
// Art in engine/assets/walls/<id>/ is either wall slots or upright billboards with size and tile offsets.
export const buildings = {
  'house-a': { description: 'a timber-framed house' },
  'house-b': { description: 'a plastered house' },
  'house-door': { description: 'a house with its front door' },
  'shop-alchemist': { description: 'the alchemist’s shop' },
  'shop-smith': { description: 'the smithy' },
  'stone-wall': { description: 'a town wall of rough stone' },
  'dungeon-stone': { description: 'dungeon masonry' },
  'dungeon-door': { description: 'an ironbound dungeon door' },
  'forest-thicket': { description: 'dense forest thicket', blockMessage: 'Thorns block your way.', billboards: [
    { image: 'tree.png', w: 1.8, h: 1.9, x: 0.16, z: 0.19 },
    { image: 'brush.png', w: 1.02, h: 0.60, x: -0.12, z: -0.19 },
  ] },
  'forest-trees': { description: 'trees tangled in brambles', blockMessage: 'Brambles between the trees block your way.', billboards: [
    { image: 'tree.png', w: 2.05, h: 1.9, x: -0.10, z: -0.06 },
    { image: 'brush.png', w: 0.90, h: 0.56, x: 0.15, z: 0.24 },
  ] },
  'forest-brush': { art: 'forest-thicket', description: 'low brambles', blockMessage: 'Dense brush blocks your way.', billboards: [
    { image: 'brush.png', w: 1.12, h: 0.64, x: 0, z: -0.08 },
  ] },
  'cave-rock': { description: 'rough cave rock', blockMessage: 'Cold, wet rock blocks your way.' },
  'cave-crystal-rock': { description: 'cave rock studded with glowing crystals', blockMessage: 'Crystals jut from the rock and block your way.' },
  'catacomb-wall': { description: 'dressed catacomb stone', blockMessage: 'Cold, dry stone blocks your way.' },
  'catacomb-niches': { description: 'a wall of bone-lined niches', blockMessage: 'Skulls and old bones fill the niches in the wall.' },
  'catacomb-crypt': { description: 'an arched recess with a sarcophagus', blockMessage: 'A stone sarcophagus fills the recess.' },
  'castle-wall': { description: 'dressed castle stone', blockMessage: 'Smooth, cold ashlar blocks your way.' },
  'castle-banner': { description: 'a wall hung with a heraldic banner', blockMessage: 'A heavy banner hangs on the wall, its gold thread worn thin.' },
  'castle-tapestry': { description: 'a wall hung with a woven tapestry', blockMessage: 'A heavy tapestry of a hunt hangs on the wall. Behind it, only stone.' },
  'castle-torch': { description: 'a wall with a burning torch', blockMessage: 'The torch crackles on the wall beside you. The stone is warm.' },
  'castle-slit': { description: 'a wall with an arrow slit', blockMessage: 'Daylight falls thin through the arrow slit. The wall is solid.' },
  'sewer-wall': { description: 'slimy sewer brick', blockMessage: 'Damp, mossy brick blocks your way.' },
  'sewer-outflow': { description: 'a wall with an outflow pipe', blockMessage: 'Dark water dribbles from the pipe at your feet. The brick around it is slick.' },
  'sewer-grate': { description: 'a barred side tunnel', blockMessage: 'Rusty bars close the side tunnel. They do not budge.' },
  'sewer-ladder': { description: 'a wall with an iron ladder', blockMessage: 'An iron ladder climbs the wall into the dark. Its rungs are brittle with rust.' },
};
