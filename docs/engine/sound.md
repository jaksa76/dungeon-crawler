# Sound

`engine/ui/sound.js`, on Web Audio. Nothing plays until the player presses a key or touches the screen, and nothing plays
in the headless session (bots and tests). Settings → Sound turns it all off; the choice is saved in the browser.

## Volume

Settings has **Music** and **Effects**, each 0 to 100% in steps of 10, with a button either side. Each is a bus under the
master gain in `sound.js`, whose gain is the square of the level (so the steps sound even; 100% is the full, mixed volume):

| Bus | What goes through it |
|---|---|
| music | the level's `track`, or its synthesised `music` notes |
| effects | everything else: recorded and synthesised effects, the jingles (also a campaign's recordings of them), the wind, creatures |

A new sound has to be connected to one of the two, not to the master gain. A press on an Effects button plays `pickup` at
the new level, on any level. The levels are saved in the browser per game, next to the mute (`<saveKey>.volume.music`,
`<saveKey>.volume.effects`, `<saveKey>.muted`), not in a save slot; nothing stored means 100%. Muting does not change them.

## Effects

Recorded samples (mp3), one event each:

| Event | When | Engine's samples |
|---|---|---|
| `step` | the hero steps (not turns) | 5 footsteps |
| `door` | a door opens or closes | 2 |
| `hit` | the hero's blow lands (not a spell or a burn) | 3 |
| `hurt` | a creature's blow or a trap hurts the hero (not poison) | 2 |
| `ache` | damage over time (poison, a burn) hurts the hero | synthesised |
| `pickup` | something goes into the pack | 2 |
| `gold` | gold goes into the purse (taken, a reward, a sale) | 2 |
| `levelUp` | the banner for a new level appears | synthesised |
| `questStart`, `questAdvance`, `questComplete` | the banner for a quest appears | synthesised |

The synthesised events are short tunes (`JINGLES` in `sound.js`) with no recordings; a campaign's `sounds` replaces them
like any other, though a recording of these keeps its pitch. The jingles play when their banner can be seen ([ui.md](ui.md#feedback)), so they follow one another.

One of an event's samples plays at random, at a slightly varied pitch, so repeats do not sound mechanical; the same event
within 60 ms plays once (taking everything from a chest is one sound). The engine's own
are in `engine/assets/sound/` (all CC0; sources in `CREDITS.md` there). A campaign replaces them per event:

```js
sounds: { step: [new URL('./assets/sound/boot-1.mp3', import.meta.url).href, ...], door: [] }, // [] keeps the synthesised door
```

The game uses a successful `attack` for `hit`, a `damage-taken` event without an `effect` for `hurt` and one with an `effect` for `ache`. Keep that distinction when adding feedback for spell hits or damage over time. Until the samples have loaded, or for an event without any, a synthesised sound plays instead.

## Music and wind

Effects play on every level; a level's `sound` only sets its atmosphere (music and wind), so a level without one has none and the effects still play, with the engine's footsteps. The sound system and Settings → Sound exist in every game on a browser with Web Audio, whether or not a level has `sound`; the player's mute is the only off switch. A level's `sound`:

```js
sound: { track: new URL('../assets/music/undercrypt.mp3', import.meta.url).href, windTone: 145, windVolume: .15,
         music: [38, null, 45], interval: 2.7 }   // music and interval: synthesised notes, used only without a track
```

`track` is an mp3 that loops while the hero is on the level; moving to a level with another track fades one out and the
other in, and the same track carries on across levels that share it. It fades out and pauses (after 1.5 s) while the sound
is off or the tab is hidden. If the file cannot be played, the level's `music` plays instead. Without a track, `music` plays one synthesised note (MIDI number, `null` for a rest) every `interval` seconds. The wind
(filtered noise, `windTone` Hz at `windVolume`) plays under either. Nearby creatures make a low sound from their side.

Ravensmoor's tracks are in `games/ravensmoor/assets/music/` (all CC0; sources in `CREDITS.md` there). Keep files small:
96 kbit/s, loudness-matched (`ffmpeg -af loudnorm=I=-22`). An mp3 loop has a short gap at the loop point (encoder padding),
so a piece that ends in silence or a fade loops best. A track on another origin plays silent unless its server sends CORS
headers: keep tracks with the game.

## Tests

`tests/browser/sound.browser.mjs` checks that the samples load after the first key press, that each level's track plays,
and that muting pauses it; `tests/browser/volume.browser.mjs` the volume settings and that they survive a reload, and
`tests/engine/sound.test.mjs` which bus each sound goes through. `__game2d.sound.status()` says what loaded, what is playing and which effects were last played
(`played`), and the buses' gains (`gains`). `tests/browser/feedback.browser.mjs` checks the sounds and cues for levels, quests, gold and damage.
