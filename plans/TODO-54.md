# TODO-54 — Regenerate the Undercrypt floor at 320×180

## Summary

Ship one native-resolution asset in Ravensmoor: the Undercrypt floor. Generate its replacement with OpenAI image generation using the current floor and an in-game Undercrypt screenshot as references. The dungeon must still render correctly with its existing walls, props and creatures. Review before-and-after captures from the same positions on desktop and landscape mobile. Inspect the existing 16×16 icons and file a separate story if they show a visible defect. This pilot is the prerequisite for the remaining native art stories, including TODO-57 for House A.

## Context

- `games/ravensmoor/levels/undercrypt.js` uses the dungeon environment. The game loads its `floor.png` through `loadSlotImages` and checks that the floor and required walls loaded before activating the dungeon.
- `engine/core/game.js` draws the 640×360 projection into a 320×180 scene buffer using a canvas transform. The same buffer feeds the desktop and landscape mobile layouts. `createCompositor.draw` draws the backdrop, floor, ground fog, then geometry. It mirrors the floor horizontally on alternate steps and uses projected coordinates for fog and picking.
- The existing 640×360 floor has a transparent upper region. The compositor supplies the dungeon atmosphere behind it. Preserve that relationship with a continuous floor layer extending beneath wherever the renderer places walls and doors. Their screen positions change with the player’s location and facing.
- `tools/dungeon-art.mjs` currently couples floor generation to the wall projection dimensions and rewrites the wall slots when run. `tools/pixelate.mjs` can sample native pixel blocks from a generated image, but it infers its crop from the magenta surround. It cannot infer the intended vertical placement if the transparent upper field is also used as the only crop guide.

## Design choices

1. **Capture the baseline.** Serve the repo and open `games/ravensmoor/?level=dungeon&debug` with a fixed seed. Capture the entrance view and a corridor and a corner with different wall positions on desktop at 1100×800 and landscape mobile at 844×390 with touch. Record positions, facing and step parity so the comparison uses the same scene. Capture the quick bar and satchel at intended icon sizes with the default pixel atlas.
2. **Generate and bake the floor.** Follow the project pixel-art skill and its facade and floor guidance. Use OpenAI image generation to paint a dark, neutral stone floor with the existing perspective and stone scale, an unobtrusive pattern under horizontal mirroring, and continuous coverage to the sides and bottom. Ask for floor texture only, with no painted walls, wall shadows, borders or seams tied to any particular room layout. Establish an explicit 16:9 frame and floor placement within it. Crop that fixed frame, sample its blocks into a 320×180 PNG and keep the intended transparent upper field. If using `tools/pixelate.mjs`, use a full rectangular color band for the crop and apply the upper alpha mask on the known output grid. Inspect the result for magenta fringe, clean edges and the intended horizon coverage. Save the selected generated source, the prompt and reproducible bake instructions.
3. **Use the existing projection with mixed art.** Keep the 640×360 projection and current slot geometry. The compositor already draws the floor into a full-view rectangle under a transform, so the 320×180 source can map to the 320×180 scene buffer at 1:1. Verify the transformed destination and disable smoothing locally for the matched native floor draw if needed, restoring the previous state for later layers. Keep existing behavior for custom and experimental views whose destination size differs. Preserve mirroring, fog layering, transitions and picking. Document the rule for later stories: evaluate native size against the actual destination in logical canvas pixels. Facade slot rounding and deep-row generation belong to the facade stories.
4. **Verify the pilot.** Compare matched scenes on both layouts at rest, during or immediately after a step, and at both floor parities. Check stone clarity and distance fog. Verify that the floor covers the visible ground as wall and door positions change across the entrance, corridor and corner views. Travel between town and the Undercrypt and check that existing assets still load and controls still work. Confirm a native floor draw in the runtime canvas by inspecting the loaded image and effective destination dimensions. Review the default icons in the HUD and satchel. Open a separate TODO only if a visible defect is reproducible. Keep before-and-after captures available for review.

## Files to Change

- `engine/assets/environments/dungeon/floor.png` — replace with the native 320×180 runtime image.
- `art/engine/painted/` — keep the selected native-floor generation and matching prompt alongside the existing sources. Keep the relative paths and crop coordinates in the reproduction instructions.
- `tools/dungeon-art.mjs` — give the dungeon floor its own native bake dimensions and source framing independent of the wall extraction. Provide a floor-only rebuild path and check that the full tool run produces the same floor without a change to the existing wall output.
- `engine/render/compositor.js` — check `createCompositor.draw` and `drawFlipped` for exact native mapping and local smoothing control. Reuse the current floor draw if it already maps the new image exactly as intended.
- `docs/art/rebake.md` and `.claude/skills/pixel-art/facades.md` — record the native floor workflow, the mixed-resolution rule, and the lessons from the generation and verification pass.
- Add a regression assertion to an affected browser test for the loaded 320×180 floor alongside existing wall assets. Run `tests/browser/undercrypt-mechanics.browser.mjs`, `tests/browser/far-view.browser.mjs` and `tests/browser/quickbar.browser.mjs`, plus `node --test tests/engine/*.test.mjs tests/ravensmoor/*.test.mjs`.

## Risks / Edge Cases

- Automatically cropping around the painted pixels can shift the floor’s horizon or expose empty pixels in the visible ground. Verify the alpha boundary and floor coverage across several positions and headings.
- A high-contrast mark jumps when mirrored and can make motion look like a swap between two floors. Check alternate steps with screenshots at matching positions and headings.
- The 320×180 asset works at 1:1 in the standard scene buffer. A custom destination may still need scaling. Keep the change scoped to the floor so existing assets, hit masks and the pixel-slice experiment retain their draw behavior.
- This plan was written on `master` with the approved backlog split present as an uncommitted change in `TODO.md`. The story specification and source policy are included above so the plan can be read independently.
