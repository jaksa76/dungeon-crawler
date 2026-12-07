# Campaign checks

Checks a campaign runs on itself: unreachable dialogue lines, flags set but never read, unknown item, level and quest ids,
unreachable floor, missing art. What they cover and how they guess is in
[the campaign guide](../campaign-guide.md#validating-a-campaign). This page is the API.

```js
import { campaignChecks } from '../../engine/index.js';
const { loadCampaign, checkCampaign, dialogueProblems } = await campaignChecks();
```

`campaignChecks()` loads `engine/dev/campaign-checks.js` on demand (a game page never fetches it) and returns:

| Function | Returns |
| --- | --- |
| `loadCampaign(campaign)` | `{ campaign, books, levels }`: the merged books and every level through `resolveLevel` |
| `dialoguesOf(loaded)` | `[{ where, dialogue }]`: every dialogue the campaign can start |
| `dialogueProblems`, `flagProblems`, `idProblems`, `mapProblems` `(loaded)` | a list of problem strings |
| `artProblems(loaded, { files }?)` | a list of problem strings; needs a file system (below) |
| `checkCampaign(campaign, { files }?)` | `{ dialogue, flags, ids, map, art }`, one list each; **`art` is missing (not empty) when there is no file system**, so check `'art' in result` outside Node |
| `nodeFiles` | the Node file system below; `undefined` outside Node |

Nothing in `campaign-checks.js` imports a Node module. The art check reads files through `files`, an object
`{ exists(url), pngs(url), show(url) }` (whether a `file:` URL exists, the `.png` names in a folder, the name to print).
In Node `campaignChecks()` supplies `nodeFiles` (`engine/dev/node-files.js`) by default; elsewhere pass your own `files`, or
call `checkCampaign` without them to skip the art check (outside Node).

Tests: `tests/ravensmoor/validation.test.mjs`.
