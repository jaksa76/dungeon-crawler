// The ground and the sky around a level. Art: engine/assets/environments/<id>/ holds floor.png and, for an open sky,
// backdrop-<N|E|S|W>.png or a single image URL. `atmosphere` darkens what is far away (a colour, and the distances where the fog starts and
// is complete); `exploration.radius` is how far the player's map is revealed around them (none: the whole level).
// A level may override either.
export const environments = {
  town: { backdrop: true },
  dungeon: { atmosphere: { color: '#08090e', near: 0.55, far: 3.2 }, exploration: { radius: 3 } },
  forest: {
    backdrop: new URL('../assets/environments/forest/backdrop.png', import.meta.url).href,
    atmosphere: { color: '#101a17', near: 1.3, far: 6, showBackdrop: true },
  },
  // A natural cave: cold slate rock under a low rock ceiling that fades into the dark, lit from within by torches and crystals.
  cave: {
    backdrop: new URL('../assets/environments/cave/backdrop.png', import.meta.url).href,
    atmosphere: { color: '#07090f', near: 0.9, far: 4.6, showBackdrop: true },
    exploration: { radius: 4 },
  },
  // A catacomb: warm dressed stone and bone-lined niches under a low vault, lit by candles.
  catacomb: {
    backdrop: new URL('../assets/environments/catacomb/backdrop.png', import.meta.url).href,
    atmosphere: { color: '#0b0806', near: 1.0, far: 5.0, showBackdrop: true },
    exploration: { radius: 4 },
  },
  // A sewer: old red-brown brick tunnels under a brick barrel vault, wet and murky green-black, with a dark water channel in the floor.
  sewer: {
    backdrop: new URL('../assets/environments/sewer/backdrop.png', import.meta.url).href,
    atmosphere: { color: '#070d09', near: 1.0, far: 5.2, showBackdrop: true },
    exploration: { radius: 4 },
  },
  // A castle interior: light dressed stone, banners and torches under a timber-beamed ceiling, warm and dim.
  castle: {
    backdrop: new URL('../assets/environments/castle/backdrop.png', import.meta.url).href,
    atmosphere: { color: '#17110e', near: 1.2, far: 6.0, showBackdrop: true },
    exploration: { radius: 5 },
  },
};
