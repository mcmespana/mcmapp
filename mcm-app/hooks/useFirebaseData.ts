import { logger } from '@/utils/logger';
import { catalogSeedFor } from '@/utils/catalogSeed';
import { isRemoteUpdatedAtNewer, updatedAtToMs } from '@/utils/updatedAt';
import {
  fetchWebIndex,
  fetchWebNode,
  isNewerNode,
  type WebNodeName,
  type WebStamp,
} from '@/utils/webCatalog';
import {
  isPermissionDenied,
  reportIfPermissionDenied,
  type FirebaseOp,
} from '@/utils/firebaseErrors';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getDatabase, ref, get } from 'firebase/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirebaseApp } from '../utils/firebaseApp';
import * as Network from 'expo-network';

// ── Caché a nivel de módulo (compartida entre instancias del mismo storageKey) ──
// Antes cada consumidor del mismo path repetía el JSON.parse de la caché de
// AsyncStorage (síncrono, en el hilo JS) y su propio round-trip a Firebase. El
// nodo `songs` tiene 3 consumidores vivos a la vez (Categories, SongList,
// SelectedSongs, que siguen montadas debajo en el stack). Esta caché de
// módulo deduplica ambos.
//
// Guarda lo CRUDO (sin `transform`): dos consumidores del mismo path pueden
// tener transforms distintos —p.ej. `songs`, donde Categories/SongList filtran
// borradores y SelectedSongs no—, así que el transform se aplica por instancia
// al leer. Por coherencia, AsyncStorage también guarda ahora lo crudo (antes
// guardaba lo transformado del último consumidor que escribiera, dependiente de
// una carrera): la vista de cada pantalla no cambia porque el transform se
// aplica siempre al leer.
//
// Vive lo que viva el proceso JS (se vacía solo en OTA/reload); sin TTL a
// propósito (ver plan 008).
type CacheEntry = {
  parsed: unknown; // JSON.parse de `_data`, SIN transform
  updatedAt: string | null;
  hidden: boolean;
  inflight: Promise<void> | null; // refresco remoto en curso para este storageKey
  /** De qué trozos de la web salió. `null`: de Firebase. `undefined`: sin leer. */
  stamp?: WebStamp | null;
};

/**
 * Las canciones y sus etiquetas se leen de la web del editor
 * (`utils/webCatalog.ts`): solo baja la categoría que cambia. Si no contesta,
 * de Firebase, como todo lo demás. Va por `storageKey`.
 */
const WEB_NODES: Record<string, WebNodeName | undefined> = {
  songs: 'songs',
  songTags: 'tags',
};

/**
 * De qué trozos salió lo guardado (`<storageKey>_web`). Lleva su `updatedAt`:
 * si no es el de los datos, los escribió otro (Firebase) y no vale.
 */
async function readStamp(
  storageKey: string,
  updatedAt: string | null,
): Promise<WebStamp | null> {
  const known = nodeCache.get(storageKey)?.stamp;
  if (known !== undefined) return known;
  let stamp: (WebStamp & { updatedAt?: string }) | null = null;
  try {
    stamp = JSON.parse(
      (await AsyncStorage.getItem(`${storageKey}_web`)) ?? 'null',
    );
  } catch {
    // Ilegible: se baja entero una vez.
  }
  const valid = stamp?.huella && stamp.updatedAt === updatedAt ? stamp : null;
  mergeCacheEntry(storageKey, { stamp: valid });
  return valid;
}

function writeStamp(storageKey: string, stamp: WebStamp, updatedAt: string) {
  return AsyncStorage.setItem(
    `${storageKey}_web`,
    JSON.stringify({ ...stamp, updatedAt }),
  );
}

const nodeCache = new Map<string, CacheEntry>();

/** Solo para tests: vacía la caché de módulo para aislar casos. */
export function __resetNodeCacheForTests() {
  nodeCache.clear();
  nodeListeners.clear();
}

// Quién está pintando cada nodo, para avisarle cuando la caché cambia desde
// fuera de su pantalla (`patchCachedNode`, `revalidateNode`).
const nodeListeners = new Map<string, Set<() => void>>();

function notifyNode(storageKey: string) {
  nodeListeners.get(storageKey)?.forEach((l) => l());
}

/**
 * Cambia lo que hay en la caché de un nodo YA, sin ir a Firebase, y lo pintan
 * todas las pantallas que lo usan. Sirve para ver al momento lo que uno mismo
 * acaba de cambiar (el editor de canciones): el `updatedAt` no se toca, así
 * que en cuanto Firebase traiga la versión publicada, la sustituye.
 */
export async function patchCachedNode(
  storageKey: string,
  patch: (parsed: any) => any,
): Promise<void> {
  let entry = nodeCache.get(storageKey);
  if (entry?.parsed === undefined) {
    const raw = await AsyncStorage.getItem(`${storageKey}_data`).catch(
      () => null,
    );
    if (!raw || raw === 'undefined') return;
    mergeCacheEntry(storageKey, {
      parsed: JSON.parse(raw),
      updatedAt: await AsyncStorage.getItem(`${storageKey}_updatedAt`),
    });
    entry = nodeCache.get(storageKey);
  }
  const before = entry!.parsed as Record<string, unknown>;
  const next = patch(before);
  if (next === undefined) return;
  mergeCacheEntry(storageKey, { parsed: next });
  const stamp =
    WEB_NODES[storageKey] && (await readStamp(storageKey, entry!.updatedAt));
  if (stamp && stamp.partes) {
    // Lo cambiado aquí deja de contar como bajado: vuelve a bajar.
    const partes = Object.fromEntries(
      Object.entries(stamp.partes).filter(([k]) => next[k] === before[k]),
    );
    mergeCacheEntry(storageKey, { stamp: { ...stamp, partes } });
    await writeStamp(
      storageKey,
      { ...stamp, partes },
      entry!.updatedAt ?? '',
    ).catch(() => {});
  }
  await AsyncStorage.setItem(`${storageKey}_data`, JSON.stringify(next)).catch(
    () => {},
  );
  notifyNode(storageKey);
}

/**
 * Pregunta si el nodo ha cambiado y, si sí, lo descarga y lo pintan todas las
 * pantallas. Devuelve si cambió. `version`: la que contesta la web del editor
 * al guardar, para no conformarse con la de hace un rato.
 */
export async function revalidateNode(
  path: string,
  storageKey: string,
  version?: string,
): Promise<boolean> {
  // Una vuelta en marcha pudo preguntar justo antes de guardar.
  if (version) {
    await nodeCache.get(storageKey)?.inflight?.catch(() => undefined);
  }
  const before = nodeCache.get(storageKey);
  const updatedAt = before?.updatedAt ?? null;
  try {
    await refreshRemote(
      path,
      storageKey,
      updatedAt !== null,
      updatedAt,
      version,
    );
  } catch {
    return false;
  }
  if (nodeCache.get(storageKey)?.parsed === before?.parsed) return false;
  notifyNode(storageKey);
  return true;
}

/** Lo que hay en memoria de un nodo, sin pedirlo (`undefined`: aún nada). */
export function peekNode<T>(storageKey: string): T | undefined {
  return nodeCache.get(storageKey)?.parsed as T | undefined;
}

function mergeCacheEntry(storageKey: string, patch: Partial<CacheEntry>) {
  const prev = nodeCache.get(storageKey) ?? {
    parsed: undefined,
    updatedAt: null,
    hidden: false,
    inflight: null,
  };
  nodeCache.set(storageKey, { ...prev, ...patch });
}

/**
 * Reintentos con espera creciente para la fase remota.
 *
 * Antes, un `get()` que fallara por red intermitente se tragaba con un
 * `logger.error` y la pantalla se quedaba con lo que hubiera en caché hasta el
 * siguiente montaje. En un encuentro con el wifi saturado, eso es exactamente
 * "la app no carga". Ahora se reintenta dos veces (0,4 s → 1,2 s) antes de
 * rendirse.
 *
 * No se reintenta eternamente a propósito: si de verdad no hay red, insistir
 * solo gasta batería. Para ese caso está el re-fetch al volver online, que es
 * un evento y no una espera activa.
 *
 * Reintentar `run()` ENTERO es seguro: sus escrituras en AsyncStorage son
 * idempotentes (mismo valor, misma clave).
 */
const RETRY_DELAYS_MS = [400, 1200];

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withRetry(
  run: () => Promise<void>,
  /** Qué se estaba haciendo, para poder reportar una denegación de reglas. */
  context?: { op: FirebaseOp; path: string },
): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await run();
      return;
    } catch (error) {
      // Una denegación de reglas NO es un fallo de red: no se arregla
      // esperando. Se reporta con su path y se corta el bucle en el primer
      // intento, en vez de gastar 1,6 s y tres peticiones para volver a fallar.
      if (
        context &&
        reportIfPermissionDenied(error, context.op, context.path)
      ) {
        throw error;
      }
      if (attempt >= RETRY_DELAYS_MS.length) throw error;
      logger.warn(
        `[firebase] fallo de red, reintento ${attempt + 1}/${RETRY_DELAYS_MS.length}`,
        error,
      );
      await wait(RETRY_DELAYS_MS[attempt]);
    }
  }
}

/** Lo que haya cambiado en la web del editor. Lanza si no se puede bajar. */
async function refreshFromWeb(
  name: WebNodeName,
  storageKey: string,
  hasLocalCache: boolean,
  version?: string,
): Promise<void> {
  const index = await fetchWebIndex(version);
  const entry = hasLocalCache ? nodeCache.get(storageKey) : undefined;
  const stamp = entry && (await readStamp(storageKey, entry.updatedAt));
  const current = entry && {
    updatedAt: updatedAtToMs(entry.updatedAt) ?? 0,
    huella: stamp?.huella,
  };
  if (!isNewerNode(current, index[name], true)) return;
  const { data, updatedAt, ...fresh } = await fetchWebNode(index, name, {
    data: entry?.parsed,
    partes: stamp?.partes,
  });
  const at = String(updatedAt);
  mergeCacheEntry(storageKey, { parsed: data, updatedAt: at, stamp: fresh });
  try {
    await AsyncStorage.setItem(`${storageKey}_data`, JSON.stringify(data));
    await AsyncStorage.setItem(`${storageKey}_updatedAt`, at);
    await writeStamp(storageKey, fresh, at);
  } catch (e) {
    // Sin disco se sigue con lo nuevo en memoria.
    logger.warn('[cantoral] no se ha podido guardar', e);
  }
}

// Refresco remoto COALESCIDO por storageKey: si ya hay uno en vuelo, se reutiliza
// su promesa en lugar de lanzar otra descarga. Actualiza `nodeCache` y
// AsyncStorage con datos CRUDOS. No retiene errores en la caché: el `finally`
// limpia `inflight` pase lo que pase.
function refreshRemote(
  path: string,
  storageKey: string,
  hasLocalCache: boolean,
  localUpdatedAt: string | null,
  version?: string,
): Promise<void> {
  const existing = nodeCache.get(storageKey);
  if (existing?.inflight) return existing.inflight;

  const run = async () => {
    // Datos de prueba de desarrollo (simulador y capturas): solo con
    // `EXPO_PUBLIC_FIREBASE_FIXTURES=1`. Sin la variable, esta rama no existe.
    if (process.env.EXPO_PUBLIC_FIREBASE_FIXTURES) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const fixtures = require('@/utils/devFirebaseFixtures');
      const fixture = fixtures.devFixtureFor(path);
      if (fixture !== undefined) {
        if (fixtures.devFixtureDelay(path)) await fixtures.devFixtureWait(path);
        await AsyncStorage.setItem(
          `${storageKey}_data`,
          JSON.stringify(fixture),
        );
        await AsyncStorage.setItem(`${storageKey}_updatedAt`, 'fixture');
        mergeCacheEntry(storageKey, {
          parsed: fixture,
          updatedAt: 'fixture',
          hidden: false,
        });
        return;
      }
    }
    const webName = WEB_NODES[storageKey];
    if (webName) {
      try {
        await refreshFromWeb(webName, storageKey, hasLocalCache, version);
        return;
      } catch (e) {
        logger.info('[cantoral] la web no contesta; de Firebase', e);
      }
    }
    const db = getDatabase(getFirebaseApp());

    // SIEMPRE por hijos (`updatedAt` / `hidden` / `data`), nunca `get(path)`
    // del nodo entero. Antes, la primera carga sin caché se traía el nodo
    // completo, y en `surveys/<id>` o `<evento>/evaluacion` eso incluye
    // `respuestas`: las respuestas de TODO el mundo, con nombre y delegación,
    // descargadas a cada móvil para pintar un formulario. Además las reglas
    // ya no lo permiten — `respuestas` solo es legible respuesta a respuesta.
    const [metaSnap, hiddenSnap] = await Promise.all([
      get(ref(db, `${path}/updatedAt`)),
      get(ref(db, `${path}/hidden`)),
    ]);

    const remoteHidden = hiddenSnap.exists() && hiddenSnap.val() === true;
    await AsyncStorage.setItem(
      `${storageKey}_hidden`,
      remoteHidden ? 'true' : 'false',
    );
    mergeCacheEntry(storageKey, { hidden: remoteHidden });

    // Con caché válida basta el metadato: si el `updatedAt` remoto no es MÁS
    // NUEVO que el local (o el nodo ni siquiera lo tiene) no hay nada que
    // descargar. Se compara como fecha, no como texto: ver `utils/updatedAt`.
    if (hasLocalCache && localUpdatedAt) {
      if (!metaSnap.exists()) return;
      if (!isRemoteUpdatedAtNewer(localUpdatedAt, metaSnap.val())) return;
      // Firebase apunta la hora un rato después: puede ser el mismo cantoral.
      const stamp = webName && (await readStamp(storageKey, localUpdatedAt));
      const local = updatedAtToMs(localUpdatedAt) ?? 0;
      const remote = updatedAtToMs(metaSnap.val()) ?? 0;
      if (
        stamp &&
        !isNewerNode(
          { updatedAt: local, huella: stamp.huella },
          { updatedAt: remote },
        )
      ) {
        return;
      }
    }

    const remoteUpdatedAt = String(metaSnap.val() ?? '0');
    const dataSnap = await get(ref(db, `${path}/data`));
    if (!dataSnap.exists()) return;
    const rawData = dataSnap.val();
    // No persistir `undefined`: en web AsyncStorage lo guarda como el string
    // "undefined" y luego JSON.parse revienta.
    if (rawData !== undefined) {
      await AsyncStorage.setItem(`${storageKey}_data`, JSON.stringify(rawData));
      await AsyncStorage.setItem(`${storageKey}_updatedAt`, remoteUpdatedAt);
    }
    mergeCacheEntry(storageKey, {
      parsed: rawData,
      updatedAt: remoteUpdatedAt,
      ...(webName && { stamp: null }),
    });
  };

  const promise = withRetry(run, { op: 'read', path }).finally(() => {
    const entry = nodeCache.get(storageKey);
    if (entry) entry.inflight = null;
  });
  mergeCacheEntry(storageKey, { inflight: promise });
  return promise;
}

/**
 * `path` admite `null` para "este consumidor no tiene nodo que mirar": no se
 * consulta nada y se devuelve el estado vacío. Antes, quien no tenía nodo
 * pasaba un path inventado (`__noop__/<slug>`) que sí llegaba a Firebase; con
 * las reglas abiertas devolvía null sin más, pero con las reglas cerradas es un
 * `PERMISSION_DENIED` por cada tarjeta de sección renderizada — es decir, un
 * chorro de eventos en Sentry por algo que nunca hizo falta preguntar.
 */
export function useFirebaseData<T>(
  path: string | null,
  storageKey: string,
  transform?: (data: any) => T,
) {
  // Primer pintado SÍNCRONO desde la caché de módulo. Antes cada montaje
  // arrancaba con `data = null` y `loading = true` aunque el nodo ya estuviera
  // parseado en memoria (lo había cargado otra pantalla), y el efecto tardaba
  // un salto nativo (`getNetworkStateAsync`) en servirlo: al abrir una
  // categoría asomaba «Cargando canciones…» durante la animación de entrada y
  // luego saltaba la lista. Con caché caliente, el primer render ya trae los
  // datos; el efecto solo revalida. Se lee UNA vez (inicializador de estado).
  const [initial] = useState(() => {
    const cached = path === null ? undefined : nodeCache.get(storageKey);
    if (cached?.parsed === undefined) return null;
    const out = transform ? transform(cached.parsed) : (cached.parsed as T);
    return { src: cached.parsed, out, hidden: cached.hidden };
  });

  // Última aplicación del transform de ESTA instancia: si el `parsed` crudo
  // no cambió de identidad (p. ej. `refreshRemote` salió por la vía rápida
  // porque el updatedAt remoto coincide con el local), reutilizamos el
  // resultado en vez de re-ejecutar `transform` y estrenar una identidad
  // nueva. Sin esto, `applyParsed` se llama dos veces por carga (caché +
  // post-refresh) y la segunda siempre entregaba un objeto nuevo aunque los
  // datos fueran idénticos: React re-renderizaba y todo `useMemo` aguas
  // abajo recomputaba para cero cambio visible. Memo POR INSTANCIA (no en
  // `nodeCache`): transforms distintos por consumidor del mismo path siguen
  // aislados (ver el comentario de cabecera sobre `nodeCache`). Arranca con lo
  // que ya transformó el primer pintado.
  const lastApplied = useRef<{ src: unknown; out: T } | null>(initial);

  const [data, setData] = useState<T | null>(initial ? initial.out : null);
  const [loading, setLoading] = useState(initial === null);
  const [offline, setOffline] = useState(false);
  // `hidden` se lee del mismo nodo Firebase (hermano de `data` y `updatedAt`).
  // Lo usa el hub de eventos para esconder secciones desde el panel sin
  // borrar sus datos. Si el nodo no lo trae, se asume false.
  const [hidden, setHidden] = useState(initial?.hidden ?? false);
  // Estado de red de la última comprobación, para distinguir "he recuperado la
  // conexión" de "el listener ha vuelto a emitir estando ya conectado".
  const wasOfflineRef = useRef(false);
  // Revalidación a demanda (pull-to-refresh). La rellena el efecto, que es
  // quien conoce el `applyParsed` de la instancia; sin nodo no hace nada.
  const refreshRef = useRef<() => Promise<void>>(() => Promise.resolve());

  useEffect(() => {
    // Sin nodo que mirar no hay nada que hacer. `loading` se resuelve al
    // devolver el estado, no con un `setState` aquí dentro.
    if (path === null) return;
    // Copia ya estrechada a `string`: TypeScript no conserva el narrowing del
    // parámetro dentro de `fetchData`, que es una función anidada.
    const nodePath = path;
    let isMounted = true;

    // Aplica el transform de ESTA instancia a los datos crudos de la caché.
    const applyParsed = (parsed: unknown, isHidden: boolean) => {
      if (parsed === undefined) {
        // Nodo sin `data` (sección creada desde el panel solo con `hidden`):
        // no hay nada que transformar, pero el flag SÍ hay que aplicarlo. Sin
        // esto la tarjeta oculta seguía saliendo en el hub del evento.
        if (isMounted) setHidden(isHidden);
        return;
      }
      let transformed: T;
      if (lastApplied.current && lastApplied.current.src === parsed) {
        transformed = lastApplied.current.out;
      } else {
        transformed = transform ? transform(parsed) : (parsed as T);
        lastApplied.current = { src: parsed, out: transformed };
      }
      if (isMounted) {
        setData(transformed);
        setHidden(isHidden);
      }
    };

    async function fetchData() {
      try {
        // 1. Servir desde la caché de módulo o, si no existe, desde AsyncStorage.
        // Va ANTES de preguntar por la red: ese `await` es un salto al lado
        // nativo que solo retrasaba el primer pintado (igual que se corrigió
        // en `useCalendarEvents`).
        const cached = nodeCache.get(storageKey);
        let hasLocalCache = false;
        let localUpdatedAt: string | null = null;

        if (cached && cached.parsed !== undefined) {
          applyParsed(cached.parsed, cached.hidden);
          if (isMounted) setLoading(false);
          hasLocalCache = true;
          localUpdatedAt = cached.updatedAt;
        } else {
          const [localDataStr, localUpdatedAtStored, localHiddenStr] =
            await Promise.all([
              AsyncStorage.getItem(`${storageKey}_data`),
              AsyncStorage.getItem(`${storageKey}_updatedAt`),
              AsyncStorage.getItem(`${storageKey}_hidden`),
            ]);
          localUpdatedAt = localUpdatedAtStored;

          // Caché corrupta (JSON inválido) no debe impedir el fetch remoto:
          // se descarta y se sigue como si no hubiera caché.
          if (localDataStr && localDataStr !== 'undefined') {
            try {
              const parsed = JSON.parse(localDataStr);
              const isHidden = localHiddenStr === 'true';
              mergeCacheEntry(storageKey, {
                parsed,
                updatedAt: localUpdatedAtStored,
                hidden: isHidden,
              });
              applyParsed(parsed, isHidden);
              if (isMounted) setLoading(false); // mostrar caché mientras revalida
              hasLocalCache = true;
            } catch {
              await AsyncStorage.multiRemove([
                `${storageKey}_data`,
                `${storageKey}_updatedAt`,
              ]).catch(() => {});
              nodeCache.delete(storageKey);
              localUpdatedAt = null;
            }
          }

          // El cantoral que viaja en la app: solo si aquí no hay nada o si es
          // más nuevo que lo guardado (meses sin abrir y sin red).
          const seed = process.env.EXPO_PUBLIC_FIREBASE_FIXTURES
            ? null
            : catalogSeedFor(storageKey, hasLocalCache ? localUpdatedAt : null);
          if (seed) {
            const isHidden = localHiddenStr === 'true';
            mergeCacheEntry(storageKey, {
              parsed: seed.data,
              updatedAt: seed.updatedAt,
              hidden: isHidden,
              stamp: seed.huella
                ? { huella: seed.huella, partes: seed.partes }
                : null,
            });
            applyParsed(seed.data, isHidden);
            if (isMounted) setLoading(false);
            hasLocalCache = true;
            localUpdatedAt = seed.updatedAt;
          }
        }

        const state = await Network.getNetworkStateAsync();
        const connected =
          state.isConnected && state.isInternetReachable !== false;
        wasOfflineRef.current = !connected;
        if (isMounted) setOffline(!connected);

        // 2. Fase remota, coalescida entre instancias del mismo storageKey.
        await refreshRemote(
          nodePath,
          storageKey,
          hasLocalCache,
          localUpdatedAt,
        );

        // Tras el refresco, releer la caché de módulo (ya con datos frescos si
        // los hubo) y aplicar el transform de esta instancia.
        const fresh = nodeCache.get(storageKey);
        if (fresh) applyParsed(fresh.parsed, fresh.hidden);
      } catch (e) {
        // Las denegaciones de reglas ya las reportó `withRetry` con su path;
        // volver a registrarlas aquí solo duplicaría el evento en Sentry.
        if (!isPermissionDenied(e)) {
          logger.error('Error loading firebase data', e);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchData();

    // Pull-to-refresh: misma fase remota que el montaje (coalescida y por la
    // vía rápida de `updatedAt`, así que si nada cambió no se descarga `data`)
    // y se vuelve a aplicar la caché. Nunca rechaza: un fallo de red deja lo
    // que ya se estaba viendo.
    refreshRef.current = async () => {
      const entry = nodeCache.get(storageKey);
      try {
        await refreshRemote(
          nodePath,
          storageKey,
          entry?.parsed !== undefined,
          entry?.updatedAt ?? null,
        );
      } catch (e) {
        if (!isPermissionDenied(e)) {
          logger.error('Error refreshing firebase data', e);
        }
        return;
      }
      const fresh = nodeCache.get(storageKey);
      if (fresh) applyParsed(fresh.parsed, fresh.hidden);
    };

    // Resincronización al RECUPERAR la red.
    //
    // Antes, si la app arrancaba sin cobertura, se quedaba con la caché hasta
    // que el usuario volviera a montar la pantalla — o sea, hasta que navegara
    // a otro sitio y volviera. Ahora, en cuanto hay red otra vez, se revalida
    // sola.
    //
    // Solo dispara en la TRANSICIÓN sin red → con red: el listener también
    // emite al cambiar de wifi a datos estando ya conectado, y ahí no hay nada
    // que recuperar.
    // Cambios en la caché hechos desde fuera (`patchCachedNode`,
    // `revalidateNode`): se vuelven a pintar.
    const onNodeChange = () => {
      const fresh = nodeCache.get(storageKey);
      if (fresh) applyParsed(fresh.parsed, fresh.hidden);
    };
    let listeners = nodeListeners.get(storageKey);
    if (!listeners) nodeListeners.set(storageKey, (listeners = new Set()));
    listeners.add(onNodeChange);

    const subscription = Network.addNetworkStateListener((state) => {
      const connected =
        !!state.isConnected && state.isInternetReachable !== false;
      const wasOffline = wasOfflineRef.current;
      wasOfflineRef.current = !connected;
      if (isMounted) setOffline(!connected);
      if (connected && wasOffline) fetchData();
    });

    return () => {
      isMounted = false;
      listeners.delete(onNodeChange);
      subscription.remove();
      refreshRef.current = () => Promise.resolve();
    };
  }, [path, storageKey, transform]);

  const refresh = useCallback(() => refreshRef.current(), []);

  // Sin nodo no hay carga pendiente ni nada que esperar.
  return {
    data,
    loading: path === null ? false : loading,
    offline,
    hidden,
    refresh,
  } as const;
}
