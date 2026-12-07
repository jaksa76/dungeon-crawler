# Dungeon Crawler

A first-person, grid-based fantasy RPG engine and its first campaign. See [docs/concept.md](docs/concept.md) for the
idea and [docs/engine/content.md](docs/engine/content.md) for how the engine and a campaign divide the work.
To make a campaign of your own, follow [docs/campaign-guide.md](docs/campaign-guide.md): from an empty folder to a playable, validated
campaign.

```
engine/         the rule books: mechanics, UI, rendering, and the content books (items, bestiary, NPCs, props,
                buildings, environments) with their art. Public API: engine/index.js
games/          campaigns: maps, levels, story and their own content
  ravensmoor/   the first one (open games/ravensmoor/)
art/            source art, not loaded by the game: art/engine/ for the engine's content, art/ravensmoor/ for the campaign's
tools/          art pipeline and checks (cd tools && npm install); play.mjs and bots/ for headless runs
tests/          tests/engine/ (rules, engine content, boundaries), tests/ravensmoor/ (the campaign is valid),
                tests/browser/ (Playwright)
experiments/    concepts that are not the engine: game-1 (3D renderer), game-3 (painted views), the pixel slice
docs/           engine/, ravensmoor/, art/, experiments/
```

Serve the repository root with any static server (`python3 -m http.server 8000`) and open `/`, or
`/games/ravensmoor/`. `?level=dungeon` jumps to a level without saving; `?new` starts over; `?seed=7` makes chance
repeatable; `?scenario=undercrypt-geared` (a campaign opts in with `devTools`) starts from a scenario built from a checkpoint with a few changes, without saving (see [docs/engine/bots.md](docs/engine/bots.md#scenarios-from-checkpoints)).

`/games/ravensmoor/map.html` is the map viewer, a dev page: every level (`?level=dungeon` picks one) as a top-down map with the ids
of props, doors, monsters, traps, triggers and exits on hover; a click on a floor tile starts the game there, from a new game or a
checkpoint, without saving (see [docs/engine/map-viewer.md](docs/engine/map-viewer.md)).

Bots play the game without a screen, for balancing: `node tools/play.mjs --bot fighter --scenario undercrypt --runs 200`
(see [docs/engine/bots.md](docs/engine/bots.md)).

Everything on screen is drawn on one canvas on one pixel grid: 320×240 on a desktop, 400×180 on a phone held sideways (see [docs/engine/ui.md](docs/engine/ui.md); the art still to be rebaked for it is in [docs/art/rebake.md](docs/art/rebake.md)). New art is painted with Codex following the project skill [.claude/skills/pixel-art](.claude/skills/pixel-art/SKILL.md), which records what each art session learns.

Tests: `node --test tests/engine/*.test.mjs tests/ravensmoor/*.test.mjs`. The browser tests in `tests/browser/`
(`*.browser.mjs`, one per screen or feature) drive the game in Chromium through Playwright, which is not a repository
dependency: install it, and serve the repository root with any static server (for example `python3 -m http.server 8000`).
Run one with `node tests/browser/<name>.browser.mjs`; `TEST_URL` sets the server address (default
`http://127.0.0.1:8000`) and `CHROMIUM_PATH` the browser binary. `monster-art.browser.mjs` needs no server.
