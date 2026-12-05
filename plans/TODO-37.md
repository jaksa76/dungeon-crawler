# TODO-37: Music and sound effects volume

## Summary

Separate volume settings for music and for sound effects, saved between sessions. All of it is engine; campaigns need no
change.

Every sound today goes through one `master` gain in `engine/ui/sound.js` (0.52; 0 while muted or the tab is hidden). Two
buses are added under it, each with its own level:

| Path | Bus |
|---|---|
| a level's recorded track (`sound.track`) | music |
| a level's synthesised notes (`sound.music`, without a track or when it fails) | music |
| the wind (ambient) | effects |
| nearby creatures' growls | effects |
| recorded effects | effects |
| synthesised effects (fallbacks, `ache`) | effects |
| the jingles (`levelUp`, `quest*`), synthesised or a campaign's recordings | effects |

The ambient sounds are the sound of the place, not music, so turning music off leaves them. Jingles are feedback for
events, so they go with the effects although they are tunes.

**Existing mute setting.** Settings -> Sound: on/off stays as the switch for everything, with its stored key
`<saveKey>.muted` unchanged. The volumes are new keys, `<saveKey>.volume.music` and `<saveKey>.volume.effects`. A browser
with no stored volume (every existing player) gets 100%, which is exactly today's loudness, and a muted player stays
muted. Nothing is migrated. Like the mute, they are per game (`saveKey`) and not part of a save slot.

**Levels.** 0 to 100 in steps of 10. The gain is `(level / 100) ** 2`, so the steps sound even rather than all the change
happening at the quiet end; 100 is gain 1 and 0 is silence.

**Screen.** One new row in Settings under Help and Sound: `[-] Music 100% [+]` and `[-] Effects 100% [+]`, drawn with the
canvas kit in the same two 146x18 cells as the other buttons, on both layouts (the menu panel is 320x180 on both). A
button at its limit is disabled. A press on an effects button plays a sample (`pickup`) at the new level, so the player
can hear it; music is audible already. The row is hidden with the Sound button when the game has no sound.

## Files to Change

- `engine/ui/sound.js`: music and effects buses; `volume(bus)`, `setVolume(bus, level)`; `initialVolumes` and
  `saveVolume(bus, level)` options; `volumeLevel(stored)`; `status().gains` for tests.
- `engine/core/game.js`: read and store the two keys.
- `engine/ui/settings-screen.js`: the two steppers.
- `docs/engine/sound.md`, `docs/engine/ui.md`.

## Implementation Steps

1. Buses and levels in `sound.js`; `tone()` and `envelope()` take the bus.
2. Storage in `game.js`.
3. The steppers in the settings screen.
4. Tests and docs.

## Testing

- `tests/engine/sound.test.mjs` (new), with a stand-in `AudioContext`: every path reaches its bus; stored values are
  parsed (missing or nonsense is 100); a change is clamped, saved and applied; the mute is independent of the levels.
- `tests/browser/volume.browser.mjs` (new), both layouts: the settings buttons change and store each level, the buses
  follow, the levels and a stored mute survive a reload.

## Risks / Edge Cases

- `Number(null)` is 0: a missing key must not silence the game.
- Storage that throws: the setting still applies to this playthrough.
- Changing a level before any sound has started, or while muted: stored, and applied when the context is made.
- The phone has two extra settings buttons: the screen grows to six rows, which must stay inside the panel.
