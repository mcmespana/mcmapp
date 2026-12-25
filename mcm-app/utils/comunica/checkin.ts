// utils/comunica/checkin.ts
//
// El check-in de un evento que se gestiona (plan 18), sin React: lo que llega
// del servidor, lo que está en la cola del móvil y cómo se ve la lista.
//
//   · El estado de cada inscripción es la ÚLTIMA versión que se conoce: lo
//     del servidor (detalle + sondeo, mezclado por `updatedAt`) y, ENCIMA, lo
//     que aún está en la cola del móvil. Así lo marcado se ve al momento, sin
//     cobertura también, y el sondeo no lo pisa mientras no sube.
//   · Marcar va a la cola por TANDAS (`checkin:<evento>:<tanda>`): una tanda
//     es un POST con todas sus inscripciones. Volver a marcar a alguien lo
//     saca de las tandas que aún no han subido, para que el orden de subida
//     no pueda resucitar lo de antes.
//   · La nota va aparte, una por inscripción (`checkin-note:<evento>:<id>`):
//     gana la última.
//   · La habitación, por tandas como la llegada
//     (`checkin-room:<evento>:<tanda>`): un POST pone la misma habitación (o
//     ninguna) a varios. Volver a moverlos los saca de las tandas de antes.
//   · El cobro en la puerta, una entrada por inscripción
//     (`checkin-pay:<evento>:<id>`): gana la última. «Llega» a quien debe algo
//     pone dos entradas (la llegada y el cobro): tocan columnas distintas en el
//     servidor, así que el orden en que suban no importa.
//   · Agrupa y filtra, pero no recalcula: curso, papel, delegación, grupo y lo
//     que se debe vienen del servidor.

import type {
  CheckinBody,
  DoorPay,
  PayBody,
  RoomBody,
  CheckinState,
  CheckinTarget,
  ManagedEventDetail,
  ManagedEventSummary,
  ManagedRegistration,
  ManagedRoom,
} from '@/services/comunica/contract';
import { MANAGED_NOTE_MAX } from '@/services/comunica/contract';
import type { OutboxEntry } from '@/services/comunica/outbox';
import { NOT_GOING_LABEL } from './activityGroups';
import { addDays, madridTime } from './madrid';
import { nameKey } from './nameKey';
import { roomHeading, sortRooms } from './rooms';
import { levelOrder, levelSectionKey } from './schoolLevels';
import { fold } from './search';

// ── La cola ─────────────────────────────────────────────────────────────────

export const CHECKIN_KIND = 'checkin';
export const CHECKIN_NOTE_KIND = 'checkin-note';
export const CHECKIN_ROOM_KIND = 'checkin-room';
export const CHECKIN_PAY_KIND = 'checkin-pay';
const KINDS = [
  CHECKIN_KIND,
  CHECKIN_NOTE_KIND,
  CHECKIN_ROOM_KIND,
  CHECKIN_PAY_KIND,
];

export const checkinQueueKey = (eventId: string, batch: string) =>
  `checkin:${eventId}:${batch}`;
export const noteQueueKey = (eventId: string, registrationId: string) =>
  `checkin-note:${eventId}:${registrationId}`;
export const roomQueueKey = (eventId: string, batch: string) =>
  `checkin-room:${eventId}:${batch}`;
export const payQueueKey = (eventId: string, registrationId: string) =>
  `checkin-pay:${eventId}:${registrationId}`;

/** Lo que va en la cola: el cuerpo del POST tal cual, siempre con su hora. */
export type CheckinPayload = Required<CheckinBody>;
export interface NotePayload {
  registrationId: string;
  note: string;
}
/** La habitación: el cuerpo del POST tal cual (`null` = sin habitación). */
export type RoomPayload = RoomBody;
/** El cobro en la puerta: el cuerpo del POST (sin `arrive`: la llegada va en su tanda). */
export type PayPayload = Pick<PayBody, 'registrationId' | 'pay' | 'amount'>;

/** Lo cobrado en la puerta, como se pinta. */
export interface DoorState {
  pay: DoorPay;
  amount?: number;
  by?: string;
}

const isMine = (e: OutboxEntry, eventId: string) => e.meta.eventId === eventId;
/** Lo que el servidor rechazó (403, validación): no se reintenta solo ni se pinta como hecho. */
export const isRejected = (e: OutboxEntry) =>
  e.status === 'failed' && e.error?.auto === false;
const live = (e: OutboxEntry) => e.status !== 'applied' && !isRejected(e);

type Batch = { registrationIds: string[] };

/** Las tandas de este evento que aún no han subido (en el orden de la cola). */
export function queuedCheckins<P extends Batch = CheckinPayload>(
  entries: readonly OutboxEntry[],
  eventId: string,
  kind: string = CHECKIN_KIND,
): OutboxEntry<P>[] {
  return entries.filter(
    (e) => e.kind === kind && isMine(e, eventId) && e.status !== 'applied',
  ) as OutboxEntry<P>[];
}

/**
 * Lo que hay que hacer en la cola para marcar `ids` (o cambiarles la
 * habitación, con `kind`): sacarlos de las tandas de ese tipo que aún no han
 * subido (las que se quedan vacías, fuera) y añadir la tanda nueva al final.
 */
export function planCheckin<P extends Batch = CheckinPayload>(
  entries: readonly OutboxEntry[],
  eventId: string,
  ids: readonly string[],
  kind: string = CHECKIN_KIND,
): {
  update: { key: string; payload: P }[];
  remove: string[];
} {
  const wanted = new Set(ids);
  const update: { key: string; payload: P }[] = [];
  const remove: string[] = [];
  for (const e of queuedCheckins<P>(entries, eventId, kind)) {
    const rest = e.payload.registrationIds.filter((id) => !wanted.has(id));
    if (rest.length === e.payload.registrationIds.length) continue;
    if (rest.length === 0) remove.push(e.key);
    else
      update.push({
        key: e.key,
        payload: { ...e.payload, registrationIds: rest },
      });
  }
  return { update, remove };
}

/** Lo pendiente de una inscripción en la cola del móvil. */
export interface PendingChange {
  to?: CheckinTarget;
  at?: string;
  note?: string;
  /** La habitación que espera para subir (`null` = quitarla). */
  room?: string | null;
  /** El cobro que espera para subir (`null` = quitarlo). */
  door?: DoorState | null;
}

/**
 * Lo que la cola tiene de cada inscripción de este evento (lo último gana).
 * Lo rechazado no cuenta: no es verdad en el servidor.
 */
export function pendingByRegistration(
  entries: readonly OutboxEntry[],
  eventId: string,
): Map<string, PendingChange> {
  const out = new Map<string, PendingChange>();
  for (const e of entries) {
    if (!isMine(e, eventId) || !live(e)) continue;
    if (e.kind === CHECKIN_KIND) {
      const p = e.payload as CheckinPayload;
      for (const id of p.registrationIds) {
        out.set(id, { ...out.get(id), to: p.to, at: p.at });
      }
    } else if (e.kind === CHECKIN_NOTE_KIND) {
      const p = e.payload as NotePayload;
      out.set(p.registrationId, { ...out.get(p.registrationId), note: p.note });
    } else if (e.kind === CHECKIN_ROOM_KIND) {
      const p = e.payload as RoomPayload;
      for (const id of p.registrationIds) {
        out.set(id, { ...out.get(id), room: p.roomId });
      }
    } else if (e.kind === CHECKIN_PAY_KIND) {
      const p = e.payload as PayPayload;
      out.set(p.registrationId, {
        ...out.get(p.registrationId),
        door: p.pay
          ? {
              pay: p.pay,
              ...(p.amount !== undefined ? { amount: p.amount } : {}),
            }
          : null,
      });
    }
  }
  return out;
}

/** Lo de este evento que el servidor ha rechazado (para el aviso y «Descartar»). */
export const rejectedEntries = (
  entries: readonly OutboxEntry[],
  eventId: string,
) =>
  entries.filter(
    (e) => isMine(e, eventId) && KINDS.includes(e.kind) && isRejected(e),
  );

/** Cuántas personas de este evento tienen cambios esperando para subir (marcas, notas y habitaciones). */
export function unsentCount(
  entries: readonly OutboxEntry[],
  eventId: string,
): number {
  return pendingByRegistration(entries, eventId).size;
}

// ── Lo del servidor ─────────────────────────────────────────────────────────

const t = (iso: string) => Date.parse(iso) || 0;

/**
 * Mezcla lo que llega (sondeo o respuesta de una escritura) con lo que se
 * tenía: por inscripción, gana lo más reciente (`updatedAt`); a igual hora, lo
 * que llega. El sondeo repite filas (margen de 15 s): no pasa nada.
 */
export function mergeCheckins(
  base: readonly CheckinState[],
  incoming: readonly CheckinState[],
): CheckinState[] {
  const byId = new Map(base.map((c) => [c.registrationId, c]));
  for (const c of incoming) {
    const prev = byId.get(c.registrationId);
    if (!prev || t(c.updatedAt) >= t(prev.updatedAt)) {
      byId.set(c.registrationId, c);
    }
  }
  return [...byId.values()];
}

/** El detalle con lo nuevo mezclado y, si llega, el `since` siguiente. */
export function withCheckins(
  detail: ManagedEventDetail,
  incoming: readonly CheckinState[],
  since?: string,
): ManagedEventDetail {
  const checkins = mergeCheckins(detail.checkins, incoming);
  const nextSince = since && t(since) >= t(detail.since) ? since : detail.since;
  return { ...detail, checkins, since: nextSince };
}

// ── Cómo se ve ──────────────────────────────────────────────────────────────

export type CheckinStatus = 'in' | 'absent' | 'pending';

export interface Effective {
  status: CheckinStatus;
  arrivedAt?: string;
  arrivedBy?: string;
  note?: string;
  noteBy?: string;
  roomId?: string;
  /** Lo cobrado en la puerta (o «entra sin pagar»). */
  door?: DoorState;
  /** Hay algo de esta persona en la cola del móvil. */
  queued: boolean;
}

export const statusOf = (
  c: Pick<CheckinState, 'arrivedAt' | 'absent'> | undefined,
): CheckinStatus => (c?.arrivedAt ? 'in' : c?.absent ? 'absent' : 'pending');

/**
 * El estado que se pinta de cada inscripción: el del servidor y, encima, lo
 * de la cola. `me` = cómo firma quien marca en este móvil.
 */
export function effectiveCheckins(
  detail: Pick<ManagedEventDetail, 'registrations' | 'checkins'>,
  pending: ReadonlyMap<string, PendingChange>,
  me?: string,
): Map<string, Effective> {
  const server = new Map(detail.checkins.map((c) => [c.registrationId, c]));
  const out = new Map<string, Effective>();
  for (const r of detail.registrations) {
    const id = r.registrationId;
    const s = server.get(id);
    const p = pending.get(id);
    const status: CheckinStatus = p?.to
      ? p.to === 'in'
        ? 'in'
        : p.to
      : statusOf(s);
    const arrivedAt =
      status !== 'in' ? undefined : p?.to === 'in' ? p.at : s?.arrivedAt;
    const arrivedBy =
      status !== 'in' ? undefined : p?.to === 'in' ? me : s?.arrivedBy;
    const note = p && p.note !== undefined ? p.note || undefined : s?.note;
    const roomId =
      p && p.room !== undefined ? (p.room ?? undefined) : s?.roomId;
    const door: DoorState | undefined =
      p && p.door !== undefined
        ? (p.door ?? undefined)
        : s?.door
          ? {
              pay: s.door.pay,
              ...(s.door.amount !== undefined ? { amount: s.door.amount } : {}),
              ...(s.door.by ? { by: s.door.by } : {}),
            }
          : undefined;
    out.set(id, {
      status,
      ...(arrivedAt ? { arrivedAt } : {}),
      ...(arrivedBy ? { arrivedBy } : {}),
      ...(note ? { note } : {}),
      ...(note && !(p && p.note !== undefined) && s?.noteBy
        ? { noteBy: s.noteBy }
        : note && p?.note && me
          ? { noteBy: me }
          : {}),
      ...(roomId ? { roomId } : {}),
      ...(door ? { door } : {}),
      queued: !!p,
    });
  }
  return out;
}

export interface CheckinStats {
  /** Inscripciones activas (sin las canceladas). */
  total: number;
  arrived: number;
  absent: number;
  /** Faltan: ni han llegado ni se sabe que no vienen. */
  pending: number;
  withNote: number;
}

export function checkinStats(
  registrations: readonly ManagedRegistration[],
  eff: ReadonlyMap<string, Effective>,
): CheckinStats {
  const s: CheckinStats = {
    total: 0,
    arrived: 0,
    absent: 0,
    pending: 0,
    withNote: 0,
  };
  for (const r of registrations) {
    if (r.registrationStatus) continue;
    const e = eff.get(r.registrationId);
    s.total += 1;
    if (e?.status === 'in') s.arrived += 1;
    else if (e?.status === 'absent') s.absent += 1;
    else s.pending += 1;
    if (e?.note) s.withNote += 1;
  }
  return s;
}

/** «87 / 120 han llegado»: el número, la frase y el % de la barra (0-1). */
export function arrivedHeadline(s: Pick<CheckinStats, 'arrived' | 'total'>) {
  return {
    figure: `${s.arrived} / ${s.total}`,
    text: s.arrived === 1 && s.total === 1 ? 'ha llegado' : 'han llegado',
    ratio: s.total > 0 ? Math.min(1, s.arrived / s.total) : 0,
  };
}

/** «12 faltan · 3 no vienen». */
export function restLine(s: Pick<CheckinStats, 'pending' | 'absent'>) {
  return [
    s.pending > 0
      ? `${s.pending} ${s.pending === 1 ? 'falta' : 'faltan'}`
      : null,
    s.absent > 0
      ? `${s.absent} ${s.absent === 1 ? 'no viene' : 'no vienen'}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

// ── El cobro ────────────────────────────────────────────────────────────────

const cents = (n: number) => Math.round(n * 100) / 100;

/** «15 €», «12,50 €». */
export const euros = (n: number) =>
  `${cents(n).toLocaleString('es-ES', {
    minimumFractionDigits: Number.isInteger(cents(n)) ? 0 : 2,
    maximumFractionDigits: 2,
  })} €`;

/**
 * Lo que tiene que pagar antes de lo de la puerta: lo pendiente en el CRM y,
 * si en el CRM no tiene nada que pagar, el precio en la puerta del evento.
 * Quien ya lo tiene todo pagado en el CRM no debe nada aunque haya precio.
 */
export function owedOf(
  reg: Pick<ManagedRegistration, 'pay'>,
  doorPrice: number | null | undefined,
): number {
  if (reg.pay && reg.pay.due > 0) {
    return Math.max(0, cents(reg.pay.due - reg.pay.paid));
  }
  return doorPrice && doorPrice > 0 ? doorPrice : 0;
}

/**
 * Cómo está de pago, para la fila:
 *   · `door`: ha pagado en la puerta (Bizum o efectivo).
 *   · `unpaid`: debe y ya ha llegado (o se marcó «entra sin pagar»): ROJO.
 *   · `owes`: debe y aún no ha llegado: aviso suave.
 *   · `none`: no debe nada.
 */
export type PayLook =
  | { kind: 'none' }
  | { kind: 'door'; pay: 'bizum' | 'cash' | 'card'; amount?: number }
  | { kind: 'owes' | 'unpaid'; amount: number };

export function payLook(
  reg: Pick<ManagedRegistration, 'pay'>,
  eff: Pick<Effective, 'status' | 'door'> | undefined,
  doorPrice: number | null | undefined,
): PayLook {
  const door = eff?.door;
  if (door && door.pay !== 'unpaid') {
    return {
      kind: 'door',
      pay: door.pay,
      ...(door.amount !== undefined ? { amount: door.amount } : {}),
    };
  }
  const owed = owedOf(reg, doorPrice);
  if (owed <= 0) return { kind: 'none' };
  return {
    kind: door?.pay === 'unpaid' || eff?.status === 'in' ? 'unpaid' : 'owes',
    amount: owed,
  };
}

/** ¿Hay que preguntar cómo paga al marcar «Llega»? */
export const asksPayment = (look: PayLook) =>
  look.kind === 'owes' || look.kind === 'unpaid';

export const DOOR_PAY_LABEL: Record<DoorPay, string> = {
  bizum: 'Bizum',
  cash: 'Efectivo',
  card: 'Tarjeta',
  unpaid: 'Sin pagar',
};

/** Lo cobrado en la puerta y cuántos deben (entre los que van). */
export interface DoorTotals {
  cash: number;
  bizum: number;
  /** Con datáfono. */
  card: number;
  /** Cuántos han pagado en la puerta. */
  paidCount: number;
  /** Han llegado sin pagar lo que deben. */
  unpaidCount: number;
  /** Deben y aún no han llegado (sin los que no vienen). */
  owesCount: number;
}

export function doorTotals(rows: readonly CheckinRowModel[]): DoorTotals {
  const s: DoorTotals = {
    cash: 0,
    bizum: 0,
    card: 0,
    paidCount: 0,
    unpaidCount: 0,
    owesCount: 0,
  };
  for (const r of rows) {
    if (r.out) continue;
    if (r.pay.kind === 'door') {
      s.paidCount += 1;
      const k = r.pay.pay;
      s[k] = cents(s[k] + (r.pay.amount ?? 0));
    } else if (r.pay.kind !== 'none') {
      // Por su llegada y no por el color de la fila: al deshacer la llegada
      // de quien «entra sin pagar», la marca se queda pero ya no ha entrado.
      if (r.eff.status === 'in') s.unpaidCount += 1;
      else if (r.eff.status === 'pending') s.owesCount += 1;
    }
  }
  return s;
}

/** «Cobrado: 120 € en efectivo · 45 € por Bizum · 2 sin pagar». */
export function doorLine(s: DoorTotals): string {
  return [
    s.cash > 0 ? `${euros(s.cash)} en efectivo` : null,
    s.bizum > 0 ? `${euros(s.bizum)} por Bizum` : null,
    s.card > 0 ? `${euros(s.card)} con tarjeta` : null,
    s.unpaidCount > 0
      ? `${s.unpaidCount} ${s.unpaidCount === 1 ? 'ha entrado' : 'han entrado'} sin pagar`
      : null,
    s.owesCount > 0
      ? `${s.owesCount} ${s.owesCount === 1 ? 'debe' : 'deben'} y no ${s.owesCount === 1 ? 'ha' : 'han'} llegado`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

// ── Filtros, buscador y grupos ──────────────────────────────────────────────

/** Los chips pegados: cómo está su llegada. Lo demás va en la hoja «Filtros». */
export const CHECKIN_FILTERS = ['all', 'pending', 'in', 'absent'] as const;
export type CheckinFilter = (typeof CHECKIN_FILTERS)[number];

export const FILTER_LABEL: Record<CheckinFilter, string> = {
  all: 'Todos',
  pending: 'Faltan',
  in: 'Están',
  absent: 'No vienen',
};

/**
 * Lo que se afina en la hoja «Filtros» (encima de los chips): con nota, con
 * o sin habitación, un papel o una delegación (`''` = sin delegación).
 */
export interface CheckinRefine {
  note?: boolean;
  /** `owes` = deben (lleguen o no); `door` = han pagado en la puerta. */
  pay?: 'owes' | 'door';
  room?: 'with' | 'without';
  role?: ManagedRegistration['role'];
  delegation?: string;
}

/** Cuántos filtros de la hoja están puestos (el número del botón). */
export const refineCount = (f: CheckinRefine) =>
  (f.note ? 1 : 0) +
  (f.pay ? 1 : 0) +
  (f.room ? 1 : 0) +
  (f.role ? 1 : 0) +
  (f.delegation !== undefined ? 1 : 0);

const refines = (r: CheckinRowModel, f: CheckinRefine) =>
  (!f.note || !!r.eff.note) &&
  (!f.pay ||
    (f.pay === 'door'
      ? r.pay.kind === 'door'
      : r.pay.kind === 'owes' || r.pay.kind === 'unpaid')) &&
  (!f.room || (f.room === 'with') === !!r.room) &&
  (!f.role || r.reg.role === f.role) &&
  (f.delegation === undefined || (r.reg.delegation?.id ?? '') === f.delegation);

export interface RefineOption<K extends string = string> {
  key: K;
  label: string;
  count: number;
}

/**
 * Lo que se puede elegir en la hoja, con cuántos hay (inscripciones activas):
 * solo los papeles y delegaciones que aparecen (la dueña primero; sin
 * delegación, al final).
 */
export function refineOptions(
  rows: readonly CheckinRowModel[],
  event?: Pick<ManagedEventSummary, 'delegation'>,
): {
  note: number;
  withRoom: number;
  withoutRoom: number;
  /** Deben (lleguen o no) y han pagado en la puerta. */
  owes: number;
  paidAtDoor: number;
  roles: RefineOption<ManagedRegistration['role']>[];
  delegations: RefineOption[];
} {
  const active = rows.filter((r) => !r.out);
  const roles = (['participant', 'monitor', 'team'] as const)
    .map((key) => ({
      key,
      label: ROLE_SECTION[key],
      count: active.filter((r) => r.reg.role === key).length,
    }))
    .filter((o) => o.count > 0);
  const by = new Map<string, RefineOption>();
  for (const r of active) {
    const k = r.reg.delegation?.id ?? '';
    const o = by.get(k) ?? {
      key: k,
      label: r.reg.delegation?.name ?? 'Sin delegación',
      count: 0,
    };
    o.count += 1;
    by.set(k, o);
  }
  const owner = event?.delegation.id;
  const delegations = [...by.values()].sort((a, b) =>
    a.key === owner
      ? -1
      : b.key === owner
        ? 1
        : !a.key
          ? 1
          : !b.key
            ? -1
            : a.label.localeCompare(b.label, 'es', { sensitivity: 'base' }),
  );
  return {
    note: rows.filter((r) => r.eff.note).length,
    withRoom: active.filter((r) => r.room).length,
    withoutRoom: active.filter((r) => !r.room).length,
    owes: active.filter((r) => r.pay.kind === 'owes' || r.pay.kind === 'unpaid')
      .length,
    paidAtDoor: active.filter((r) => r.pay.kind === 'door').length,
    roles,
    delegations,
  };
}

export const GROUP_BYS = [
  'delegationCourse',
  'course',
  'delegationGroup',
  'group',
  'name',
  'age',
  'delegation',
  'role',
  'room',
] as const;
export type CheckinGroupBy = (typeof GROUP_BYS)[number];

export const GROUP_BY_LABEL: Record<CheckinGroupBy, string> = {
  delegationCourse: 'Delegación y curso',
  delegationGroup: 'Delegación y grupo',
  name: 'Todos juntos',
  group: 'Grupo',
  age: 'Edad',
  delegation: 'Delegación',
  course: 'Curso',
  role: 'Papel',
  room: 'Habitación',
};

/**
 * Solo lo que separa algo: por habitación si el evento tiene habitaciones, por
 * grupo si alguien tiene grupo y por edad si se sabe la de alguien.
 */
export const groupBysFor = (
  rooms: readonly ManagedRoom[],
  registrations: readonly Pick<ManagedRegistration, 'group' | 'age'>[] = [],
): CheckinGroupBy[] =>
  GROUP_BYS.filter(
    (g) =>
      (g !== 'room' || rooms.length > 0) &&
      ((g !== 'group' && g !== 'delegationGroup') ||
        registrations.some((r) => r.group)) &&
      (g !== 'age' || registrations.some((r) => r.age !== undefined)),
  );

/**
 * Cómo se agrupa al abrir (20/12/2026, el propietario): por delegación y,
 * dentro, por curso, por apellido. Lo demás se elige en «Filtros».
 */
export const DEFAULT_GROUP_BY: CheckinGroupBy = 'delegationCourse';

export const ROLE_LABEL = {
  participant: 'Participante',
  monitor: 'Monitor/a',
  team: 'Equipo',
} as const;

const ROLE_SECTION = {
  participant: 'Participantes',
  monitor: 'Monitores',
  team: 'Equipo',
} as const;

export interface CheckinRowModel {
  id: string;
  reg: ManagedRegistration;
  eff: Effective;
  room: ManagedRoom | null;
  /** «Monitor/a · 1 ESO · Villaclara». */
  line: string;
  /** Cómo está de pago (CRM + puerta). */
  pay: PayLook;
  /** Lo que mira el buscador, ya sin acentos. */
  haystack: string;
  sortKey: string;
  /** Cancelada: sale aparte y no se marca. */
  out: boolean;
  /** «Cancelada»… (solo las que no van). */
  outLabel?: string;
}

/** La hora de llegada como se lee en la fila: «10:32». */
export const arrivedTime = (iso?: string) => (iso ? madridTime(iso) : '');

export { roomHeading, roomShort } from './rooms';

export function checkinRows(
  detail: Pick<ManagedEventDetail, 'registrations' | 'rooms'> & {
    doorPrice?: number | null;
  },
  eff: ReadonlyMap<string, Effective>,
): CheckinRowModel[] {
  const rooms = new Map(detail.rooms.map((r) => [r.id, r]));
  return detail.registrations.map((reg) => {
    const e = eff.get(reg.registrationId) ?? {
      status: 'pending' as const,
      queued: false,
    };
    const room = (e.roomId && rooms.get(e.roomId)) || null;
    const line = [
      reg.external ? 'De fuera' : null,
      reg.role !== 'participant' ? ROLE_LABEL[reg.role] : null,
      reg.schoolLevel?.label ?? null,
      reg.group ? groupLabel(reg.group) : null,
      reg.delegation?.name ?? null,
    ]
      .filter(Boolean)
      .join(' · ');
    return {
      id: reg.registrationId,
      reg,
      eff: e,
      room,
      line,
      pay: payLook(reg, e, detail.doorPrice),
      haystack: fold(
        [
          reg.firstName,
          reg.lastName,
          reg.schoolLevel?.label,
          reg.delegation?.name,
          reg.group?.name,
          reg.group?.code,
          ROLE_LABEL[reg.role],
          reg.external ? 'de fuera externo' : null,
          room ? `hab ${room.code} habitacion ${room.code}` : null,
          e.note,
        ]
          .filter(Boolean)
          .join(' '),
      ),
      sortKey: nameKey(reg.lastName, reg.firstName),
      out: !!reg.registrationStatus,
      ...(reg.registrationStatus
        ? { outLabel: NOT_GOING_LABEL[reg.registrationStatus] }
        : {}),
    };
  });
}

/** «Nefeli (C6)» o solo el nombre. */
export const groupLabel = (g: { name: string; code: string | null }) =>
  g.code && g.code !== g.name ? `${g.name} (${g.code})` : g.name;

/** Busca por trozos y sin tildes: «lu gar» encuentra a «Lucía García». */
export function matchesQuery(haystack: string, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return words.every((w) => haystack.includes(w));
}

const passes = (r: CheckinRowModel, f: CheckinFilter) =>
  f === 'all' || (!r.out && f === r.eff.status);

/**
 * Los chips, con cuántos hay en cada uno dentro de lo que deja la hoja
 * «Filtros» (las canceladas no cuentan).
 */
export function filterChips(
  rows: readonly CheckinRowModel[],
  refine: CheckinRefine = {},
): { key: CheckinFilter; label: string; count: number }[] {
  const active = rows.filter((r) => !r.out && refines(r, refine));
  return CHECKIN_FILTERS.map((key) => ({
    key,
    label: FILTER_LABEL[key],
    count: active.filter((r) => passes(r, key)).length,
  }));
}

export interface CheckinSection {
  key: string;
  title: string;
  count: number;
  /** Las que no van: apagadas y sin botón. */
  out?: boolean;
  rows: CheckinRowModel[];
}

const bySort = (a: CheckinRowModel, b: CheckinRowModel) =>
  a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0;
/** Los más jóvenes primero (sin edad, detrás) y, a igual edad, por nombre. */
const byAge = (a: CheckinRowModel, b: CheckinRowModel) =>
  (a.reg.age ?? Infinity) - (b.reg.age ?? Infinity) || bySort(a, b);

type Part = { key: string; title: string; list: CheckinRowModel[] };

/** Por curso (por apellido dentro); monitores y equipo, al final. */
function courseParts(going: readonly CheckinRowModel[]): Part[] {
  const kids = going.filter((r) => r.reg.role === 'participant');
  const by = new Map<string, CheckinRowModel[]>();
  [...kids]
    .sort(
      (a, b) =>
        levelOrder(a.reg.schoolLevel) - levelOrder(b.reg.schoolLevel) ||
        bySort(a, b),
    )
    .forEach((r) => {
      const k = levelSectionKey(r.reg.schoolLevel);
      by.set(k, [...(by.get(k) ?? []), r]);
    });
  const parts: Part[] = [...by].map(([k, list]) => ({
    key: `c:${k}`,
    title: list[0].reg.schoolLevel?.label ?? 'Sin curso',
    list,
  }));
  parts.push({
    key: 'c:monitors',
    title: 'Monitores y equipo',
    list: going.filter((r) => r.reg.role !== 'participant'),
  });
  return parts;
}

/**
 * Cada grupo junto; los grupos, de los más jóvenes (edad media) a los
 * mayores, y «Sin grupo» al final. Dentro, por edad y apellido.
 */
function groupParts(going: readonly CheckinRowModel[]): Part[] {
  const by = new Map<
    string,
    { title: string; list: CheckinRowModel[]; ages: number[] }
  >();
  for (const r of going) {
    const g = r.reg.group;
    const k = g?.id ?? '';
    const e = by.get(k) ?? {
      title: g ? groupLabel(g) : 'Sin grupo',
      list: [],
      ages: [],
    };
    e.list.push(r);
    if (r.reg.age !== undefined) e.ages.push(r.reg.age);
    by.set(k, e);
  }
  const avg = (a: number[]) =>
    a.length ? a.reduce((x, y) => x + y, 0) / a.length : Infinity;
  return [...by.entries()]
    .sort(([ka, a], [kb, b]) =>
      !ka
        ? 1
        : !kb
          ? -1
          : avg(a.ages) - avg(b.ages) ||
            a.title.localeCompare(b.title, 'es', { sensitivity: 'base' }),
    )
    .map(([k, g]) => ({
      key: `g:${k || 'none'}`,
      title: g.title,
      list: [...g.list].sort(byAge),
    }));
}

/** Las delegaciones, la que más gente lleva arriba; «Sin delegación», al final. */
function delegationParts(
  going: readonly CheckinRowModel[],
  owner?: string,
): Part[] {
  const by = new Map<string, Part>();
  for (const r of going) {
    const d = r.reg.delegation;
    const k = d?.id ?? '';
    const g = by.get(k) ?? {
      key: `d:${k || 'none'}`,
      title: d?.name ?? 'Sin delegación',
      list: [],
    };
    g.list.push(r);
    by.set(k, g);
  }
  return [...by.entries()]
    .sort(([ka, a], [kb, b]) =>
      !ka
        ? 1
        : !kb
          ? -1
          : b.list.length - a.list.length ||
            (ka === owner ? -1 : kb === owner ? 1 : 0) ||
            a.title.localeCompare(b.title, 'es', { sensitivity: 'base' }),
    )
    .map(([, g]) => g);
}

/**
 * Las secciones de la lista: lo que pasa el chip, la hoja «Filtros» y el
 * buscador, agrupado. Las inscripciones canceladas, al final y aparte («No
 * van»), solo con «Todos».
 */
export function checkinSections(
  rows: readonly CheckinRowModel[],
  {
    filter = 'all',
    query = '',
    groupBy = 'name',
    event,
    rooms = [],
    refine = {},
  }: {
    filter?: CheckinFilter;
    refine?: CheckinRefine;
    query?: string;
    groupBy?: CheckinGroupBy;
    event?: Pick<ManagedEventSummary, 'delegation'>;
    rooms?: readonly ManagedRoom[];
  },
): CheckinSection[] {
  const shown = rows.filter(
    (r) =>
      passes(r, filter) &&
      refines(r, refine) &&
      matchesQuery(r.haystack, query),
  );
  const allGoing = shown.filter((r) => !r.out).sort(bySort);
  // Las personas de fuera (papel «Externo» en el CRM), en su propia sección al final, para verlas claras (20/12/2026). Por
  // habitación no: ahí cuenta dónde duermen.
  const apart = groupBy !== 'room';
  const external = apart ? allGoing.filter((r) => r.reg.external) : [];
  const going = apart ? allGoing.filter((r) => !r.reg.external) : allGoing;
  const gone = shown.filter((r) => r.out).sort(bySort);
  const sections: CheckinSection[] = [];
  const push = (key: string, title: string, list: CheckinRowModel[]) => {
    if (list.length > 0) {
      sections.push({ key, title, count: list.length, rows: list });
    }
  };

  if (groupBy === 'name') {
    push('all', 'Inscritos', going);
  } else if (groupBy === 'delegation') {
    for (const p of delegationParts(going, event?.delegation.id)) {
      push(p.key, p.title, p.list);
    }
  } else if (groupBy === 'course' || groupBy === 'group') {
    const parts = groupBy === 'course' ? courseParts(going) : groupParts(going);
    for (const p of parts) push(p.key, p.title, p.list);
  } else if (groupBy === 'delegationCourse' || groupBy === 'delegationGroup') {
    // Cada delegación aparte (la más grande arriba) y, dentro, por curso o
    // por grupo. Con una sola delegación no se repite su nombre.
    const dels = delegationParts(going, event?.delegation.id);
    const many = dels.length > 1;
    for (const d of dels) {
      const parts =
        groupBy === 'delegationCourse'
          ? courseParts(d.list)
          : groupParts(d.list);
      for (const p of parts) {
        push(
          `${d.key}|${p.key}`,
          many ? `${d.title} · ${p.title}` : p.title,
          p.list,
        );
      }
    }
  } else if (groupBy === 'age') {
    const by = new Map<number, CheckinRowModel[]>();
    for (const r of going) {
      const k = r.reg.age ?? -1;
      by.set(k, [...(by.get(k) ?? []), r]);
    }
    [...by.keys()]
      .sort((a, b) => (a < 0 ? 1 : b < 0 ? -1 : a - b))
      .forEach((k) =>
        push(
          `a:${k}`,
          k < 0 ? 'Sin edad' : `${k} ${k === 1 ? 'año' : 'años'}`,
          by.get(k)!,
        ),
      );
  } else if (groupBy === 'role') {
    for (const role of ['participant', 'monitor', 'team'] as const) {
      push(
        `r:${role}`,
        ROLE_SECTION[role],
        going.filter((r) => r.reg.role === role),
      );
    }
  } else {
    const manyVenues = new Set(rooms.map((r) => r.venue)).size > 1;
    for (const room of sortRooms(rooms)) {
      push(
        `h:${room.id}`,
        roomHeading(room, manyVenues),
        going.filter((r) => r.room?.id === room.id),
      );
    }
    push(
      'h:none',
      'Sin habitación',
      going.filter((r) => !r.room),
    );
  }

  push('ext', 'De fuera', external);

  if (gone.length > 0 && filter === 'all') {
    sections.push({
      key: 'out',
      title: 'No van',
      count: gone.length,
      out: true,
      rows: gone,
    });
  }
  return sections;
}

/** Los que se ven y aún faltan (para «Seleccionar los que se ven»). */
export const pendingIn = (sections: readonly CheckinSection[]) =>
  sections
    .filter((s) => !s.out)
    .flatMap((s) => s.rows)
    .filter((r) => r.eff.status === 'pending')
    .map((r) => r.id);

// ── Notas ───────────────────────────────────────────────────────────────────

/** Como la limpia el servidor (y Comunica Tools): espacios de más fuera y hasta 300. */
export const cleanNote = (note: string) =>
  note.replace(/\s+/g, ' ').trim().slice(0, MANAGED_NOTE_MAX);

// ── La lista de eventos ─────────────────────────────────────────────────────

export interface ManagedBuckets {
  today: ManagedEventSummary[];
  upcoming: ManagedEventSummary[];
  past: ManagedEventSummary[];
}

/** Hoy (en marcha), próximos (el más cercano arriba) y pasados (el más reciente arriba). */
export function classifyManaged(
  events: readonly ManagedEventSummary[],
  today: string,
): ManagedBuckets {
  const out: ManagedBuckets = { today: [], upcoming: [], past: [] };
  for (const e of events) {
    if (e.startDate <= today && e.endDate >= today) out.today.push(e);
    else if (e.startDate > today) out.upcoming.push(e);
    else out.past.push(e);
  }
  const asc = (a: ManagedEventSummary, b: ManagedEventSummary) =>
    a.startDate < b.startDate
      ? -1
      : a.startDate > b.startDate
        ? 1
        : a.name.localeCompare(b.name, 'es');
  out.today.sort(asc);
  out.upcoming.sort(asc);
  out.past.sort((a, b) => -asc(a, b));
  return out;
}

/**
 * La entrada de «Eventos que gestionas» baja al final de la portada cuando ya no hay nada que hacer en la puerta: ninguno hoy ni
 * por venir, y el último acabó hace 2 días o más (decidido el 20/12/2026: el congreso ya pasó y seguía arriba del todo). Sin
 * eventos (lista que no llega), no baja: nunca se esconde la entrada.
 */
export function managedEntryLate(
  events: readonly ManagedEventSummary[],
  today: string,
): boolean {
  if (events.length === 0) return false;
  const b = classifyManaged(events, today);
  if (b.today.length > 0 || b.upcoming.length > 0) return false;
  const cutoff = addDays(today, -2);
  return b.past.every((e) => e.endDate <= cutoff);
}

/** «87/120 han llegado» en la lista de eventos. */
export const arrivedOf = (
  e: Pick<ManagedEventSummary, 'arrived' | 'registered'>,
) =>
  e.registered === 0
    ? 'Sin inscritos'
    : `${e.arrived}/${e.registered} ${e.arrived === 1 && e.registered === 1 ? 'ha llegado' : 'han llegado'}`;
