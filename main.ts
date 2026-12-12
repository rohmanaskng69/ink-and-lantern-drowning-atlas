// Ink & Lantern: The Drowning Atlas — entrypoint (Node 22, stdlib only).
//
// The game itself is the static site under game/ (open game/index.html in
// a desktop browser; it plays offline with keyboard and mouse). This
// program is the hand-in: it copies game/ and screenshots/ from beside
// this file into the output directory and writes dossier.json — the
// summary the judge reads — using the vendored make.fun library.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: the dossier text budget shapes the
// bytes; the rest refuse anything the gate would refuse (more than 4
// screenshots or one over 256 KiB, an oversized game/ tree or path).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryTree(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shotsDir = join(repoRoot, 'screenshots');
  if (existsSync(shotsDir)) {
    cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): void {
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // The grader keeps a run's output from the entrant, so say plainly
    // here, locally, why no dossier was written.
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}

copyEntryTree();
writeDossier();
if (process.exitCode !== 1) {
  // A local run is where the entrant reads the result before submitting,
  // so confirm what was handed in and where.
  console.log(`main.ts: game/, screenshots/ and dossier.json written to ${outputDir}`);
}
