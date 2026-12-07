# TODO-65: Move the campaign validation checks into the engine

## Design

`tests/campaign-checks.mjs` moves to `engine/dev/campaign-checks.js` unchanged except for the art check, which reads the
file system through an injected `files` ({ exists, pngs, show }) so the module imports no Node module.
`engine/dev/node-files.js` is the Node implementation. `engine/index.js` exports `campaignChecks()`, which loads both on
demand (like `mapViewer`; a game page never fetches them) and returns the checks with `files` defaulting to `nodeFiles`
in Node. New: `checkCampaign(campaign, { files })` returns the problems grouped by check. The old file is deleted.

## Files

- `engine/dev/campaign-checks.js`, `engine/dev/node-files.js`, `engine/index.js`
- `tests/ravensmoor/validation.test.mjs` (new import, one test for `checkCampaign`)
- `docs/campaign-guide.md`, `docs/engine/campaign-checks.md`, `docs/engine/map-viewer.md`
