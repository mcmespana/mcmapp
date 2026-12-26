// La hoja «Nuevo acompañamiento» (23/12/2026). Una sola para las dos cosas:
//
//   · «Ya hemos hablado»: el día y lo que hablasteis. Es un seguimiento de
//     acompañamiento (va por la cola, como siempre).
//   · «Programar»: he quedado este día. Hora, lugar, lo que quiero hablar (en la
//     app solo lo ve quien lo pone) y la invitación de calendario. Con conexión.
//     En el CRM es un seguimiento «Programado», y escribir lo hablado completa
//     ese mismo (`planId`).
//
// El día manda: elegir uno futuro pasa sola a «Programar», y uno pasado, a «Ya
// hemos hablado». Sin persona (`monitor`), primero se elige de la lista; tras
// programar se vuelve a ella, para dejar a todos puestos de una vez.
//
// Desde la lista, «Programar» crea SIEMPRE otro, aunque ya haya uno con esa
// persona: para cambiar uno se toca ese. Y programar con algo escrito en «Ya
// hemos hablado» no lo tira: la hoja se queda abierta para guardarlo.

import React, { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet, { SheetScrollView } from '@/components/BottomSheet';
import AppTextField from '@/components/ui/AppTextField';
import EmptyState from '@/components/ui/EmptyState';
import { IconSymbol } from '@/components/ui/IconSymbol';
import SegmentedControl from '@/components/ui/SegmentedControl';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useToast } from '@/contexts/AppToastContext';
import { comunicaNow } from '@/services/comunica';
import { isComunicaApiError } from '@/services/comunica/client';
import {
  ACC_PLAN_NOTE_MAX,
  ACC_PLAN_PLACE_MAX,
  FOLLOW_UP_TEXT_MAX,
  type AccompanimentPlan,
  type TeamMember,
} from '@/services/comunica/contract';
import {
  useAccompanimentPlans,
  useAccompanimentPlanWrites,
  useCoordinationWrites,
  useMonitorDetail,
} from '@/hooks/comunica/coordination';
import { useMe } from '@/hooks/comunica/useMe';
import {
  canBeAccompanied,
  fullName,
  matchesQuery,
} from '@/utils/comunica/accompaniment';
import {
  dateForMode,
  isEnough,
  modeForDate,
  planChip,
  planRemovedNotice,
  planSavedNotice,
  planStatus,
  plansWith,
  type MomentMode,
} from '@/utils/comunica/accompanimentPlans';
import { shortDayMonth } from '@/utils/comunica/dates';
import { ACCOMPANIMENT_WARNING } from '@/utils/comunica/followUps';
import { madridDay } from '@/utils/comunica/madrid';
import { memberLine } from '@/utils/comunica/monitorsRoll';
import { uuidV4 } from '@/utils/comunica/uuid';
import { h } from '@/utils/haptics';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import { confirmAction } from '../comun/confirm';
import DateTimeField from '../comun/DateTimeField';
import SwitchField from '../comun/form/SwitchField';
import PersonRow from '../comun/PersonRow';
import SearchField from '../comun/SearchField';
import Section from '../comun/Section';
import StatusChip from '../comun/StatusChip';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { memberAsPerson } from '../pasar-lista/RollRow';

type Person = Pick<TeamMember, 'id' | 'firstName'>;

export interface MomentRequest {
  /** Con quién. Sin él, se elige de la lista. */
  monitor?: Person;
  /** El programado que se abre (para apuntarlo, cambiarlo o quitarlo). */
  plan?: AccompanimentPlan;
  /** «Programar» crea otro: `plan` solo sirve para completarlo al escribir. */
  another?: boolean;
}

interface Draft {
  /** El id del plan que se guardaría: reintentar no programa dos veces. */
  planId: string;
  mode: MomentMode;
  date: string;
  time: string;
  place: string;
  note: string;
  text: string;
  calendar: boolean;
  invite: boolean;
}

const DEFAULT_TIME = '18:00';
const SAVE_ERROR =
  'No se ha podido guardar. Revisa la conexión y prueba otra vez.';

function newDraft(
  plan: AccompanimentPlan | undefined,
  now: Date,
  another = false,
): Draft {
  const today = madridDay(now);
  if (!plan) {
    return {
      planId: uuidV4(),
      mode: 'write',
      date: today,
      time: DEFAULT_TIME,
      place: '',
      note: '',
      text: '',
      calendar: true,
      invite: false,
    };
  }
  const due = planStatus(plan, now) === 'due';
  if (another) {
    return {
      ...newDraft(undefined, now),
      ...(due ? { date: plan.date, text: plan.text ?? '' } : {}),
    };
  }
  return {
    planId: plan.id,
    mode: due ? 'write' : 'plan',
    date: plan.date,
    time: plan.time,
    place: plan.place ?? '',
    note: plan.note ?? '',
    text: plan.text ?? '',
    calendar: plan.calendar,
    invite: plan.invite,
  };
}

const keyOf = (monitorId: string, r: MomentRequest | null) =>
  `${monitorId}:${(!r?.another && r?.plan?.id) || ''}`;

export default function MomentSheet({
  request,
  team = [],
  mineIds = [],
  onClose,
}: {
  /** `null`, cerrada. */
  request: MomentRequest | null;
  /** De quién se elige si no viene dicho. */
  team?: readonly TeamMember[];
  /** A quién acompaña quien mira: salen los primeros. */
  mineIds?: readonly string[];
  onClose: () => void;
}) {
  const t = useComunicaTheme();
  const { me } = useMe();
  const { plans } = useAccompanimentPlans(!!request);
  // Al cerrarse, el contenido sigue ahí mientras baja la hoja.
  const [shown, setShown] = useState<MomentRequest>(request ?? {});
  const [picked, setPicked] = useState<MomentRequest | null>(null);
  // Lo escrito aguanta un cierre sin querer (en memoria, mientras siga la
  // pantalla); lo demás empieza de cero cada vez que se abre.
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [done, setDone] = useState<{ text: string; ok: boolean } | null>(null);
  if (request && request !== shown) {
    setShown(request);
    setPicked(null);
    setDone(null);
    setDrafts((all) =>
      Object.fromEntries(Object.entries(all).filter(([, d]) => d.text.trim())),
    );
  }
  const current = shown.monitor ? shown : picked;
  const monitor = current?.monitor;

  const pick = (m: TeamMember) => {
    h.select();
    setDone(null);
    setPicked({
      monitor: m,
      plan: plansWith(plans, me?.personId ?? '', m.id)[0],
      another: true,
    });
  };
  const back = () => {
    h.tap();
    setPicked(null);
  };

  return (
    <BottomSheet
      visible={!!request}
      onClose={onClose}
      title={
        monitor
          ? `Acompañamiento con ${monitor.firstName}`
          : 'Nuevo acompañamiento'
      }
      headerLeft={
        picked && !shown.monitor ? (
          <PressableFeedback
            onPress={back}
            accessibilityRole="button"
            accessibilityLabel="Volver a elegir persona"
            style={styles.back}
          >
            <IconSymbol name="chevron.left" size={20} color={t.accentText} />
          </PressableFeedback>
        ) : undefined
      }
    >
      {monitor ? (
        <MomentForm
          key={keyOf(monitor.id, current)}
          monitor={monitor}
          plan={current?.plan}
          another={current?.another}
          draft={drafts[keyOf(monitor.id, current)]}
          onDraft={(d) =>
            setDrafts((all) => {
              const next = { ...all };
              if (d) next[keyOf(monitor.id, current)] = d;
              else delete next[keyOf(monitor.id, current)];
              return next;
            })
          }
          onDone={onClose}
          onPlanned={
            shown.monitor
              ? undefined
              : (notice) => {
                  setDone(notice);
                  setPicked(null);
                }
          }
        />
      ) : (
        <PickPerson
          team={team}
          mineIds={mineIds}
          viewerId={me?.personId ?? ''}
          plans={plans}
          notice={done}
          onPick={pick}
        />
      )}
    </BottomSheet>
  );
}

/** Lo que se acaba de programar, dentro de la hoja. */
function Notice({ text, ok }: { text: string; ok: boolean }) {
  const t = useComunicaTheme();
  return (
    <View style={styles.notice} accessibilityLiveRegion="polite">
      <IconSymbol
        name={ok ? 'checkmark.circle.fill' : 'exclamationmark.triangle.fill'}
        size={18}
        color={ok ? t.accentText : t.warningIcon}
      />
      <Text style={[styles.small, styles.flex, { color: t.text }]}>{text}</Text>
    </View>
  );
}

// ── Con quién ───────────────────────────────────────────────────────────────

function PickPerson({
  team,
  mineIds,
  viewerId,
  plans,
  notice,
  onPick,
}: {
  team: readonly TeamMember[];
  mineIds: readonly string[];
  viewerId: string;
  plans: AccompanimentPlan[] | null;
  /** Lo que se acaba de programar. */
  notice: { text: string; ok: boolean } | null;
  onPick: (m: TeamMember) => void;
}) {
  const t = useComunicaTheme();
  const { height } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const now = comunicaNow();
  const found = team.filter(
    (m) =>
      m.id !== viewerId &&
      (canBeAccompanied(m) || mineIds.includes(m.id)) &&
      matchesQuery(`${fullName(m)} ${memberLine(m)}`, query),
  );
  const mine = found.filter((m) => mineIds.includes(m.id));
  const others = found.filter((m) => !mineIds.includes(m.id));
  const row = (m: TeamMember) => {
    const plan = plansWith(plans, viewerId, m.id)[0];
    const chip = plan ? planChip(plan, now) : null;
    return (
      <PersonRow
        key={m.id}
        person={memberAsPerson(m)}
        subtitle={memberLine(m)}
        onPress={() => onPick(m)}
        marksLabel={chip?.label ?? ''}
        below={
          chip ? <StatusChip label={chip.label} tone={chip.tone} /> : undefined
        }
        right={
          <IconSymbol name="chevron.right" size={16} color={t.textMuted} />
        }
      />
    );
  };
  return (
    <View style={styles.pick}>
      {notice ? <Notice {...notice} /> : null}
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder="Buscar monitor o grupo…"
      />
      <SheetScrollView
        style={{ maxHeight: height * 0.55 }}
        contentContainerStyle={styles.lists}
        keyboardShouldPersistTaps="handled"
      >
        {mine.length > 0 ? (
          <Section title="A quién acompañas">{mine.map(row)}</Section>
        ) : null}
        {others.length > 0 ? (
          <Section title={mine.length > 0 ? 'Otros monitores' : undefined}>
            {others.map(row)}
          </Section>
        ) : null}
        {found.length === 0 ? (
          <EmptyState
            title="Nadie con ese nombre o grupo."
            titleColor={t.text}
            compact
          />
        ) : null}
      </SheetScrollView>
    </View>
  );
}

// ── Apuntar o programar ─────────────────────────────────────────────────────

function MomentForm({
  monitor,
  plan: given,
  another = false,
  draft,
  onDraft,
  onDone,
  onPlanned,
}: {
  monitor: Person;
  plan?: AccompanimentPlan;
  another?: boolean;
  draft?: Draft;
  /** `null`, ya está guardado: se olvida. */
  onDraft: (d: Draft | null) => void;
  onDone: () => void;
  /** Al programar, en vez de cerrar (se sigue con otra persona). */
  onPlanned?: (notice: { text: string; ok: boolean }) => void;
}) {
  const t = useComunicaTheme();
  const { toast } = useToast();
  const { height } = useWindowDimensions();
  const { createFollowUp } = useCoordinationWrites();
  const { save, remove } = useAccompanimentPlanWrites();
  const { query, email } = useAccompanimentPlans();
  const detail = useMonitorDetail(monitor.id);
  // Lo que se acaba de programar con la hoja abierta (quedaba algo escrito).
  const [saved, setSaved] = useState<{
    plan: AccompanimentPlan;
    notice: { text: string; ok: boolean };
  } | null>(null);
  const plan = saved && !another && given ? saved.plan : given;
  const [initial] = useState(
    () => draft ?? newDraft(plan, comunicaNow(), another),
  );
  const d = draft ?? initial;
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const now = comunicaNow();
  const today = madridDay(now);
  const due = !!plan && planStatus(plan, now) === 'due';
  // Un servidor que todavía no sabe programar: solo se apunta.
  const canPlan = !(
    isComunicaApiError(query.error) && query.error.code === 'not_found'
  );
  const writing = d.mode === 'write' || !canPlan;
  const name = monitor.firstName;
  /** El que se está cambiando (si no, «Programar» crea uno). */
  const editing = another ? undefined : plan;
  const set = (patch: Partial<Draft>) => {
    setFailed(null);
    onDraft({ ...d, ...patch });
  };

  const noEmailMine = !!query.data && !email;
  const noEmailTheirs = !!detail.data && !detail.data.monitor.email;
  const calendar = d.calendar && !noEmailMine;
  const invite = d.invite && !noEmailTheirs;

  const error = !/^\d{4}-\d{2}-\d{2}$/.test(d.date)
    ? 'Elige el día.'
    : writing
      ? !d.text.trim()
        ? 'Escribe de qué habéis hablado.'
        : d.date > today
          ? 'Ese día aún no ha llegado.'
          : null
      : !/^\d{2}:\d{2}$/.test(d.time)
        ? 'Elige la hora.'
        : null;

  const say = (n: { text: string; ok: boolean }) =>
    toast.show({ variant: n.ok ? 'success' : 'warning', label: n.text });

  /**
   * Lo hablado se completa en el programado (es el mismo registro). Si aún no
   * había llegado, se pregunta: puede que hoy fuera otra cosa y sigáis quedando.
   */
  const closing = async (date: string) =>
    !!plan &&
    (due ||
      date === plan.date ||
      (await confirmAction(
        `¿Era el del ${shortDayMonth(plan.date)}?`,
        `Si ya habéis tenido el acompañamiento que tenías programado con ${name}, deja de estar pendiente.`,
        'Sí, era ese',
        false,
        'No, sigue en pie',
      )));

  const submit = async () => {
    setTried(true);
    if (error || busy) {
      h.error();
      return;
    }
    setBusy('save');
    setFailed(null);
    try {
      if (writing) {
        const closes = await closing(d.date);
        await createFollowUp(monitor.id, {
          type: 'accompaniment',
          date: d.date,
          text: d.text.trim(),
          ...(plan && closes ? { planId: plan.id } : {}),
        });
        h.formSuccess();
        onDraft(null);
        onDone();
        return;
      }
      const place = d.place.trim();
      const note = d.note.trim();
      const res = await save(d.planId, {
        monitorId: monitor.id,
        date: d.date,
        time: d.time,
        ...(place ? { place } : {}),
        ...(note ? { note } : {}),
        calendar,
        invite,
      });
      h.formSuccess();
      const notice = planSavedNotice(res, name);
      const text = d.text.trim();
      if (text && text !== (plan?.text ?? '').trim()) {
        // Lo escrito en «Ya hemos hablado» aún no está en ningún sitio.
        onDraft({
          ...d,
          mode: 'write',
          date: today,
          ...(editing ? {} : { planId: uuidV4(), place: '', note: '' }),
        });
        setSaved({ plan: res.plan, notice });
        setTried(false);
        setBusy(null);
        return;
      }
      onDraft(null);
      if (onPlanned) onPlanned(notice);
      else {
        onDone();
        say(notice);
      }
    } catch {
      h.error();
      setFailed(SAVE_ERROR);
      setBusy(null);
    }
  };

  const drop = async () => {
    if (!plan || busy) return;
    const ok = plan.text
      ? await confirmAction(
          '¿Dejarlo así?',
          'Lo que escribiste se queda guardado y deja de salir por apuntar.',
          'Dejarlo así',
          false,
        )
      : await confirmAction(
          due ? '¿Quitar este acompañamiento?' : `¿Ya no quedas con ${name}?`,
          plan.invite && !due
            ? `Le llegará a ${name} un correo con la anulación.`
            : 'No se te recordará que lo apuntes.',
          'Quitar',
          true,
        );
    if (!ok) return;
    setBusy('remove');
    setFailed(null);
    try {
      const res = await remove(plan.id);
      if (plan.text) h.success();
      else h.remove();
      onDraft(null);
      onDone();
      if (!plan.text) say(planRemovedNotice(res, name));
    } catch {
      h.error();
      setFailed(
        'No se ha podido quitar. Revisa la conexión y prueba otra vez.',
      );
      setBusy(null);
    }
  };

  const message = failed ?? (tried ? error : null);

  return (
    <View style={styles.form}>
      {saved ? (
        <Notice
          text={`${saved.notice.text} Falta guardar lo que hablasteis.`}
          ok={saved.notice.ok}
        />
      ) : null}
      {canPlan ? (
        <SegmentedControl
          options={[
            { value: 'write', label: 'Ya hemos hablado' },
            { value: 'plan', label: 'Programar' },
          ]}
          value={d.mode}
          accentColor={t.accentFill}
          onChange={(mode) => {
            setTried(false);
            set({
              mode,
              date:
                mode === 'plan' && editing && editing.date > today
                  ? editing.date
                  : dateForMode(mode, d.date, today),
            });
          }}
        />
      ) : null}
      <SheetScrollView
        style={{ maxHeight: height * 0.5 }}
        contentContainerStyle={styles.fields}
        keyboardShouldPersistTaps="handled"
      >
        <DateTimeField
          mode="date"
          label={writing ? 'Día en que hablasteis' : 'Día'}
          value={d.date}
          onChange={(date) =>
            set({ date, mode: modeForDate(d.mode, date, today) })
          }
        />
        {!writing && another && plan ? (
          <Text style={[styles.small, { color: t.textSecondary }]}>
            {`Ya tienes uno con ${name} el ${shortDayMonth(plan.date)}. Este será otro.`}
          </Text>
        ) : null}
        {writing ? (
          <>
            {plan?.note ? (
              <View
                style={[styles.recall, { backgroundColor: t.backgroundSunken }]}
              >
                <Text style={[styles.small, { color: t.textSecondary }]}>
                  Querías hablar de
                </Text>
                <Text style={[styles.body, { color: t.text }]}>
                  {plan.note}
                </Text>
              </View>
            ) : null}
            <AppTextField
              value={d.text}
              onChangeText={(text) => set({ text })}
              placeholder="Cómo está, cómo va su compromiso, cómo le va en su tarea y qué queréis mirar la próxima vez."
              accessibilityLabel="De qué habéis hablado"
              multiline
              maxLength={FOLLOW_UP_TEXT_MAX}
              accentColor={t.accentText}
              error={tried && !d.text.trim()}
              style={styles.text}
            />
            {plan && d.text.trim() && !isEnough(d.text) ? (
              <Text style={[styles.small, { color: t.warningText }]}>
                Con tan poco seguirá saliendo por apuntar. Un par de frases
                bastan.
              </Text>
            ) : null}
            <Text style={[styles.small, { color: t.textSecondary }]}>
              {ACCOMPANIMENT_WARNING}
            </Text>
          </>
        ) : (
          <>
            <DateTimeField
              mode="time"
              label="Hora"
              value={d.time}
              onChange={(time) => set({ time })}
            />
            <AppTextField
              value={d.place}
              onChangeText={(place) => set({ place })}
              placeholder="Lugar (si lo sabes)"
              accessibilityLabel="Lugar"
              maxLength={ACC_PLAN_PLACE_MAX}
              accentColor={t.accentText}
            />
            <Section>
              <SwitchField
                label="En mi calendario"
                hint={
                  noEmailMine
                    ? 'No tienes correo en tu ficha.'
                    : email
                      ? `Te llega la invitación a ${email}`
                      : 'Te llega la invitación al correo de tu ficha'
                }
                value={calendar}
                disabled={noEmailMine}
                onChange={(v) => set({ calendar: v })}
              />
              <SwitchField
                label={`Invitar a ${name}`}
                hint={
                  noEmailTheirs
                    ? 'No tiene correo en su ficha.'
                    : detail.data
                      ? `Le llega a ${detail.data.monitor.email}, aunque no tenga la app`
                      : 'Le llega al correo de su ficha, aunque no tenga la app'
                }
                value={invite}
                disabled={noEmailTheirs}
                onChange={(v) => set({ invite: v })}
              />
            </Section>
            <View style={styles.noteBlock}>
              <AppTextField
                value={d.note}
                onChangeText={(note) => set({ note })}
                placeholder="De qué quieres hablar"
                accessibilityLabel="De qué quieres hablar"
                multiline
                maxLength={ACC_PLAN_NOTE_MAX}
                accentColor={t.accentText}
              />
              <Text style={[styles.small, { color: t.textSecondary }]}>
                En la app solo la ves tú, y no va en la invitación. Queda en el
                CRM.
              </Text>
            </View>
          </>
        )}
      </SheetScrollView>
      {message ? (
        <Text
          style={[styles.small, { color: t.dangerText }]}
          accessibilityRole="alert"
        >
          {message}
        </Text>
      ) : null}
      <AreaPrimaryButton
        label={
          writing
            ? 'Guardar lo que hablasteis'
            : editing
              ? 'Guardar los cambios'
              : 'Dejar programado'
        }
        onPress={() => void submit()}
        loading={busy === 'save'}
        disabled={!!busy}
        haptic={false}
      />
      {plan && (!another || (writing && due)) ? (
        <PressableFeedback
          onPress={() => void drop()}
          isDisabled={!!busy}
          accessibilityRole="button"
          style={styles.drop}
        >
          <Text
            style={[
              styles.link,
              { color: plan.text ? t.accentText : t.dangerText },
            ]}
          >
            {plan.text
              ? 'Dejarlo así, no hay más que apuntar'
              : due
                ? 'Al final no hablamos: quitarlo'
                : 'Quitar este acompañamiento'}
          </Text>
        </PressableFeedback>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { ...typography.body },
  small: { ...typography.caption },
  link: { ...typography.button },
  back: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pick: { gap: 12, paddingBottom: 16 },
  lists: { gap: 16, paddingBottom: 8 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  form: { gap: 12, paddingBottom: 16 },
  fields: { gap: 12, paddingVertical: 4 },
  recall: { padding: 12, gap: 2, borderRadius: radii.md },
  text: { minHeight: 140 },
  noteBlock: { gap: 4 },
  drop: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
