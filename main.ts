// EMBERFIST — entrypoint: hand the game in.
// Copies game/ and the screenshot images into the output directory,
// then writes the dossier the judge reads, with the kit library.
import { copyFileSync, cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
for (const name of readdirSync(join(here, 'screenshots'))) {
  if (/\.(png|jpe?g)$/i.test(name)) {
    copyFileSync(join(here, 'screenshots', name), join(out, 'screenshots', name));
  }
}
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
