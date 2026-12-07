// The file system the art check reads, for Node (tests, tools). Kept apart from campaign-checks.js so that code stays
// free of Node modules. Loaded by `campaignChecks()` in engine/index.js, and only in Node.
import fs from 'node:fs';
import nodePath from 'node:path';
import { fileURLToPath } from 'node:url';

export const nodeFiles = {
  exists: url => fs.existsSync(fileURLToPath(url)),
  pngs: url => fs.existsSync(fileURLToPath(url)) ? fs.readdirSync(fileURLToPath(url)).filter(file => file.endsWith('.png')) : [],
  show: url => nodePath.relative('.', fileURLToPath(url)),
};
