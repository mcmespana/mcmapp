#!/usr/bin/env node
/**
 * Semilla del cantoral: baja `songs/{updatedAt,data}` y `songs/tags` por REST
 * (lectura pública) y los deja en `assets/cantoral/semilla.json`, para que la
 * primera vez sin internet el cantoral no salga vacío (`utils/catalogSeed.ts`).
 *
 * La lanzan los workflows de OTA y de build; a mano, `node
 * scripts/snapshot-cantoral.mjs`. No es un script de `package.json` a
 * propósito: tocar ese fichero marca la OTA como cambio nativo.
 *
 * Necesita `EXPO_PUBLIC_FIREBASE_DATABASE_URL` en el entorno. Si el cantoral
 * llega vacío falla y deja la semilla que hubiera.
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

async function main() {
  if (!base) throw new Error('falta EXPO_PUBLIC_FIREBASE_DATABASE_URL');
  const [songs, songTags] = await Promise.all([
    node('songs'),
    node('songs/tags').catch(() => undefined),
  ]);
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
  process.exit(1);
});
