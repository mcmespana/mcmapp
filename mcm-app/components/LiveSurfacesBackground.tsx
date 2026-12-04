// components/LiveSurfacesBackground.tsx
//
// Lo que mantiene al día la pantalla de bloqueo «viva». No pinta nada. Se
// monta una vez en la raíz (`app/_layout.tsx`). Android: notificación fija
// (sale por OTA). iOS: Live Activity, desde el binario 2.7.
//
//   - Horario del evento: si está puesto, se recalcula al abrir la app, al
//     volver a ella y cada minuto mientras está delante (con la app cerrada,
//     la Live Activity no miente: ver `utils/liveActivity/horarioNowNext.ts`).
//   - Sesión del sábado (monitores): «sin leer» y, por la tarde, en qué punto
//     está; mismo reloj que el horario (`services/liveActivity/sesionLive.ts`).
//   - Coro en vivo: mientras hay sesión (dirigiendo o siguiendo), la canción
//     que suena y la siguiente. Se pone sola al entrar en el coro y se quita
//     al salir.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useFirebaseData } from '@/hooks/useFirebaseData';
import { TabHeaderColors } from '@/constants/colors';
import {
  loadHorarioLive,
  refreshHorarioLive,
} from '@/services/liveActivity/horarioLive';
import {
  loadSesionLive,
  refreshSesionLive,
} from '@/services/liveActivity/sesionLive';
import {
  endLiveSurface,
  liveSurfacesAvailable,
  showLiveSurface,
} from '@/services/liveActivity/surfaces';
import type { ChoirCurrentSong } from '@/services/choirSessionService';
import { convertChord } from '@/utils/chordNotation';
import { filterSongsData, type SongsData } from '@/utils/filterSongsData';
import {
  choirLiveProps,
  choirLiveText,
  sameChoirLive,
  type ChoirLiveProps,
} from '@/utils/liveActivity/choirLive';
import { liveColors } from '@/utils/liveActivity/liveColors';
import { buildSongIndex } from '@/utils/songIndex';
import { transposeKey } from '@/utils/transposeKey';

/** Cada cuánto se recalcula el horario con la app delante. */
const HORARIO_TICK_MS = 60_000;

export default function LiveSurfacesBackground() {
  const choir = useChoirSession();
  const available = Platform.OS !== 'web' && liveSurfacesAvailable();

  // ── Horario y sesión del sábado ──
  useEffect(() => {
    if (!available) return;
    const tick = () => {
      refreshHorarioLive();
      refreshSesionLive();
    };
    void loadHorarioLive().then(() => refreshHorarioLive());
    void loadSesionLive().then(() => refreshSesionLive());
    let timer: ReturnType<typeof setInterval> | null = setInterval(
      tick,
      HORARIO_TICK_MS,
    );
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        tick();
        if (!timer) {
          timer = setInterval(tick, HORARIO_TICK_MS);
        }
      } else if (timer) {
        clearInterval(timer);
        timer = null;
      }
    });
    return () => {
      sub.remove();
      if (timer) clearInterval(timer);
    };
  }, [available]);

  // ── Coro en vivo ──
  const inChoir = available && choir.mode !== 'off' && !!choir.session;
  useEffect(() => {
    if (available && !inChoir) endLiveSurface('coro');
  }, [available, inChoir]);

  return inChoir ? <ChoirLiveBridge /> : null;
}

/**
 * Solo se monta con una sesión de coro en marcha: así el catálogo de
 * canciones (para el título de «la siguiente») no se carga si no hace falta.
 */
function ChoirLiveBridge() {
  const choir = useChoirSession();
  // La notación (Do/Re o C/D) es un ajuste del cantoral, cuyo provider no
  // está en la raíz: se lee de lo guardado (`SettingsContext`).
  const [notation, setNotation] = useState<'EN' | 'ES'>('ES');
  useEffect(() => {
    AsyncStorage.getItem('@mcm_song_settings')
      .then((raw) => {
        const n = raw ? JSON.parse(raw)?.notation : null;
        if (n === 'EN' || n === 'ES') setNotation(n);
      })
      .catch(() => {});
  }, []);
  const { data } = useFirebaseData<SongsData>(
    'songs',
    'songs',
    filterSongsData as (data: unknown) => SongsData,
  );
  const titles = useMemo(() => {
    const m = new Map<string, string>();
    if (data) for (const s of buildSongIndex(data)) m.set(s.filename, s.title);
    return m;
  }, [data]);

  const last = useRef<ChoirLiveProps | null>(null);
  const props = useMemo(
    () =>
      choirLiveProps(
        choir.session,
        choir.mode === 'master',
        (f) => titles.get(f) ?? null,
        (c: ChoirCurrentSong) => keyLine(c, notation),
      ),
    [choir.session, choir.mode, titles, notation],
  );

  useEffect(() => {
    if (!props || sameChoirLive(props, last.current)) return;
    last.current = props;
    showLiveSurface('coro', {
      props: { ...props, ...liveColors(TabHeaderColors.cancionero) },
      android: choirLiveText(props),
    });
  }, [props]);

  // Al desmontar (se sale del coro), fuera.
  useEffect(() => () => endLiveSurface('coro'), []);
  return null;
}

/** «Tono Re · Cejilla 2» (o lo que se sepa). */
function keyLine(c: ChoirCurrentSong, notation: 'EN' | 'ES'): string {
  const parts: string[] = [];
  const key = transposeKey(c.songKey, c.transpose ?? 0);
  if (key) parts.push(`Tono ${convertChord(key, notation)}`);
  const capo = c.capoOverride ?? c.capo ?? 0;
  if (capo > 0) parts.push(`Cejilla ${capo}`);
  return parts.join(' · ');
}
