// Hand-in program for When the Mountain Calls (Node 22, standard library
// only). The game is the static site under game/; this program copies it
// and the four screenshots into the output directory and writes the
// dossier the judge reads, using the vendored make.fun game library
// exactly as shipped. Both grader runs write identical bytes: nothing
// here reads the clock, the network, or anything outside this repository.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Local play:   node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirror the gate's: dossier text, at most four screenshots of at
// most 256 KiB each, and the game tree limits the scorer enforces.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
const shotsHere = join(repoRoot, 'screenshots');
if (existsSync(shotsHere)) {
  cpSync(shotsHere, join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('handed in: game/, screenshots/, dossier.json');
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    console.error('check screenshot count/size and game/ tree caps, then run again locally');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
