# TODO-36: Audio-visual feedback for game events

## Summary

A sound and a visible cue for: levelling up, a quest starting, advancing and completing, gaining gold, and taking damage.

What exists: a recorded `hurt` sound for creature blows and traps (not damage over time); a `gold` sound for gold taken
from a container or pile (not for quest rewards or sales); a red flash and a floating number for creature blows (not traps or
damage over time). Nothing for levels or quests.

Chosen approach:

- **Rules** (headless): two new session events, `quest` and `gold`. `level-up` and `damage-taken` already exist.
- **Level and quests**: a banner over the top of the scene (over a menu: two lines in the title's place, leaving the news line and Close free), each with
  its own jingle. Banners queue, so events that happen together are shown and heard one after another. A banner's time only
  runs while it can be seen: it waits through story moments, the defeat screen, black fades, travel and loading; the jingle
  plays when the banner appears. Loading a save drops what was queued, and nothing the load does on its way is announced.
- **Gold**: in the HUD (visible beside every menu): `+40` after the desktop gold counter, over the hero's head on a phone;
  gains close together add up. The `gold` sound plays at once, for every gain.
- **Damage**: from `damage-taken`, so traps and damage over time too: scene flash, floating number, the health bar rimmed
  red. Damage over time is fainter and has its own quiet sound (`ache`), keeping `hurt` for blows and traps.
- **Audio**: no new files. The jingles and `ache` are synthesised in `engine/ui/sound.js`; a campaign can replace them with
  recordings through the existing `sounds` option.

All of it is engine; the campaign needs no change.

## Files to Change

- `engine/rules/economy.js`: `createWallet(onGain)`.
- `engine/core/quests.js`: `createQuests(definitions, game, changed)`; no call for an unchanged stage or a loaded save.
- `engine/core/session.js`: emit and list `quest` and `gold`.
- `engine/ui/notices.js` (new): the banner queue and the gold and damage timers; banner drawing.
- `engine/ui/hud.js`: the gold and damage cues.
- `engine/ui/sound.js`: `levelUp`, `questStart`, `questAdvance`, `questComplete`, `ache`; `status().played` for tests.
- `engine/core/game.js`: wire events to sounds and cues; draw banners under the fade.
- `docs/engine/sound.md`, `docs/engine/ui.md`, `docs/engine/behaviour.md`.

## Implementation Steps

1. Events in the rules.
2. `notices.js`, then HUD and sound.
3. Wire in `game.js`.
4. Tests and docs.

## Testing

- `tests/engine/notices.test.mjs`: queue order, waiting while held, merged level-ups and gold, clear.
- `tests/engine/feedback.test.mjs`: the session's `quest` and `gold` events; nothing from loading a save.
- `tests/browser/feedback.browser.mjs`: both layouts: banners in order, sounds requested, gold and damage cues, waiting
  behind a story.

## Risks / Edge Cases

- Quest reward, ending story and gold in one tick: the banner waits for the story to close.
- Several level-ups before one is shown: only the latest.
- Damage over time ticks every second or so: its cue must stay quiet.
- Muted or no audio: the visible cues work alone.
