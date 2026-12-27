/**
 * El cantoral que viaja dentro de la app: que venga entero, que no pise lo que
 * el móvil ya tiene y que no engorde la app sin que nadie se entere.
 */
import fs from 'fs';
import path from 'path';
import { catalogSeedFor } from '@/utils/catalogSeed';
import { catalogSeedFor as webSeedFor } from '@/utils/catalogSeed.web';
import { filterSongsData } from '@/utils/filterSongsData';

const FILE = path.join(__dirname, '..', 'assets', 'cantoral', 'semilla.json');

it('trae canciones de verdad', () => {
  const seed = catalogSeedFor('songs', null) as { data: any } | null;
  const songs = Object.values(filterSongsData(seed?.data) ?? {}).flatMap(
    (c: any) => c.songs,
  );
  expect(songs.length).toBeGreaterThan(200);
});

it('solo gana a lo guardado si es más nueva', () => {
  const { updatedAt } = catalogSeedFor('songs', null)!;
  expect(catalogSeedFor('songs', updatedAt)).toBeNull();
  expect(catalogSeedFor('songs', '9999999999999')).toBeNull();
  expect(catalogSeedFor('songs', '1')).not.toBeNull();
});

it('ningún otro nodo lleva semilla, y la web tampoco', () => {
  expect(catalogSeedFor('albums', null)).toBeNull();
  expect(webSeedFor()).toBeNull();
});

it('no pasa de un mega', () => {
  expect(fs.statSync(FILE).size).toBeLessThan(1024 * 1024);
});
