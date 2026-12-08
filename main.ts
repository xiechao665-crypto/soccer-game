// Sunfield vs Northmere (Node 22, standard library only): the game is
// this directory's game/ folder, plain static files a desktop browser
// loads offline (game/index.html and its ES modules, no library and no
// network request), and the program hands it in. It copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Sunfield vs Northmere is a complete five-a-side
// match: steer Sunfield's gold shirts with WASD or the arrow keys, pass
// with J, shoot with K, sprint on Shift while the stamina lasts, and
// beat Northmere before the scaled ninety minutes run out. Put your 3
// or 4 PNG or JPEG screenshots in screenshots/ (the first by name is
// the cover) and run it.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The match's own hand-in metadata: the fixture, the format, and how a
// match is won. This object is written into the output game/ tree as
// sunfield.json before the dossier is built, so buildDossier — and the
// judge reading its text — sees it as one of the game's own source
// files. It is not hand-edited into dossier.json afterwards: the gate
// requires dossier.json to be byte for byte what buildDossier writes,
// so the metadata has to reach the dossier through the library, not
// around it.
const SUNFIELD = {
  game: 'Sunfield vs Northmere',
  genre: 'five-a-side top-down football match',
  teams: ['Sunfield (gold, the player)', 'Northmere (sky blue, the computer)'],
  format: '5v5: goalkeeper, two defenders, a midfielder and a forward a side',
  clock: 'a scaled 90 minutes over two real minutes',
  controls: 'WASD or arrow keys move, Shift sprints, J or Space passes, K shoots',
  win: 'Outscore Northmere when the clock reaches 90:00',
};
writeFileSync(join(out, 'game', 'sunfield.json'), `${JSON.stringify(SUNFIELD, null, 2)}\n`);

/** The four screenshots this entry hands in, by name, in cover order. */
const SUNFIELD_SHOTS = ['1-start.jpg', '2-play.jpg', '3-goal.jpg', '4-end.jpg'];

/**
 * Check the screenshots in `out` before the dossier is built: each must
 * exist and be at most 256 KiB. Throws with a plain message naming the
 * bad file; main.ts reports it and exits 1 instead of handing in a
 * broken set.
 */
function checkSunfieldShots(outDir: string): void {
  for (const name of SUNFIELD_SHOTS) {
    const path = join(outDir, 'screenshots', name);
    let bytes: number;
    try {
      bytes = lstatSync(path).size;
    } catch {
      throw new Error(`screenshot ${name} is missing from screenshots/`);
    }
    if (bytes > 262144) throw new Error(`screenshot ${name} is ${bytes} bytes (max 262144)`);
  }
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes
// the bytes; the others refuse an entry the scorer would refuse (more than
// 4 screenshots or one over 256 KiB; more than 993 files in game/ or
// 48 MiB of game files, in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  checkSunfieldShots(out);
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
  } else {
    console.error(err instanceof Error ? err.message : String(err));
  }
  process.exitCode = 1;
}
