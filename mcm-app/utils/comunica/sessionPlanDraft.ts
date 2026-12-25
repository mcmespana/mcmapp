// utils/comunica/sessionPlanDraft.ts
//
// El formulario «Preparar la sesión» (coordinación), sin React: el borrador,
// lo que le falta y el cuerpo que se manda (`SessionPlanWrite` sin
// `clientId`). Ver docs/funcionalidades/SESION_MONITORES.md.
//
//   · Una o varias PARTES: cada una para unos grupos (un atajo, «Todo el MIC»,
//     o grupos sueltos), con su actividad, su nota y hasta 4 documentos. Un
//     monitor recibe la suma de las partes de sus grupos: así a todo el MIC le
//     va un documento y a 4º de Primaria, además, otro.
//   · «Y también a…»: personas sueltas del equipo (un monitor de apoyo o de
//     refuerzo sin grupo, otra coordinadora, una misma con «A mí también»).
//     Les llega la sesión entera, con todas las partes.
//   · El aviso: ahora, la mañana de la sesión o la mañana de antes; normal o
//     con Live Activity. El texto sale de los predefinidos y se puede tocar.

import {
  PLAN_DOCS_MAX,
  PLAN_EXTRA_MAX,
  PLAN_MESSAGE_MAX,
  PLAN_NOTE_MAX,
  PLAN_PARTS_MAX,
  PLAN_TITLE_MAX,
  type PlanNotice,
  type ScheduleBody,
  type SessionPlanDetail,
  type SessionPlanWrite,
} from '@/services/comunica/contract';
import { addDays } from './madrid';
import {
  dayLabel,
  fillText,
  NOTICE_TEXTS,
  normalizeSchedule,
  oneLine,
  partLabelFor,
  scheduleProblem,
  type AudiencePreset,
} from './sessionPlans';

export type NoticeWhen = 'now' | 'day' | 'dayBefore';

export interface DocDraft {
  label: string;
  url: string;
}

export interface PartDraft {
  /** Id de la parte (se conserva al corregir). */
  id: string;
  /** El atajo elegido, o `null` si son grupos sueltos. */
  presetKey: string | null;
  groupIds: string[];
  title: string;
  note: string;
  docs: DocDraft[];
}

/** Una persona suelta («Y también a…»): el nombre y su línea, para pintarla sin volver a buscarla. */
export interface ExtraPerson {
  id: string;
  firstName: string;
  lastName: string;
  /** «Apoyo», «C2 · 4º EP», «Sin grupo asignado»… */
  detail: string;
}

export interface PlanDraft {
  date: string;
  title: string;
  scheduleId: string;
  schedule: ScheduleBody;
  parts: PartDraft[];
  extras: ExtraPerson[];
  when: NoticeWhen;
  style: PlanNotice['style'];
  message: string;
  morningReminder: boolean;
}

let partSeq = 0;
/** Un id corto para una parte nueva (`[A-Za-z0-9_-]{1,24}`). */
export function newPartId(): string {
  partSeq = (partSeq + 1) % 100_000;
  return `p${Date.now().toString(36)}${partSeq.toString(36)}`.slice(0, 24);
}

export function emptyPart(preset?: AudiencePreset | null): PartDraft {
  return {
    id: newPartId(),
    presetKey: preset?.key ?? null,
    groupIds: preset ? [...preset.groupIds] : [],
    title: '',
    note: '',
    docs: [],
  };
}

/** El borrador de una sesión nueva: el día propuesto y el horario por defecto. */
export function newDraft(input: {
  date: string;
  schedule: { id: string } & ScheduleBody;
  firstPreset: AudiencePreset | null;
  pick?: () => number;
}): PlanDraft {
  const style: PlanNotice['style'] = 'live';
  return {
    date: input.date,
    title: '',
    scheduleId: input.schedule.id,
    schedule: {
      name: input.schedule.name,
      liveFrom: input.schedule.liveFrom,
      items: input.schedule.items.map((i) => ({ ...i })),
    },
    parts: [emptyPart(input.firstPreset)],
    extras: [],
    when: 'now',
    style,
    message: pickText(style, input.pick),
    morningReminder: true,
  };
}

/**
 * Lo guardado es el texto ya relleno. Si salió de un predefinido, se vuelve a
 * él: así, al corregir el título o el día, el aviso no repite los de antes.
 */
function templateOf(
  d: Pick<SessionPlanDetail, 'date' | 'title' | 'notice'>,
): string {
  const { style, message } = d.notice;
  // «hoy», «mañana» y «el sábado 13», según el día en que se preparó.
  const days = [0, -1, -2].map((n) => dayLabel(d.date, addDays(d.date, n)));
  return (
    NOTICE_TEXTS[style].find((text) =>
      days.some((day) => fillText(text, oneLine(d.title), day) === message),
    ) ?? message
  );
}

/** Corregir una ya mandada (o programada): lo que tenía. */
export function draftFromDetail(
  d: Pick<
    SessionPlanDetail,
    'date' | 'title' | 'schedule' | 'parts' | 'notice' | 'morningReminder'
  > &
    Partial<Pick<SessionPlanDetail, 'readers'>>,
  presets: readonly AudiencePreset[],
): PlanDraft {
  const sig = (ids: readonly string[]) => [...ids].sort().join('|');
  return {
    date: d.date,
    title: d.title,
    scheduleId: '',
    schedule: d.schedule,
    parts: d.parts.map((p) => ({
      id: p.id,
      presetKey:
        presets.find((x) => sig(x.groupIds) === sig(p.groupIds))?.key ?? null,
      groupIds: [...p.groupIds],
      title: p.title ?? '',
      note: p.note ?? '',
      docs: p.docs.map((x) => ({ ...x })),
    })),
    extras: (d.readers ?? [])
      .filter((r) => r.extra)
      .map((r) => ({
        id: r.personId,
        firstName: r.firstName,
        lastName: r.lastName,
        detail: r.groups.join(', '),
      })),
    when:
      d.notice.when === 'now'
        ? 'now'
        : d.notice.day && d.notice.day < d.date
          ? 'dayBefore'
          : 'day',
    style: d.notice.style,
    message: templateOf(d),
    morningReminder: d.morningReminder,
  };
}

/** Añade o quita a una persona suelta (sin repetir, hasta el máximo). */
export function toggleExtra(
  extras: readonly ExtraPerson[],
  person: ExtraPerson,
): ExtraPerson[] {
  if (extras.some((x) => x.id === person.id))
    return extras.filter((x) => x.id !== person.id);
  if (extras.length >= PLAN_EXTRA_MAX) return [...extras];
  return [...extras, person];
}

/** Un texto predefinido para el estilo, aún con `{t}` y `{d}`. */
export function pickText(
  style: PlanNotice['style'],
  pick: () => number = Math.random,
): string {
  const list = NOTICE_TEXTS[style];
  return list[Math.floor(pick() * list.length) % list.length]!;
}

/**
 * El texto tal como llega («Sesión de mañana lista: …»). El día se dice desde
 * el día en que SALE: preparada el viernes para el sábado por la mañana, es la
 * sesión «de hoy», no la «de mañana».
 */
export function messageText(draft: PlanDraft, today: string): string {
  return fillText(
    draft.message,
    oneLine(draft.title) || 'la sesión',
    dayLabel(
      draft.date,
      sendsNow(draft, today) ? today : (noticeDay(draft) ?? today),
    ),
  );
}

/**
 * Lo que enseña el campo del texto. En cuanto se toca va tal cual: limpiarlo a
 * cada letra se comía el espacio del final y las palabras salían pegadas.
 */
export function messageInput(draft: PlanDraft, today: string): string {
  return /\{[td]\}/.test(draft.message)
    ? messageText(draft, today)
    : draft.message;
}

/** El día en que sale el aviso, o `null` si sale al guardar. */
export function noticeDay(
  draft: Pick<PlanDraft, 'when' | 'date'>,
): string | null {
  if (draft.when === 'now') return null;
  return draft.when === 'day' ? draft.date : addDays(draft.date, -1);
}

/** ¿Sale ya al darle? (también si la mañana elegida ya ha llegado). */
export function sendsNow(
  draft: Pick<PlanDraft, 'when' | 'date'>,
  today: string,
): boolean {
  const d = noticeDay(draft);
  return d === null || d <= today;
}

/** URL de un documento: solo https (como el servidor). */
export const isDocUrl = (url: string) =>
  /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(url.trim());

/**
 * Lo que falta, en palabras, para poder mandarla (vacío = se puede). Un
 * documento a medias (con nombre y sin enlace, o al revés) cuenta como falta.
 */
export function draftProblems(draft: PlanDraft, today: string): string[] {
  const out: string[] = [];
  if (draft.date < today) out.push('Ese día ya ha pasado.');
  if (!oneLine(draft.title)) out.push('Ponle un título a la sesión.');
  if (oneLine(draft.title).length > PLAN_TITLE_MAX)
    out.push('El título es demasiado largo.');
  if (!normalizeSchedule(draft.schedule).items.length)
    out.push('El horario necesita al menos un momento.');
  const clock = scheduleProblem(draft.schedule);
  if (clock) out.push(clock);
  if (!draft.parts.length) out.push('Falta para quién es.');
  if (draft.parts.length > PLAN_PARTS_MAX)
    out.push(`Como mucho ${PLAN_PARTS_MAX} partes.`);
  draft.parts.forEach((p, i) => {
    const n = draft.parts.length > 1 ? ` (parte ${i + 1})` : '';
    if (!p.groupIds.length) out.push(`Elige para qué grupos${n}.`);
    if (p.note.length > PLAN_NOTE_MAX) out.push(`La nota es muy larga${n}.`);
    if (p.docs.length > PLAN_DOCS_MAX)
      out.push(`Como mucho ${PLAN_DOCS_MAX} documentos${n}.`);
    for (const d of p.docs) {
      if (!oneLine(d.label) && !d.url.trim()) continue;
      if (!oneLine(d.label)) out.push(`A un documento le falta el nombre${n}.`);
      else if (!isDocUrl(d.url))
        out.push(`«${oneLine(d.label)}» necesita un enlace https${n}.`);
    }
  });
  const msg = messageText(draft, today);
  if (!msg) out.push('Escribe el texto del aviso.');
  if (msg.length > PLAN_MESSAGE_MAX) out.push('El aviso es demasiado largo.');
  return [...new Set(out)];
}

/** El cuerpo para el servidor (sin `clientId`). */
export function toPlanBody(
  draft: PlanDraft,
  today: string,
  presets: readonly AudiencePreset[],
  codeOf: (groupId: string) => string,
): Omit<SessionPlanWrite, 'clientId'> {
  const day = noticeDay(draft);
  return {
    date: draft.date,
    title: oneLine(draft.title),
    schedule: normalizeSchedule(draft.schedule),
    parts: draft.parts.map((p) => {
      // Con una sola parte no hay campo «Actividad»: lo que quedara de cuando
      // había varias no se ve ni se puede quitar, así que no se manda.
      const title = draft.parts.length > 1 ? oneLine(p.title) : '';
      const note = p.note.trim();
      return {
        id: p.id,
        label: partLabelFor(p.groupIds, presets, codeOf).slice(0, 40),
        groupIds: [...new Set(p.groupIds)],
        ...(title ? { title } : {}),
        ...(note ? { note } : {}),
        docs: p.docs
          .filter((d) => oneLine(d.label) && isDocUrl(d.url))
          .map((d) => ({
            label: oneLine(d.label).slice(0, 60),
            url: d.url.trim(),
          })),
      };
    }),
    notice: {
      when: day === null ? 'now' : 'day',
      ...(day !== null ? { day } : {}),
      style: draft.style,
      message: messageText(draft, today),
    },
    morningReminder: draft.morningReminder,
    ...(draft.extras.length
      ? { extraPersonIds: [...new Set(draft.extras.map((x) => x.id))] }
      : {}),
  };
}
