// GELANGGANG — a two-player fighting game (Node 22, standard library only).
// Four original fighters (SEKAR, BIMA, LARAS, TARA) duel on a floating sky-temple arena at
// dusk: light/heavy/special moves with full frame data, blocking with chip damage, a SENJA
// meter with SENJA BURST specials, dashing, jumping, projectiles, a command grab with a tech
// window, corner pressure, Sudden Dusk, and a readable 6-state CPU AI whose current state is
// shown on a pill above its head. Best of 3 rounds, 60 seconds each, VS CPU or 2P local.
//
// The game is this directory's game/ folder: plain static files a desktop browser loads
// offline (game/index.html and its ES modules, no library, no network request). This program
// hands it in: it copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps, as in every make.fun game kit: at most 4 screenshots of at most
// 256 KiB, at most 993 files and 48 MiB under game/, no path under game/ over 1000 bytes,
// and the dossier text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier names the first refusal it met; a local run is where you read it before
  // you submit, because the grader keeps a run's output from you.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
