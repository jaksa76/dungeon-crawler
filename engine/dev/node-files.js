// The file system the art check reads, for Node (tests, tools). Kept apart from campaign-checks.js so that code stays
// free of Node modules. Loaded by `campaignChecks()` in engine/index.js, and only in Node.
import fs from 'node:fs';
import nodePath from 'node:path';
import { fileURLToPath } from 'node:url';

export const nodeFiles = {
  exists: url => fs.existsSync(fileURLToPath(url)),
  // The width and height in the PNG header (the first 24 bytes), or null when the file is missing or not a PNG.
  size: url => {
    if (!fs.existsSync(fileURLToPath(url))) return null;
    const head = Buffer.alloc(24), fd = fs.openSync(fileURLToPath(url), 'r');
    try { fs.readSync(fd, head, 0, 24, 0); } finally { fs.closeSync(fd); }
    return head.toString('ascii', 1, 4) === 'PNG' && head.toString('ascii', 12, 16) === 'IHDR' ? { width: head.readUInt32BE(16), height: head.readUInt32BE(20) } : null;
  },
  show: url => nodePath.relative('.', fileURLToPath(url)),
};
