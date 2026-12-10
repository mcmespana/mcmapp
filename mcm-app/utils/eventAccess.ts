// utils/eventAccess.ts
//
// Eventos restringidos a los inscritos (PLAN_EVENTOS_RESTRINGIDOS, archivado).
// Lógica PURA: leer la regla de `activities/<id>/_meta.access` y decidir, con
// lo que se sabe (sesión de Comunica, respuesta del servidor, admin), en qué
// estado está la persona frente al evento y si el evento se ve.
//
// Espejo de la validación en `mcmpanel:src/lib/eventAccess.ts`. Contrato:
//
//   "access": { "mode": "open" | "notice" | "strict", "family": true, "message": "≤280" }
//
//   · `access` ausente (o no objeto) → `null`: exactamente como hoy.
//   · Sin `mode` o `mode: "open"` → abierto.
//   · Un `mode` DESCONOCIDO (texto que no es ninguno de los tres) → `notice`:
//     si alguien escribe mal el modo, el evento no se abre (más seguro cerrar).
//   · `family` ausente → `true` (cuentan los hijos inscritos).
//   · `message`: recortado y truncado a 280; vacío = sin mensaje.
//
// Qué eventos del CRM corresponden a cada evento de la app NO viaja aquí: se
// enlazan desde Comunica Tools y el middleware los resuelve
// (`GET /v1/me/event-access?events=<appEventId>`).

export type EventAccessMode = 'open' | 'notice' | 'strict';

export interface EventAccessRule {
  mode: EventAccessMode;
  /** ¿Cuentan los hijos inscritos? */
  family: boolean;
  /** Texto del panel para quien no está inscrito (texto plano). */
  message?: string;
}

export const EVENT_ACCESS_MESSAGE_MAX = 280;

const MODES: readonly EventAccessMode[] = ['open', 'notice', 'strict'];

/** Lee y valida `_meta.access`. `null` = sin regla (como hoy). */
export function parseEventAccess(raw: unknown): EventAccessRule | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;

  let mode: EventAccessMode;
  if (r.mode === undefined || r.mode === null || r.mode === '') {
    mode = 'open';
  } else if (
    typeof r.mode === 'string' &&
    (MODES as readonly string[]).includes(r.mode.trim())
  ) {
    mode = r.mode.trim() as EventAccessMode;
  } else {
    // Mal escrito: se cierra con aviso, nunca se abre.
    mode = 'notice';
  }

  const family = typeof r.family === 'boolean' ? r.family : true;

  const rule: EventAccessRule = { mode, family };
  if (typeof r.message === 'string') {
    const msg = r.message.trim().slice(0, EVENT_ACCESS_MESSAGE_MAX).trim();
    if (msg) rule.message = msg;
  }
  return rule;
}

/** ¿La regla restringe algo? (`notice` o `strict`). */
export const isRestricted = (
  rule: EventAccessRule | null | undefined,
): rule is EventAccessRule => !!rule && rule.mode !== 'open';

/** Lo que contesta el middleware para un evento de la app. */
export interface EventAccessAnswer {
  /** El evento tiene eventos del CRM enlazados (desde Comunica Tools). */
  linked: boolean;
  /** Quien ha entrado está inscrito. */
  self: boolean;
  /** Algún hijo suyo está inscrito. */
  child: boolean;
}

/** Concedido = `self || (family && child)`. Sin enlazar, nadie. */
export function isAnswerGranted(
  answer: EventAccessAnswer,
  family: boolean,
): boolean {
  if (!answer.linked) return false;
  return answer.self || (family && answer.child);
}

export type EventAccessState =
  /** Sin regla, `mode: open`, o admin de la app. */
  | 'open'
  /** El servidor (o la caché válida) dice que sí. */
  | 'granted'
  /** Hay (o habrá) sesión y la respuesta está en camino. */
  | 'checking'
  /** Sin sesión de Comunica. */
  | 'needs-comunica'
  /** Con sesión y el servidor dice que no (o el evento no está enlazado). */
  | 'not-enrolled'
  /** No se ha podido comprobar y no hay caché que valga. */
  | 'unavailable';

/** Lo que se sabe del servidor para un evento. */
export type RemoteEventAccess =
  | { kind: 'none' }
  | { kind: 'loading' }
  | { kind: 'answer'; answer: EventAccessAnswer }
  | { kind: 'error' };

export interface DecideEventAccessInput {
  rule: EventAccessRule | null | undefined;
  isAdmin: boolean;
  session: 'loading' | 'signedOut' | 'signedIn';
  remote: RemoteEventAccess;
}

export interface EventAccessDecision {
  state: EventAccessState;
  /** ¿Aparece el evento (pestaña, botón, banners, «Más»)? */
  visible: boolean;
  /** Se ve solo por ser admin de la app (la regla lo cerraría). */
  adminBypass: boolean;
}

/**
 * Decide el estado de acceso. Puro: se prueba sin React.
 *
 * - Modo `notice`: el evento se ve siempre; la puerta explica.
 * - Modo `strict`: solo se ve si `open` o `granted`.
 */
export function decideEventAccess(
  input: DecideEventAccessInput,
): EventAccessDecision {
  const { rule, isAdmin, session, remote } = input;
  if (!isRestricted(rule)) {
    return { state: 'open', visible: true, adminBypass: false };
  }
  if (isAdmin) return { state: 'open', visible: true, adminBypass: true };

  let state: EventAccessState;
  if (session === 'loading') state = 'checking';
  else if (session === 'signedOut') state = 'needs-comunica';
  else if (remote.kind === 'answer') {
    state = isAnswerGranted(remote.answer, rule.family)
      ? 'granted'
      : 'not-enrolled';
  } else if (remote.kind === 'error') state = 'unavailable';
  else state = 'checking';

  const visible = rule.mode === 'notice' || state === 'granted';
  return { state, visible, adminBypass: false };
}

/** El correo oculto de «Iniciar sesión con Apple»: nunca casa con una ficha. */
export const isApplePrivateRelay = (email: string | null | undefined) =>
  !!email && /@privaterelay\.appleid\.com$/i.test(email.trim());

/**
 * Rutas a las que se puede volver tras entrar en Comunica: solo pantallas de
 * evento (la pestaña del evento o la pila de «Más»). Nada externo.
 */
export function isSafeEventReturnTo(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  if (!v || v.length > 300) return false;
  if (/[\s\\]|\/\/|:/.test(v.split('?')[0])) return false;
  return /^\/visitapapa(\/|\?|$)/.test(v) || /^\/mas\/[^/?]/.test(v);
}
