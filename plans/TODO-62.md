# TODO-62 — Make the defeat screen fit what killed the hero

The defeat screen always said "The creature overcame you in the dark." (`ui/menus.js`), also after poison or a trap.

## Design

- Every death goes through `hurtHero` (session.js): creature blows, effect ticks (poison, burn), traps. Content has no other way to damage the hero. Each source now carries a `type` (`creature`, `effect`, `trap`) next to `{ id, kind, name }`; the `death` event passes it on.
- `ui/defeat-text.js` picks the words: creature "The goblin overcame you in the dark." (the old text, with the name); effect "The poison overcame you." (the effect's `noun`, TODO-59); trap "A dart trap struck you down."; no known source "You fell in the dark.".
- A campaign words it itself with `respawn.defeat` (string or `source => string`); the screen still adds "You will awaken in <place>.". `respawn.message` stays the line said on waking.
- `game.js` `die(source)` builds the text and gives it to `gameOver.wait(retry, place, cause)`.
- Fit: the screen's paragraph wraps at 216 px, up to 4 lines, on both layouts (same 320x180 panel); checked with screenshots, including a long name.
- Tests: tests/engine/defeat-text.test.mjs, the death source type in magic.test.mjs. Docs: docs/campaign-guide.md, docs/engine/ui.md, docs/engine/content.md.
- Review changes: when the cause would push the text past the panel's four lines it is replaced by "You fell in the dark." (the waking line is never cut); `respawn.defeat` is guarded by try/catch; names are trimmed, lose trailing punctuation and a leading "The", and keep case; `gameOver.text` exposes the text for the browser test.
