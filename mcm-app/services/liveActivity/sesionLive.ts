// services/liveActivity/sesionLive.ts
//
// La sesión del sábado en la pantalla de bloqueo (monitores). Guarda una
// COPIA de «mis sesiones» (`GET /v1/me/session-plans`) para poder recalcular
// sin red y sin tener ninguna pantalla abierta:
//
//   · `ComunicaBackground` la rellena al abrir la app, al volver a ella y
//     cuando llega un aviso `session_plan`; la vacía al salir del área.
//   · `LiveSurfacesBackground` la recalcula cada minuto con la app delante.
//   · «Ya la he leído» la marca leída aquí al momento: la actividad «sin
//     leer» se quita sin esperar al servidor.
//
// Y deja programados los avisos de la hora del «en directo»
// (`sesionNoticesFor`): iOS no puede arrancar la Live Activity solo.

import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ComunicaColors } from '@/constants/colors';
import type { MySessionPlan } from '@/services/comunica/contract';
import {
  dismissSesionSticky,
  syncSesionNotices,
} from '@/services/comunica/localNotices';
import { activePlan } from '@/utils/comunica/sessionPlans';
import {
  sesionLiveUpdate,
  sesionNoticesFor,
} from '@/utils/liveActivity/sesionLive';
import { logger } from '@/utils/logger';
import { endLiveSurface, showLiveSurface } from './surfaces';

const KEY = '@live_sesion';

let plans: MySessionPlan[] = [];
let loaded = false;
/** Lo último pintado: no se repinta (ni se repone la notificación) si no cambia. */
// `undefined` al arrancar: la primera vez se quita lo que quedara de antes.
let lastShown: string | null | undefined = undefined;

export async function loadSesionLive(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const saved = raw ? (JSON.parse(raw) as MySessionPlan[]) : null;
    if (Array.isArray(saved)) plans = saved;
  } catch (e) {
    logger.warn('[sesión] no se ha podido leer', e);
  }
}

/** Recalcula y pinta (o quita). */
export function refreshSesionLive(now: number = Date.now()): void {
  const a = activePlan(plans, now);
  const u = a
    ? sesionLiveUpdate(a.plan, a.phase, { tint: ComunicaColors.accent }, now)
    : null;
  if (!u) {
    if (lastShown !== null) endLiveSurface('sesion');
    lastShown = null;
    return;
  }
  const p = u.props as { mode: string; nowClock: string; nextAt: number };
  const sig = `${a!.plan.id}|${a!.plan.title}|${p.mode}|${p.nowClock}|${p.nextAt}`;
  if (sig === lastShown) return;
  lastShown = sig;
  showLiveSurface('sesion', u);
  // Android: la fija programada (el horario entero) sobra con la de verdad.
  if (p.mode === 'live') dismissSesionSticky();
}

/** Las sesiones de quien ha entrado, tal como llegan del servidor. */
export function setSesionPlans(next: readonly MySessionPlan[]): void {
  plans = next.map((p) => {
    // Lo leído en el móvil gana (aún puede estar subiendo).
    const local = plans.find((x) => x.id === p.id);
    return local?.readAt && !p.readAt ? { ...p, readAt: local.readAt } : p;
  });
  loaded = true;
  AsyncStorage.setItem(KEY, JSON.stringify(plans)).catch(() => {});
  refreshSesionLive();
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void syncSesionNotices(sesionNoticesFor(plans, Date.now(), Platform.OS));
  }
}

/** «Ya la he leído»: fuera el «sin leer» ya. */
export function markSesionLocallyRead(planId: string, readAt: string): void {
  if (!plans.some((p) => p.id === planId && !p.readAt)) return;
  plans = plans.map((p) => (p.id === planId ? { ...p, readAt } : p));
  AsyncStorage.setItem(KEY, JSON.stringify(plans)).catch(() => {});
  refreshSesionLive();
}

/** Salir del área: nada de la sesión de esta persona se queda. */
export function clearSesionLive(): void {
  plans = [];
  lastShown = null;
  AsyncStorage.removeItem(KEY).catch(() => {});
  endLiveSurface('sesion');
  void syncSesionNotices([]);
}
