/**
 * Una canción sigue siendo la misma aunque cambie de número o de categoría
 * (`utils/songRef.ts`): las playlists, los apuntes y los enlaces de antes la
 * encuentran. Si hay dos con el mismo nombre, no se adivina.
 */
import type { SongsData } from '@/utils/filterSongsData';
import { currentRef, resolveSong, songSlug } from '@/utils/songRef';
import { findCatalogSong } from '@/utils/songNavList';
import { buildSongIndex, findSongByFilename } from '@/utils/songIndex';

const cat = (...files: string[]) => ({
  categoryTitle: 'X',
  songs: files.map((filename) => ({ title: filename, filename })),
});
const data = {
  comunion: cat('01. Hallelujah.cho', '02. Pan de vida.cho'),
  entrada: cat('05. Alegre la mañana.cho', '06. Hallelujah.cho'),
} as unknown as SongsData;

it('el nombre sin el número', () => {
  expect(songSlug('07. Alma misionera.cho')).toBe('alma misionera');
  expect(songSlug('12.Alma Misionera.cho')).toBe('alma misionera');
  expect(songSlug('alma.cho')).toBe('alma');
  // Un número que es del título no se quita.
  expect(songSlug('40 días.cho')).toBe('40 días');
});

it('el fichero exacto manda, y mejor el de su categoría', () => {
  expect(resolveSong(data, '06. Hallelujah.cho', 'comunion')).toEqual({
    filename: '06. Hallelujah.cho',
    category: 'entrada',
  });
});

it('cambió de número: está en su categoría con otro', () => {
  expect(resolveSong(data, '09. Hallelujah.cho', 'comunion')).toEqual({
    filename: '01. Hallelujah.cho',
    category: 'comunion',
  });
});

it('cambió de categoría: solo hay una con ese nombre', () => {
  expect(resolveSong(data, '03. Pan de vida.cho', 'entrada')).toEqual({
    filename: '02. Pan de vida.cho',
    category: 'comunion',
  });
});

it('con dos del mismo nombre y sin saber cuál, ninguna', () => {
  expect(resolveSong(data, '09. Hallelujah.cho', 'salida')).toBeNull();
  expect(resolveSong(data, 'otra.cho')).toBeNull();
  expect(resolveSong(null, '02. Pan de vida.cho')).toBeNull();
});

it('poner al día conserva lo demás, y no toca lo que ya está bien', () => {
  const old = { filename: '01. Pan de vida.cho', category: 'salida', key: 'G' };
  expect(currentRef(data, old)).toEqual({
    filename: '02. Pan de vida.cho',
    category: 'comunion',
    key: 'G',
  });
  const good = { filename: '02. Pan de vida.cho', category: 'comunion' };
  expect(currentRef(data, good)).toBe(good);
  const lost = { filename: 'borrada.cho', category: 'comunion' };
  expect(currentRef(data, lost)).toBe(lost);
});

it('abrir la canción desde una lista o un enlace de antes', () => {
  expect(findCatalogSong(data, '01. Alegre la mañana.cho', 'entrada')).toEqual(
    expect.objectContaining({ category: 'entrada' }),
  );
  const index = buildSongIndex(data);
  expect(findSongByFilename(index, '01. Pan de vida.cho')?.filename).toBe(
    '02. Pan de vida.cho',
  );
  expect(findSongByFilename(index, '09. Hallelujah.cho')).toBeNull();
});
