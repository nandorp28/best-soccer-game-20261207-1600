// main.ts — hands in Lantern League (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into the output
// directory and writes output/dossier.json with buildDossier from the
// vendored make.fun library, exactly as the gate rebuilds it.
//
// The output directory comes from MAKEFUN_OUTPUT_DIR (default /output) and
// is never deleted or emptied: the program only writes into it. Run it as:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for this bounty: 160 KiB of dossier text, at most 4
// screenshots of 256 KiB each, game/ at most 993 files and 48 MiB, paths
// under 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'));
  const gameFiles = countFiles(join(out, 'game'));
  console.log(`Lantern League handed in: ${out}/dossier.json written (${dossier.length} bytes, ${gameFiles} game files, ${shots.length} screenshots).`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// Count the plain files under a directory, recursively — only used for the
// hand-in summary line, never for what the dossier holds.
function countFiles(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) n += countFiles(path);
    else if (entry.isFile()) n += 1;
  }
  return n;
}
