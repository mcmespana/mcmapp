/**
 * Qué canción es, aunque haya cambiado de número o de categoría.
 *
 * El fichero lleva el número delante («07. Alma misionera.cho»), así que
 * reordenar una categoría en el editor cambia el nombre de todas. Una playlist
 * guardada, un apunte o el historial del coro siguen con el de antes: sin esto,
 * esas canciones desaparecían de la lista (medido el 26/12/2026: 17 de las 303
 * canciones de las playlists compartidas, en 12 de 32 listas).
 *
 * Lo que no cambia es el nombre sin el número. Se busca, por orden: el fichero
 * exacto, ese nombre en su categoría y ese nombre en todo el cantoral. Si hay
 * más de una con el mismo («Hallelujah», «Nada te turbe»), no se adivina.
 *
 * Zona espejo: el mismo fichero en MCM App y MCM Cantoral.
 */
import type { SongsData } from '@/utils/filterSongsData';

export interface SongRef {
  filename: string;
  category?: string;
}

/** «07. Alma misionera.cho» → «alma misionera». */
export function songSlug(filename: string): string {
  return filename
    .replace(/^\s*\d+\s*\.\s*/, '')
    .replace(/\.cho$/i, '')
    .trim()
    .toLowerCase();
}

type Place = { filename: string; category: string };
type RefIndex = { byFile: Map<string, Place[]>; bySlug: Map<string, Place[]> };

const indexes = new WeakMap<object, RefIndex>();

function indexOf(data: SongsData): RefIndex {
  const known = indexes.get(data);
  if (known) return known;
  const index: RefIndex = { byFile: new Map(), bySlug: new Map() };
  const add = (map: Map<string, Place[]>, key: string, place: Place) => {
    const list = map.get(key);
    if (list) list.push(place);
    else map.set(key, [place]);
  };
  for (const category of Object.keys(data).sort()) {
    const songs = data[category]?.songs;
    if (!Array.isArray(songs)) continue;
    for (const s of songs) {
      if (!s?.filename) continue;
      const place = { filename: s.filename, category };
      add(index.byFile, s.filename, place);
      add(index.bySlug, songSlug(s.filename), place);
    }
  }
  indexes.set(data, index);
  return index;
}

/** Dónde está hoy esa canción, o `null` si no está (o no se sabe cuál es). */
export function resolveSong(
  data: SongsData | null | undefined,
  filename: string,
  category?: string | null,
): { filename: string; category: string } | null {
  if (!data || !filename) return null;
  const { byFile, bySlug } = indexOf(data);
  const exact = byFile.get(filename);
  if (exact) return exact.find((p) => p.category === category) ?? exact[0];
  const same = bySlug.get(songSlug(filename));
  if (!same) return null;
  const here = same.filter((p) => p.category === category);
  if (here.length === 1) return here[0];
  return same.length === 1 ? same[0] : null;
}

/**
 * La misma referencia, puesta al día. Devuelve **el mismo objeto** si no hay
 * nada que cambiar o no se encuentra: nunca se pierde lo que había.
 */
export function currentRef<T extends SongRef>(
  data: SongsData | null | undefined,
  ref: T,
): T {
  const found = resolveSong(data, ref.filename, ref.category);
  if (!found) return ref;
  // Sin categoría apuntada, no se le inventa una.
  const category = ref.category ? found.category : ref.category;
  return found.filename === ref.filename && category === ref.category
    ? ref
    : { ...ref, filename: found.filename, category };
}
