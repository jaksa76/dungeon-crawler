# TODO-66: Define the gold currency item in the engine

## Design

`engine/content/items.js` gets `gold`: `currency: true`, the atlas icon `gold-coin`, stack 9999, value 1, `drop: false`, a
generic description. Any campaign can then put `{ item: 'gold', qty }` in containers and loot without defining it.
Ravensmoor's own definition shrinks to the house-rule override `gold: { description }` (its name, icon and behaviour were
identical to the engine's), so its text is unchanged. Item ids in saves still resolve: the id is the same and nothing else
refers to the definition's origin. The wallet UI now always shows (a known limit), since the engine always has a currency item.

## Files

- `engine/content/items.js`, `games/ravensmoor/content/items.js`
- `tests/engine/gold.test.mjs` (new: a campaign with no items holds gold in a chest and takes it into the purse)
- `docs/campaign-guide.md`, `docs/engine/inventory.md`, `docs/engine/content.md`, `docs/engine/behaviour.md`
