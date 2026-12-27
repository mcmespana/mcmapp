// El pañuelo virtual de una persona: qué piezas tiene, cuáles lleva cosidas y
// de qué color es el pañuelo.
//
// Es un hook y no un contexto a propósito: solo lo usan la pantalla del
// pañuelo y el panel del laboratorio, así que no hay nada que cargar al
// arrancar la app. Dos montajes a la vez no se dan (el laboratorio se cierra
// antes de abrir la pantalla).
//
// Persistencia, igual que la colección de Carismochitos: AsyncStorage siempre
// y `users/{uid}/panuelo` además cuando hay sesión. Las piezas se SUMAN entre
// el móvil y la nube; el color y la colocación son del último que los tocó
// (`mergePanuelo`).
//
// Lo guardado en el móvil lleva de quién es (`owner`). Si entra otra cuenta, lo
// de la anterior se aparta en su propia clave hasta que vuelva: nunca se
// mezclan. Sin `owner` (lo de antes de existir, o lo juntado sin sesión) es de
// la primera cuenta que entre; al salir de la cuenta se sigue viendo.
//
// Documentación: `docs/funcionalidades/PANUELO.md`.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_PANUELO_CATALOG } from '@/constants/panueloCatalog';
import { useAuth } from '@/contexts/AuthContext';
import { useFirebaseData } from '@/hooks/useFirebaseData';
import type {
  LlaveroTalla,
  PanueloCatalog,
  PanueloColor,
  PanueloItemDef,
  PanueloMemory,
  PanueloUserState,
  PanueloVia,
} from '@/types/panuelo';
import { trackEvent } from '@/utils/analytics';
import {
  clearPanuelo,
  fetchPanuelo,
  syncPanueloItem,
  syncPanueloLayout,
  syncPanueloMemory,
  syncPanueloTradeHalf,
} from '@/utils/authHelpers';
import { logger } from '@/utils/logger';
import {
  EMPTY_PANUELO,
  autoArrange,
  changeStage as changeStageOf,
  grantItem,
  listMemories,
  mergePanuelo,
  moveItem,
  newMemories,
  pendingAutoGrants,
  placeItem,
  redeemCode,
  rotateItem,
  sanitizeCatalog,
  sanitizeUserState,
  setLlaveroTalla,
  setPanueloColor,
  unplaceItem,
  type RedeemResult,
} from '@/utils/panuelo';
import { applyTrade, tradeHalf, type PanueloTrade } from '@/utils/panueloTrade';

export const PANUELO_STATE_KEY = '@panuelo_state';
/** Las piezas que ya se le han presentado a la persona en ESTE móvil. */
export const PANUELO_SEEN_KEY = '@panuelo_seen';

/** Donde espera lo de una cuenta mientras hay otra en este móvil. */
const parkedKey = (key: string, uid: string) => `${key}:${uid}`;

/** Cuánto se espera antes de subir la colocación: arrastrar no es escribir. */
const LAYOUT_SYNC_DELAY_MS = 1200;

export interface PanueloValue {
  /** Ya se ha leído lo guardado en el móvil. */
  ready: boolean;
  catalog: PanueloCatalog;
  state: PanueloUserState;
  /**
   * Piezas que se tienen y todavía no se han presentado (recién conseguidas,
   * o repartidas desde el Panel mientras la app estaba cerrada).
   */
  unseen: string[];
  /** Marca una pieza como presentada. */
  markSeen: (id: string) => void;
  setColor: (color: PanueloColor) => void;
  /**
   * Cambio de etapa: guarda el pañuelo de ahora en el historial (si llevaba
   * alguna pieza) y pasa al color nuevo. Con `keepPieces` las piezas siguen
   * cosidas; sin él se descosen todas (vuelven a la colección).
   */
  changeStage: (color: PanueloColor, keepPieces: boolean) => void;
  /** «Recolocar»: reparte solas las piezas cosidas, sin que se pisen. */
  arrange: () => void;
  /** Los pañuelos anteriores, del más reciente al más antiguo. */
  history: PanueloMemory[];
  /** Cose la pieza en el primer hueco libre. */
  place: (id: string) => void;
  /** La descose: vuelve a la colección, no se pierde. */
  unplace: (id: string) => void;
  move: (id: string, u: number, v: number) => void;
  rotate: (id: string, degrees: number) => void;
  /** Elige el tamaño de un llavero propio. */
  setTalla: (id: string, talla: LlaveroTalla) => void;
  /** Canjea un código. Si abre una pieza nueva, la añade y la cose. */
  redeem: (code: string) => RedeemResult;
  /**
   * Aplica la mitad propia de un intercambio aceptado: sale la pieza que se
   * da, entra la que se recibe (cosida en su sitio) y se sube en una sola
   * escritura. La recibida se presenta (sale de las ya vistas). Idempotente:
   * la segunda vez no cambia nada y devuelve `false`.
   */
  applyTradeHalf: (trade: PanueloTrade) => boolean;
  /** Solo laboratorio: darse piezas de muestra. */
  grantDemo: (ids: string[]) => void;
  /** Solo laboratorio: empezar de cero (móvil y nube). */
  reset: () => Promise<void>;
}

export function usePanuelo(): PanueloValue {
  const { user } = useAuth();
  const uid = user?.uid ?? null;

  // El catálogo: el del Panel si lo hay; si no (sin red la primera vez, o el
  // nodo aún sin crear), el de muestra que va con la app.
  const { data: remoteCatalog } = useFirebaseData<PanueloCatalog>(
    'panuelo',
    'panuelo_catalog',
    sanitizeCatalog,
  );
  const catalog = useMemo(
    () =>
      remoteCatalog && Object.keys(remoteCatalog).length > 0
        ? remoteCatalog
        : DEFAULT_PANUELO_CATALOG,
    [remoteCatalog],
  );

  const [state, setState] = useState<PanueloUserState>(EMPTY_PANUELO);
  const [seen, setSeen] = useState<Record<string, true>>({});
  /** De quién es lo del móvil (`null`: de nadie; `undefined`: sin leer). */
  const [owner, setOwner] = useState<string | null | undefined>(undefined);
  // Al iniciar sesión NO deja de estar listo (la pantalla se desmontaría),
  // salvo que haya que cambiar lo de otra cuenta por lo de esta.
  const localLoaded =
    owner !== undefined && (!uid || owner === null || owner === uid);
  const isMine = uid !== null && owner === uid;

  // Fuente de verdad síncrona: dos gestos seguidos parten cada uno del
  // resultado del anterior, no de un `state` cerrado en un render viejo.
  const stateRef = useRef<PanueloUserState>(EMPTY_PANUELO);
  const seenRef = useRef<Record<string, true>>({});
  const uidRef = useRef(uid);
  useEffect(() => {
    uidRef.current = uid;
  }, [uid]);
  /** De quién es lo que hay en `stateRef` (`null`: de nadie todavía). */
  const ownerRef = useRef<string | null>(null);
  /** A qué cuenta se sube: ninguna mientras lo que hay sea de otra. */
  const cloudUid = useCallback(
    () => (uidRef.current === ownerRef.current ? uidRef.current : null),
    [],
  );
  const layoutTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persist = useCallback((next: PanueloUserState) => {
    stateRef.current = next;
    setState(next);
    AsyncStorage.setItem(
      PANUELO_STATE_KEY,
      JSON.stringify({ ...next, owner: ownerRef.current ?? undefined }),
    ).catch((err) => logger.warn('[Pañuelo] no se pudo guardar:', err));
  }, []);

  const persistSeen = useCallback((next: Record<string, true>) => {
    seenRef.current = next;
    setSeen(next);
    AsyncStorage.setItem(
      PANUELO_SEEN_KEY,
      JSON.stringify(Object.keys(next)),
    ).catch(() => {});
  }, []);

  const scheduleLayoutSync = useCallback(() => {
    if (layoutTimer.current) clearTimeout(layoutTimer.current);
    layoutTimer.current = setTimeout(() => {
      layoutTimer.current = null;
      const current = cloudUid();
      if (current) syncPanueloLayout(current, stateRef.current);
    }, LAYOUT_SYNC_DELAY_MS);
  }, [cloudUid]);

  // Al salir de la pantalla, lo pendiente se sube ya.
  useEffect(
    () => () => {
      if (!layoutTimer.current) return;
      clearTimeout(layoutTimer.current);
      const current = cloudUid();
      if (current) syncPanueloLayout(current, stateRef.current);
    },
    [cloudUid],
  );

  /** Aplica un cambio de colocación o de color y lo guarda (móvil y nube). */
  const applyLayout = useCallback(
    (change: (s: PanueloUserState, now: number) => PanueloUserState) => {
      const next = change(stateRef.current, Date.now());
      if (next === stateRef.current) return;
      persist(next);
      scheduleLayoutSync();
    },
    [persist, scheduleLayoutSync],
  );

  /** Añade piezas a la colección y las cose. Devuelve las que eran nuevas. */
  const award = useCallback(
    (items: PanueloItemDef[], via: PanueloVia): string[] => {
      const now = Date.now();
      let next = stateRef.current;
      const fresh: string[] = [];
      for (const item of items) {
        if (next.items[item.id]) continue;
        next = placeItem(
          grantItem(next, item.id, via, now),
          item.id,
          now,
          catalog,
        );
        fresh.push(item.id);
        trackEvent('panuelo_pieza_conseguida', { clase: item.kind, via });
      }
      if (fresh.length === 0) return fresh;
      persist(next);
      const current = cloudUid();
      if (current) {
        for (const id of fresh) syncPanueloItem(current, id, next.items[id]);
        scheduleLayoutSync();
      }
      return fresh;
    },
    [cloudUid, persist, scheduleLayoutSync, catalog],
  );

  /** El móvil no tenía nada guardado al abrir: es un móvil nuevo. */
  const freshInstallRef = useRef(false);

  /** Deja en memoria un estado y unas piezas vistas leídos del móvil. */
  const adopt = useCallback(
    (storedState: string | null, storedSeen: string | null) => {
      const raw = storedState ? JSON.parse(storedState) : null;
      const local = sanitizeUserState(raw);
      ownerRef.current = typeof raw?.owner === 'string' ? raw.owner : null;
      stateRef.current = local;
      setState(local);
      freshInstallRef.current =
        Object.keys(local.items).length === 0 && !storedSeen;
      const ids: unknown = storedSeen ? JSON.parse(storedSeen) : [];
      const seenMap: Record<string, true> = {};
      if (Array.isArray(ids)) {
        for (const id of ids) if (typeof id === 'string') seenMap[id] = true;
      }
      seenRef.current = seenMap;
      setSeen(seenMap);
    },
    [],
  );

  // Local al montar, y lo de cada cuenta al cambiar de sesión.
  const diskRead = useRef(false);
  useEffect(() => {
    let mounted = true;
    const read = async (stateKey: string, seenKey: string) => {
      try {
        const stored = await Promise.all([
          AsyncStorage.getItem(stateKey),
          AsyncStorage.getItem(seenKey),
        ]);
        if (mounted) adopt(...stored);
      } catch (err) {
        logger.warn('[Pañuelo] lo guardado en el móvil no se pudo leer:', err);
      }
    };
    (async () => {
      if (!diskRead.current) {
        await read(PANUELO_STATE_KEY, PANUELO_SEEN_KEY);
        if (!mounted) return;
        diskRead.current = true;
      }
      const previous = ownerRef.current;
      if (uid && previous !== uid) {
        if (previous) {
          // Entra otra cuenta: lo de la anterior se aparta (también lo que no
          // haya llegado a la nube) y se saca lo de esta, si lo hay.
          if (layoutTimer.current) clearTimeout(layoutTimer.current);
          layoutTimer.current = null;
          try {
            await AsyncStorage.multiSet([
              [
                parkedKey(PANUELO_STATE_KEY, previous),
                JSON.stringify({ ...stateRef.current, owner: previous }),
              ],
              [
                parkedKey(PANUELO_SEEN_KEY, previous),
                JSON.stringify(Object.keys(seenRef.current)),
              ],
            ]);
          } catch (err) {
            logger.warn('[Pañuelo] no se pudo apartar el pañuelo:', err);
          }
          if (!mounted) return;
          adopt(null, null);
          await read(
            parkedKey(PANUELO_STATE_KEY, uid),
            parkedKey(PANUELO_SEEN_KEY, uid),
          );
          if (!mounted) return;
        }
        ownerRef.current = uid;
        persist(stateRef.current);
        if (previous && Object.keys(seenRef.current).length > 0) {
          persistSeen(seenRef.current);
        } else if (previous) {
          // Sin nada visto es como un móvil nuevo: lo de la nube no se presenta.
          AsyncStorage.removeItem(PANUELO_SEEN_KEY).catch(() => {});
        }
      }
      setOwner(ownerRef.current);
    })();
    return () => {
      mounted = false;
    };
  }, [uid, adopt, persist, persistSeen]);

  // Con sesión: mezclar con la nube y subir lo que el móvil lleve de más.
  useEffect(() => {
    if (!uid || !isMine) return;
    let mounted = true;
    (async () => {
      const remote = await fetchPanuelo(uid);
      // Si la lectura falla no se sabe qué hay arriba: no se sube nada.
      if (!mounted || !remote) return;
      const local = stateRef.current;
      const { merged, upload } = mergePanuelo(local, remote);
      persist(merged);
      if (freshInstallRef.current) {
        // Móvil nuevo: lo que ya tenía en la nube no se le «presenta» otra
        // vez, pieza a pieza, como si lo acabara de conseguir. Se mira cómo
        // estaba el móvil AL ABRIR (la pieza de bienvenida se concede antes
        // de que conteste la nube) y solo se da por visto lo que venía de
        // arriba: lo conseguido aquí mientras tanto sí se presenta.
        freshInstallRef.current = false;
        const known: Record<string, true> = { ...seenRef.current };
        for (const id of Object.keys(remote.items)) known[id] = true;
        persistSeen(known);
      }
      if (upload) {
        for (const [id, owned] of Object.entries(merged.items)) {
          if (!remote.items[id] || remote.items[id].at !== owned.at) {
            syncPanueloItem(uid, id, owned);
          }
        }
        if (merged.layoutAt > remote.layoutAt) syncPanueloLayout(uid, merged);
        for (const memory of newMemories(remote, merged)) {
          syncPanueloMemory(uid, memory);
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [uid, isMine, persist, persistSeen]);

  // Las piezas «para todo el mundo» se consiguen solas al abrir el pañuelo.
  useEffect(() => {
    if (!localLoaded) return;
    const pending = pendingAutoGrants(catalog, stateRef.current, Date.now());
    if (pending.length > 0) award(pending, 'all');
  }, [localLoaded, catalog, award]);

  // Una pieza repartida desde el Panel llega sin sitio: se le busca hueco.
  useEffect(() => {
    if (!localLoaded) return;
    const current = stateRef.current;
    const loose = Object.keys(current.items).filter(
      (id) => !current.layout[id] && !seenRef.current[id] && catalog[id],
    );
    if (loose.length === 0) return;
    applyLayout((s, now) =>
      loose.reduce((acc, id) => placeItem(acc, id, now, catalog), s),
    );
  }, [localLoaded, catalog, state.items, applyLayout]);

  const unseen = useMemo(
    () =>
      Object.entries(state.items)
        .filter(([id]) => !seen[id] && catalog[id])
        .sort(([, a], [, b]) => a.at - b.at)
        .map(([id]) => id),
    [state.items, seen, catalog],
  );

  const markSeen = useCallback(
    (id: string) => {
      if (seenRef.current[id]) return;
      persistSeen({ ...seenRef.current, [id]: true });
    },
    [persistSeen],
  );

  const setColor = useCallback(
    (color: PanueloColor) =>
      applyLayout((s, now) => setPanueloColor(s, color, now)),
    [applyLayout],
  );
  const changeStage = useCallback(
    (color: PanueloColor, keepPieces: boolean) => {
      const before = stateRef.current;
      const next = changeStageOf(before, color, keepPieces, Date.now());
      if (next === before) return;
      persist(next);
      const current = cloudUid();
      // El recuerdo sube ya (una escritura suelta); el color y la colocación,
      // con el retardo de siempre.
      if (current) {
        for (const memory of newMemories(before, next)) {
          syncPanueloMemory(current, memory);
        }
      }
      scheduleLayoutSync();
    },
    [cloudUid, persist, scheduleLayoutSync],
  );
  const arrange = useCallback(
    () => applyLayout((s, now) => autoArrange(s, catalog, now)),
    [applyLayout, catalog],
  );
  const history = useMemo(() => listMemories(state), [state]);
  const place = useCallback(
    (id: string) => applyLayout((s, now) => placeItem(s, id, now, catalog)),
    [applyLayout, catalog],
  );
  const unplace = useCallback(
    (id: string) => applyLayout((s, now) => unplaceItem(s, id, now)),
    [applyLayout],
  );
  const move = useCallback(
    (id: string, u: number, v: number) =>
      applyLayout((s, now) => moveItem(s, id, u, v, now)),
    [applyLayout],
  );
  const rotate = useCallback(
    (id: string, degrees: number) =>
      applyLayout((s, now) => rotateItem(s, id, degrees, now)),
    [applyLayout],
  );
  const setTalla = useCallback(
    (id: string, talla: LlaveroTalla) => {
      const item = catalog[id];
      if (item) applyLayout((s, now) => setLlaveroTalla(s, item, talla, now));
    },
    [applyLayout, catalog],
  );

  const redeem = useCallback(
    (code: string): RedeemResult => {
      const result = redeemCode(catalog, stateRef.current, code, Date.now());
      if (result.ok && !result.already) award([result.item], 'code');
      return result;
    },
    [catalog, award],
  );

  const applyTradeHalf = useCallback(
    (trade: PanueloTrade): boolean => {
      const current = cloudUid();
      if (!current) return false;
      const half = tradeHalf(trade, current);
      if (!half) return false;
      const before = stateRef.current;
      const next = applyTrade(before, trade, current, Date.now());
      if (next === before) return false;
      persist(next);
      if (half.take && seenRef.current[half.take]) {
        const seenNext = { ...seenRef.current };
        delete seenNext[half.take];
        persistSeen(seenNext);
      }
      if (half.take && catalog[half.take]) {
        trackEvent('panuelo_pieza_conseguida', {
          clase: catalog[half.take].kind,
          via: 'trade',
        });
      }
      // La colocación ya va en esta escritura: lo que esperaba, fuera.
      if (layoutTimer.current) {
        clearTimeout(layoutTimer.current);
        layoutTimer.current = null;
      }
      syncPanueloTradeHalf(current, next, half);
      return true;
    },
    [cloudUid, persist, persistSeen, catalog],
  );

  const grantDemo = useCallback(
    (ids: string[]) => {
      const fresh = award(
        ids
          .map((id) => catalog[id])
          .filter((item): item is PanueloItemDef => !!item),
        'demo',
      );
      // De golpe y sin ceremonia: presentar quince piezas una a una cansa.
      const next = { ...seenRef.current };
      for (const id of fresh) next[id] = true;
      persistSeen(next);
    },
    [catalog, award, persistSeen],
  );

  const reset = useCallback(async () => {
    if (layoutTimer.current) clearTimeout(layoutTimer.current);
    layoutTimer.current = null;
    persist(EMPTY_PANUELO);
    persistSeen({});
    const current = cloudUid();
    if (current) await clearPanuelo(current);
  }, [cloudUid, persist, persistSeen]);

  return {
    ready: localLoaded,
    catalog,
    state,
    unseen,
    markSeen,
    setColor,
    changeStage,
    arrange,
    history,
    place,
    unplace,
    move,
    rotate,
    setTalla,
    redeem,
    applyTradeHalf,
    grantDemo,
    reset,
  };
}
