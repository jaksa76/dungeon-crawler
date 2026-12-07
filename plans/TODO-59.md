# TODO-59 — Fix the poison damage message

`tickEffects` and `applyEffect` (engine/core/session.js) put an effect's `name`, an adjective such as "Poisoned", where a noun belongs: "The poisoned hurts you for 1.", "The poisoned fades.", "You shrug off the poisoned.", "The goblin is immune to poisoned."

## Design

- An effect definition gets an optional `noun` (the poison, the burning, the chill). It defaults to the lowercase `name`, so campaign effects keep working.
- The six engine effects in engine/content/magic.js set a noun. The adjective (`name`) stays for "You are poisoned." and the on-screen labels.
- Messages (`state` for "You are regenerating.", default the lowercase name): "The poison hurts you for 1.", "The poison wears off.", "You shrug off the poison.", "The goblin is immune to poison."
- Tests in tests/engine/magic.test.mjs; docs/engine/magic.md describes `noun`.
