/**
 * El cantoral, al día sin hacer nada: con la app delante escucha en Firebase
 * cuál es la última versión publicada (unos bytes) y, si no es la que hay, baja
 * lo que cambie y lo repintan las pantallas abiertas. Sin publicaciones no se
 * pide nada. Y, en cuanto hay conexión, salen los cambios de canciones que se
 * quedaron en este móvil. No pinta nada.
 */
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { getDatabase, onValue, ref } from 'firebase/database';
import { peekNode, revalidateNode } from '@/hooks/useFirebaseData';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { flushOutboxWhenOnline } from '@/services/songEditorService';
import { logger } from '@/utils/logger';
import { publishedVersion, VERSION_PATH } from '@/utils/webCatalog';

function onVersion(value: unknown) {
  const version = publishedVersion(value);
  if (!version) return;
  // Lo que aún no se ha abierto se mira al abrirlo.
  if (peekNode('songs')) void revalidateNode('songs', 'songs', version);
  if (peekNode('songTags'))
    void revalidateNode('songs/tags', 'songTags', version);
}

function watch(): () => void {
  const failed = (e: unknown) =>
    logger.warn('[cantoral] sin aviso de versiones nuevas', e);
  try {
    return onValue(
      ref(getDatabase(getFirebaseApp()), VERSION_PATH),
      (snap) => onVersion(snap.val()),
      failed,
    );
  } catch (e) {
    failed(e);
    return () => {};
  }
}

export default function CatalogBackground() {
  useEffect(() => {
    if (process.env.EXPO_PUBLIC_FIREBASE_FIXTURES) return;
    const start = () => {
      const stops = [watch(), flushOutboxWhenOnline()];
      return () => stops.forEach((stop) => stop());
    };
    let unwatch = AppState.currentState === 'background' ? null : start();
    // Al volver se escucha de nuevo, y Firebase dice al momento cuál es.
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') unwatch ??= start();
      else if (next === 'background') {
        unwatch?.();
        unwatch = null;
      }
    });
    return () => {
      sub.remove();
      unwatch?.();
    };
  }, []);
  return null;
}
