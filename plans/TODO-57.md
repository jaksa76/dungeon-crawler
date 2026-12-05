# TODO-57 — Regenerate House A art at native resolution

## Summary

Replace the timber-framed House A wall family with crisp art for the 320×180 scene. Generate replacements with OpenAI image generation, using existing House A art and Greybridge screenshots as style references. Review the front and side views individually on desktop and landscape mobile. This story can ship independently of TODO-54 and the other art stories.

## Context

- `engine/assets/walls/house-a/` contains 16 authored slot PNGs. `tools/studio2d` packs their front and side views into the House A guide for the Old Quarter. Both the Old Quarter and Greybridge use the same engine assets.
- Greybridge (`?level=market`) uses depth 6. The existing game loaded 46 House A slots in both desktop and landscape mobile baseline captures. `engine/render/far-slots.js` derives the last 30 from authored slots. Its side reprojection reads image columns using the original slot coordinate system, so swapping in smaller PNGs alone would clip or misalign distant side views.
- The default 640×360 projection already renders directly into a 320×180 scene buffer. The current wall compositor draws and picks wall masks in projection coordinates. House A can use smaller images on that buffer while the remaining wall families continue through their existing paths.

## Design choices

1. **Capture comparable views.** Use Greybridge at a fixed seed and capture the same positions, headings and viewports before and after. Cover a straight-on facade, a close oblique face, both sides of the street, and a House A visible beyond depth 3. Use 1100×800 desktop and 844×390 landscape mobile with touch. The default spawn gives a mixed town view. If it does not isolate a particular slot, temporarily adjust `games/ravensmoor/levels/market.js` or set the player position in the browser. Use the same layout or browser setup for both captures. Keep campaign layout changes used only for comparison out of the shipped change.
2. **Bake the entire family together.** Reuse the existing 16-slot inventory and scene packing to produce a House A guide for the 320×180 output grid. Ask for the same timber pattern, glowing windows, stone base and coherent roof shapes across every panel. Generate one consistent sheet or matched panels if the guide needs more room. Sample the generated pixel blocks and use the projected masks to preserve transparency and the existing footprint. Verify the 16 expected filenames, dimensions, alpha edges and consistency across near and far authored slots before replacing runtime art. Save the selected generated source, guide and prompt so the bake can be repeated.
3. **Keep projection and raster dimensions explicit.** Keep the current projection, draw order and asset IDs. Opt House A into the native wall path using a building art property carried through level resolution. Derive its raster rectangle from the existing slot bounds by flooring the scaled left and top and ceiling the scaled right and bottom on the scene grid. Use the same definition in the bake and runtime, and mirror whole rectangles about the scene width so left and right faces cover symmetric regions. Draw the native raster 1:1 with local smoothing disabled at the standard scene size. Pass the same image placement to the wall occlusion stamp. Keep the legacy draw path for existing art and use the actual destination scale when a custom view requires resampling. Check that campaign art overrides and the pixel-slice experiment keep the raster mode appropriate to their own files.
4. **Account for source raster size in distant rows.** Keep front and side reprojection in projected card coordinates. Carry the native source rectangle and convert its sampled coordinates to texels before reading the PNG. Generate House A's distant faces on the destination raster grid, using crisp sampling and the slot polygon mask. Preserve the current reprojection for legacy art and avoid fetching depth 4–6 PNGs. Review roof and ground joins, depth changes in motion and fog or tint behavior where applicable.
5. **Verify the release path.** Walk and turn past the same facades in Greybridge, then smoke-test the Old Quarter. Review the captures for hard pixels on the standard grid, readable timber at distance, correct mirrored faces and consistent transitions between authored and derived rows. Check for missing slots, unexpected asset requests or browser errors. Check that neighboring walls still occlude targets correctly and their geometry remains aligned during turns.

## Files to Change

- `tools/studio2d.mjs`, `tools/studio2d/studio.js` and the existing plan geometry in `tools/studio2d/plan.js` — add a scoped native guide and slice path for House A. Reuse the authored slots and emit only House A files from its native sheet.
- `engine/content/buildings.js`, `engine/core/levels.js` and `engine/render/compositor.js` — carry the House A raster choice with resolved wall art, share the rectangle rule with the baker, and use the same placement for draw and occlusion. Check content merging when a campaign provides its own House A art directory.
- `engine/render/far-slots.js` — make front and side reprojection use the source and destination raster bounds for opted-in walls. Retain the existing behavior for legacy wall art.
- `engine/assets/walls/house-a/`, `art/engine/guides/`, `art/engine/painted/` and `.claude/skills/pixel-art/facades.md` — replace the 16 runtime files, keep the native guide and generation inputs, and record the bake command and lessons.
- `tests/browser/far-view.browser.mjs` — verify House A authored and derived coverage and raster dimensions alongside an existing legacy wall family. Keep its checks for depth, fetch behavior and page errors. Run the engine and Ravensmoor unit tests and verify the affected browser flow in both layouts.

## Risks / Edge Cases

- A 640×360 projected slot can have odd edges. Scaling its width alone can shift a native face relative to a neighbor. Share edge rounding across slicing, drawing, mirroring and occlusion, and inspect thin side slots.
- Using 640-resolution crop coordinates directly against smaller source images would break Greybridge's far sides. Exercise house sides at multiple depths and lateral offsets. The Old Quarter is insufficient for that check.
- A campaign can supply its own wall PNGs, and the pixel-slice experiment has its own projection and art. Keep their asset ownership and dimensions in mind when choosing the raster path.
- This plan was prepared on `master` alongside local changes in `TODO.md` and `.microfactory/config.yaml`. The story and its art requirements are included here so the plan stands alone.
