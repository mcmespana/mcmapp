// Las imágenes de un evento en el orden en que se ven en la ficha: cartel, las del cuerpo y la galería. Es lo que se pasa deslizando a pantalla
// completa. La misma imagen repetida (el cartel que también va en el cuerpo) sale una sola vez.

import type { EventDetail, ImageRef } from '@/services/comunica/contract';

export interface EventImage {
  key: string;
  ref: ImageRef;
  label: string;
}

export const imageKey = (r: ImageRef): string =>
  'url' in r ? `url:${r.url}` : `doc:${r.documentId}`;

export function eventImages(
  e: Pick<EventDetail, 'name' | 'cover' | 'body' | 'gallery'>,
): EventImage[] {
  const out = new Map<string, EventImage>();
  const add = (ref: ImageRef, label: string) => {
    const key = imageKey(ref);
    if (!out.has(key)) out.set(key, { key, ref, label });
  };
  if (e.cover) add(e.cover, `Cartel de ${e.name}`);
  for (const b of e.body) {
    if (b.type === 'image')
      add(b.src, b.alt ?? b.caption ?? 'Imagen de la actividad');
    if (b.type === 'gallery')
      b.images.forEach((r) => add(r, 'Foto de la actividad'));
  }
  // La ficha solo enseña la galería si el evento tiene cuerpo.
  if (e.body.length > 0)
    e.gallery.forEach((r) => add(r, 'Foto de la actividad'));
  return [...out.values()];
}
