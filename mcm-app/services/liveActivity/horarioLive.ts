// services/liveActivity/horarioLive.ts
//
// «El horario en la pantalla de bloqueo»: si está puesto, para qué evento, y
// recalcularlo cuando toca. Lo enciende y apaga el botón de `HorarioScreen`;
// lo refresca `components/LiveSurfacesBackground.tsx` al abrir la app, al
// volver a ella y cada minuto mientras está delante.
//
// Se guarda una COPIA del horario (`days`) al encenderlo: así se puede
// recalcular sin pedir nada a Firebase y sin tener la pantalla abierta.

import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '@/utils/logger';
import { horarioLiveUpdate } from '@/utils/liveActivity/horarioNowNext';
import { liveColors } from '@/utils/liveActivity/liveColors';
import { endLiveSurface, showLiveSurface } from './surfaces';

const KEY = '@live_horario';

export interface HorarioLiveState {
  eventId: string;
  eventName: string;
  tint: string;
  /** El horario tal cual (`[{ fecha, titulo, eventos }]`). */
  days: unknown;
}

let state: HorarioLiveState | null = null;
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export async function loadHorarioLive(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const s = raw ? (JSON.parse(raw) as HorarioLiveState) : null;
    if (s && typeof s.eventId === 'string') state = s;
  } catch (e) {
    logger.warn('[horario] no se ha podido leer', e);
  }
  emit();
}

/** Recalcula y pinta. Si el evento ya acabó, se apaga solo. */
export function refreshHorarioLive(now: number = Date.now()): void {
  if (!state) return;
  const u = horarioLiveUpdate(
    { event: state.eventName, ...liveColors(state.tint) },
    state.days,
    now,
  );
  if (!u) {
    disableHorarioLive();
    return;
  }
  showLiveSurface('horario', u);
}

export function enableHorarioLive(s: HorarioLiveState): void {
  state = s;
  loaded = true;
  AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
  emit();
  refreshHorarioLive();
}

/** Si ya está puesto para este evento, guarda el horario nuevo. */
export function updateHorarioLiveDays(eventId: string, days: unknown): void {
  if (!state || state.eventId !== eventId) return;
  if (JSON.stringify(state.days) === JSON.stringify(days)) return;
  enableHorarioLive({ ...state, days });
}

export function disableHorarioLive(): void {
  state = null;
  AsyncStorage.removeItem(KEY).catch(() => {});
  endLiveSurface('horario');
  emit();
}

/** ¿Está puesto el horario de ESTE evento? */
export function useHorarioLiveOn(eventId: string): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      void loadHorarioLive();
      return () => listeners.delete(l);
    },
    () => state?.eventId === eventId,
  );
}
