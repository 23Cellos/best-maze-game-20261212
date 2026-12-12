// Hand-in program for Lantern Labyrinth (Node 22, standard library only).
//
// The game is the static site in game/: index.html plus its ES modules and stylesheet, no build
// step, no network requests, everything it loads is a file beside it. This program copies game/
// and screenshots/ into the output directory (/output in the grader, MAKEFUN_OUTPUT_DIR outside
// it) and writes dossier.json there with the vendored make.fun library, which is the summary the
// judge reads. Run it twice and both runs write the same bytes: the output folders are cleared
// first and everything copied is plain repository content.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// To play locally instead: node serve.ts, then open http://localhost:8080.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps for this competition: the dossier text budget, at most four screenshots of
// 256 KiB, and game/ within 993 entries and 48 MiB with no path over 1,000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
for (const stale of ['game', 'screenshots', 'dossier.json']) {
  rmSync(join(out, stale), { recursive: true, force: true });
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

// ---- refusal reporting ---------------------------------------------------------------

/** Every reason buildDossier could refuse this output, as one line each, for local runs. */
function refusalReport(dir: string, err: Error): string {
  const lines: string[] = [];
  const readNames = (path: string): string[] => {
    try {
      return readdirSync(path).sort();
    } catch {
      return [];
    }
  };

  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  let indexBytes = -1;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop() as string;
    for (const name of readNames(rel === '' ? gameDir : join(gameDir, rel))) {
      const path = rel === '' ? name : `${rel}/${name}`;
      entries += 1;
      if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
        lines.push(`game/${path}: path over ${GAME_PATH_MAX_BYTES} bytes`);
      }
      const info = lstatSync(join(gameDir, path));
      if (info.isDirectory()) stack.push(path);
      else if (info.isFile()) {
        bytes += info.size;
        if (path === 'index.html') indexBytes = info.size;
      } else {
        lines.push(`game/${path}: not a plain file or directory`);
      }
    }
  }
  if (indexBytes === -1) lines.push('game/index.html: missing');
  else if (indexBytes > INDEX_HTML_MAX_BYTES) lines.push(`game/index.html: ${indexBytes} bytes (max ${INDEX_HTML_MAX_BYTES})`);
  if (entries > 993) lines.push(`game/: ${entries} files and directories (max 993)`);
  if (bytes > 50331648) lines.push(`game/: ${bytes} bytes (max 50331648)`);

  const shotsDir = join(dir, 'screenshots');
  const shotNames = readNames(shotsDir).filter((name) => !name.startsWith('.'));
  if (shotNames.length === 0) lines.push('screenshots/: holds no image');
  if (shotNames.length > Math.min(4, DOSSIER_MAX_IMAGES)) {
    lines.push(`screenshots/: ${shotNames.length} files (max 4): ${shotNames.join(', ')}`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shotNames) {
    const path = join(shotsDir, name);
    const info = lstatSync(path);
    if (!info.isFile()) continue;
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) lines.push(`screenshots/${name}: bad screenshot name`);
    if (info.size > Math.min(262144, DOSSIER_MAX_BYTES)) lines.push(`screenshots/${name}: ${info.size} bytes (max 262144)`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      lines.push(`screenshots/${name}: neither PNG nor JPEG`);
    }
  }

  if (lines.length === 0) return `main.ts: dossier.json not written: ${err.message}`;
  return [
    `main.ts: dossier.json not written: buildDossier refuses this entry (${lines.length} ${lines.length === 1 ? 'reason' : 'reasons'}):`,
    ...lines.map((line) => `  ${line}`),
    `(buildDossier stopped at the first: ${err.message})`,
  ].join('\n');
}
