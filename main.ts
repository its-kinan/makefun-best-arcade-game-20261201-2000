// Starforge Salvage — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into /output and
// writes /output/dossier.json with the vendored make.fun library, the
// summary the judge reads. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const problems = checkTree(out);
  console.error('main.ts: no dossier.json written: buildDossier refuses this entry:');
  for (const p of problems) console.error(`  ${p}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

// Walk /output the way the gate will and list every cap or shape rule
// it breaks, so a local run shows all of them at once instead of one.
function checkTree(dir: string): string[] {
  const problems: string[] = [];
  const fmt = (n: number) => n.toLocaleString('en-US');

  const walk = (root: string, rel: string, acc: { entries: number; bytes: number }) => {
    let items;
    try {
      items = readdirSync(join(root, rel), { withFileTypes: true });
    } catch {
      problems.push(`${rel || root} cannot be read`);
      return;
    }
    for (const item of items) {
      const p = rel === '' ? item.name : `${rel}/${item.name}`;
      acc.entries += 1;
      if (Buffer.byteLength(p) > GAME_PATH_MAX_BYTES) {
        problems.push(`game/${p} is a path of ${fmt(Buffer.byteLength(p))} bytes (max ${fmt(GAME_PATH_MAX_BYTES)})`);
      }
      const full = join(root, p);
      const st = lstatSync(full);
      if (st.isDirectory()) walk(root, p, acc);
      else if (st.isFile()) acc.bytes += st.size;
      else problems.push(`${p} is a symbolic link or special file`);
    }
  };

  const game = { entries: 0, bytes: 0 };
  if (!existsSync(join(dir, 'game'))) problems.push('game/ is missing');
  else walk(join(dir, 'game'), '', game);
  if (game.entries > caps.game_max_files!) {
    problems.push(`game/ has ${fmt(game.entries)} files and directories (max ${fmt(caps.game_max_files!)})`);
  }
  if (game.bytes > caps.game_max_bytes!) {
    problems.push(`game/ files come to ${fmt(game.bytes)} bytes (max ${fmt(caps.game_max_bytes!)})`);
  }
  const index = join(dir, 'game', 'index.html');
  if (!existsSync(index)) problems.push('game/index.html is missing');
  else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) {
    problems.push(`game/index.html is ${fmt(lstatSync(index).size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES)) {
      problems.push(`screenshots/ has ${shots.length} files (max ${caps.screenshots?.max ?? DOSSIER_MAX_IMAGES})`);
    }
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters`);
      }
      const size = lstatSync(path).size;
      if (size > Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES)) {
        problems.push(`screenshots/${name} is ${fmt(size)} bytes (max ${fmt(DOSSIER_MAX_BYTES)})`);
      }
      const head = readFileSync(path).subarray(0, 8);
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return problems;
}
