// Aurora Post — hand-in builder for the make.fun bounty entry.
//
// Running `node main.ts` packages this project exactly the way the bounty expects:
//   1. Pick the destination folder: $MAKEFUN_OUTPUT_DIR when present, otherwise /output.
//   2. Copy the offline browser game from ./game and the four staged captures from ./screenshots
//      beside this file into that destination (so the entry has game/index.html at game/'s root).
//   3. Hand the copied entry to the vendored make.fun dossier builder, which reads every source
//      file under game/ and the screenshots and returns the canonical dossier JSON; write that to
//      dossier.json in the destination, using the bounty's text, screenshot and game-tree caps.
//   4. Log a short completion summary naming Aurora Post.
//
// Only Node built-ins are used — nothing to install and nothing fetched from the network.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const ENTRY_DIR = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Bounty ceilings: dossier text budget, at most four screenshots of 256 KiB each, and the
// file-count / total-bytes / path-length limits for everything shipped under game/.
const LIMITS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy one entry folder (game or screenshots) from beside main.ts into the output directory. */
function copyEntryFolder(folderName: string): void {
  const source = join(ENTRY_DIR, folderName);
  if (!existsSync(source)) return;
  cpSync(source, join(OUTPUT_DIR, folderName), { recursive: true });
  console.log(`copied ${folderName}/ -> ${join(OUTPUT_DIR, folderName)}`);
}

/** Assemble the complete hand-in: entry folders plus the dossier that describes them. */
function buildHandIn(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyEntryFolder('game');
  copyEntryFolder('screenshots');

  const dossierBytes = buildDossier(OUTPUT_DIR, LIMITS);
  const dossierPath = join(OUTPUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossierBytes);

  console.log(`Aurora Post hand-in complete: ${dossierBytes.byteLength} byte dossier at ${dossierPath}`);
}

try {
  buildHandIn();
} catch (error) {
  if (error instanceof DossierError) {
    // One of the bounty caps was exceeded or a required entry file is missing: explain and exit non-zero.
    console.error(`Aurora Post hand-in refused by the dossier builder: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
