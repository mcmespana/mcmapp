#!/usr/bin/env node
/**
 * Semilla del cantoral: baja las canciones y las etiquetas de la web del editor
 * (de Firebase si no contesta; las dos son de lectura pública) y las deja en `assets/cantoral/semilla.json`, para que la
 * primera vez sin internet el cantoral no salga vacío (`utils/catalogSeed.ts`).
 *
 * La lanzan los workflows de OTA y de build y `npm run eas:build*`. Si el
 * cantoral llega vacío falla y deja la semilla que hubiera; con `--si-se-puede`
 * (la build a mano) lo avisa y sigue con esa.
 *
 * `EXPO_PUBLIC_FIREBASE_DATABASE_URL` solo hace falta si la web no contesta.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'assets',
  'cantoral',
);
const base = (process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL ?? '').replace(
  /\/+$/,
  '',
);

async function read(path) {
  if (!base) throw new Error('falta EXPO_PUBLIC_FIREBASE_DATABASE_URL');
  const res = await fetch(`${base}/${path}.json`, {
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

async function node(path) {
  const [updatedAt, data] = await Promise.all([
    read(`${path}/updatedAt`),
    read(`${path}/data`),
  ]);
  return data === null ? undefined : { updatedAt: String(updatedAt), data };
}

function countSongs(data) {
  return Object.values(data ?? {}).reduce(
    (n, c) =>
      n + (Array.isArray(c?.songs) ? c.songs.filter(Boolean).length : 0),
    0,
  );
}

const WEB = 'https://cantoraladmin.movimientoconsolacion.com/api/catalogo';

async function web(path) {
  const res = await fetch(`${WEB}${path}`, {
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`catálogo web: HTTP ${res.status}`);
  return res.json();
}

/** Como `utils/webCatalog.ts`: con las huellas, la app solo baja lo que cambie. */
async function fromWeb() {
  const { songs, tags } = await web('');
  const keys = Object.keys(songs.partes).sort();
  const [tagsData, ...parts] = await Promise.all([
    web(`/${tags.huella}.json`),
    ...keys.map((k) => web(`/${songs.partes[k]}.json`)),
  ]);
  const data = Object.fromEntries(keys.map((k, i) => [k, parts[i]]));
  if (countSongs(data) !== songs.count) {
    throw new Error('catálogo web incompleto');
  }
  return [
    {
      updatedAt: String(songs.updatedAt),
      huella: songs.huella,
      partes: songs.partes,
      data,
    },
    {
      updatedAt: String(tags.updatedAt),
      huella: tags.huella,
      data: tagsData,
    },
  ];
}

const fromFirebase = () =>
  Promise.all([node('songs'), node('songs/tags').catch(() => undefined)]);

async function main() {
  const [songs, songTags] = await fromWeb().catch((e) => {
    process.stderr.write(`${e.message}: la semilla sale de Firebase.
`);
    return fromFirebase();
  });
  const count = countSongs(songs?.data);
  if (count === 0) throw new Error('el cantoral ha llegado vacío');
  const text = JSON.stringify({ songs, songTags });
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, 'semilla.json'), `${text}\n`);
  // Aparte y diminuto: para comparar fechas sin leer la semilla entera.
  writeFileSync(
    join(OUT_DIR, 'semilla.meta.json'),
    `${JSON.stringify(
      { songs: songs.updatedAt, songTags: songTags?.updatedAt ?? null },
      null,
      2,
    )}\n`,
  );
  process.stdout.write(
    `Semilla: ${count} canciones, ${(Buffer.byteLength(text) / 1024).toFixed(0)} KB.\n`,
  );
}

main().catch((e) => {
  process.stderr.write(`snapshot-cantoral: ${e.message}\n`);
  if (!process.argv.includes('--si-se-puede')) process.exit(1);
  process.stderr.write('Se sigue con la semilla que ya había.\n');
});
