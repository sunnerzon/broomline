// BROOMLINE hand-in: copies the playable game and its screenshots to the output directory and
// writes the dossier. Local run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const LIMITS = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function handIn(outputDirectory: string): void {
  for (const folder of ['game', 'screenshots']) {
    const target = resolve(outputDirectory, folder);
    rmSync(target, { recursive: true, force: true }); // a file removed since the last run must not linger
    cpSync(resolve(import.meta.dirname, folder), target, { recursive: true });
  }
  writeFileSync(resolve(outputDirectory, 'dossier.json'), buildDossier(outputDirectory, LIMITS));
}

try {
  handIn(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`Hand-in refused: ${error.message}`);
  process.exitCode = 1;
}
