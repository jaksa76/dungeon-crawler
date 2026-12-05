# TODO-52 — Clicking the southern warded gate does not open it

## Summary

Space opens the Undercrypt's warded gate with the iron key, but a click or tap on the gate does nothing. A shut door is a wall to the renderer (`cellLookup` in `engine/core/session.js` returns `{ wall: art, door }`), and the compositor stamps every wall face into the pick buffer with no target (`targets.stamp(..., null, ...)`). Space works because `session.interact` reads the door from the cell ahead instead of from the picture.

Give the face of a shut door a pick target when it is the one Use reaches: straight ahead (`l = 0`), one tile away (`d = 1`), front face. `interactTarget` then calls the door's own `interact(game)`, so keys, messages, sound and redraw behave as with Space. A hidden door that has not been revealed gets no target, so hover does not give it away. Doors farther off or to the side stay unclickable, matching Space.

## Files to Change

- `engine/render/view.js` — `compose` carries `door` on a front wall item whose cell has a shut door.
- `engine/render/scene-targets.js` — add `doorTarget(item)`, which returns `{ kind: 'door', id, entity }` or `null`.
- `engine/core/scene-input.js` — hover text for a door with no name (the secret door) is "Use the door". Doors get no `name` for this, as named things show on the minimap.
- `engine/render/compositor.js` — stamp wall faces with `doorTarget(it)`.
- `docs/engine/interaction.md` — describe clicking a door.
- `tests/ravensmoor/undercrypt-mechanics.test.mjs`, `tests/browser/door-click.browser.mjs` — tests.

## Implementation Steps

1. Reproduce in the browser: stand at (15,15) facing south in the Undercrypt and click the gate.
2. Make the changes above.
3. Update the documentation.

## Testing

- Unit: pointing at the gate says it is locked without the key and opens it with the key; no target from two tiles away, for an unfound secret door, or once the door is open.
- Browser: mouse click and hover text on desktop, tap on a phone held sideways, no hover on the secret door until it is found. Run the other browser tests, `m5` and the swipe tests in particular.

## Risks / Edge Cases

- The whole face of the door tile is the target, including the masonry around the arch, as it is one wall image.
- The face fills much of the view. A touch drag over it must still move or turn rather than use the door.
- A click names the door, so it opens it even when a pile lies underfoot, where Space would open the pile first.
- An open door has no face, so only Space closes it. That is unchanged.
