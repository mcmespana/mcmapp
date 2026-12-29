/**
 * El cantoral que viaja dentro de la app (`assets/cantoral/semilla.json`, lo
 * baja `scripts/snapshot-cantoral.mjs` antes de cada OTA y build): la primera
 * vez sin internet se ve el cantoral en vez de una lista vacía. Pesa medio
 * mega, unos 140 KB comprimido.
 *
 * Solo vale mientras no haya nada mejor: gana la copia guardada en el móvil si
 * es igual o más nueva, y la web del editor en cuanto haya red. En web no va
 * (`catalogSeed.web.ts`).
 */
import meta from '@/assets/cantoral/semilla.meta.json';
import { isRemoteUpdatedAtNewer } from '@/utils/updatedAt';

export type CatalogSeedNode = {
  updatedAt: string;
  data: unknown;
  /** De qué trozos de la web salió (`utils/webCatalog.ts`). */
  huella?: string;
  partes?: Record<string, string>;
};

/**
 * La semilla de un nodo (por su `storageKey` de `useFirebaseData`), o `null`
 * si no lleva o si lo guardado (`localUpdatedAt`) no es más viejo.
 */
export function catalogSeedFor(
  storageKey: string,
  localUpdatedAt: string | null,
): CatalogSeedNode | null {
  if (storageKey !== 'songs' && storageKey !== 'songTags') return null;
  const seedUpdatedAt = meta[storageKey];
  if (!seedUpdatedAt) return null;
  if (
    localUpdatedAt !== null &&
    !isRemoteUpdatedAtNewer(localUpdatedAt, seedUpdatedAt)
  ) {
    return null;
  }
  // `require` y no `import`: el medio mega solo se lee si hace falta.
  const seed = require('@/assets/cantoral/semilla.json');
  return seed[storageKey] ?? null;
}
