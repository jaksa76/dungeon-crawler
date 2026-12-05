# TODO-53 — Close a container after taking its last item

## Summary

The container window (`openContainer` in `engine/ui/menus.js`, used by chests, hidden stashes and floor piles) stays open after the last item is taken and shows "Nothing left.". Close it instead, after a **Take** or **Take all** that leaves `box.stacks` empty. If anything remains (a full pack, a partial take) it stays open. Opening a container that is already empty is unchanged: it opens and shows "Nothing left.".

This is a change to the window only. The session and the simulation keep their `openBox` as they do after the Close button. What was taken is still said, so it shows in the on-screen message log once the window is gone.

## Files to Change

- `engine/ui/menus.js` — in both tap handlers of `openContainer`, call `close()` when `box.stacks` is empty after taking.
- `docs/engine/inventory.md`, `docs/engine/ui.md` — say that the window closes on the last item.
- `tests/browser/container-close.browser.mjs` — new browser test.

## Implementation Steps

1. Add the `close()` calls after `say(message)`.
2. Update the documentation.
3. Add the browser test.

## Testing

Browser, desktop (mouse) and phone held sideways (tap): taking one of several items keeps the window open; taking the last one closes it; Take all closes it; with a full pack it stays open; an emptied container opens again and stays open; a floor pile behaves the same. Run the node tests and the other browser tests that open containers (`m5`, `loot-pile`, `quickbar`).

## Risks / Edge Cases

- The tap acts on release, so the same press cannot reach the scene behind the window.
- A quick second tap on the same spot would land on the scene or HUD. Not handled.
- A pile is only opened from its own tile, which the scene does not show, so no redraw is needed for its sack.
