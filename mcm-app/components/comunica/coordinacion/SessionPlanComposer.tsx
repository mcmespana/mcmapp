// components/comunica/coordinacion/SessionPlanComposer.tsx
//
// «Preparar la sesión» (coordinación): qué día, el título, el horario de la
// tarde, para quién (una o varias partes, cada una con su actividad, su nota y
// hasta 4 documentos) y cómo se avisa a los monitores. Lo mismo para corregir
// una ya mandada (`planId`). Ver docs/funcionalidades/SESION_MONITORES.md.
//
//   · El día sale de las sesiones semanales que hay (Pasar lista): así el
//     envío va ligado a que ese sábado haya sesión. «Otro día», a mano.
//   · El horario es el de la delegación (Horarios); se puede retocar solo
//     para ese día sin cambiar el de siempre.
//   · «Y también a»: personas sueltas del equipo (apoyo, refuerzo, sin grupo)
//     y «A mí también». Les llega la sesión entera.
//   · El aviso: ahora, la mañana de la sesión o la de antes; normal o con la
//     Live Activity «sin leer». El texto sale de los predefinidos («Otro»).
//
// No va por la cola: hace falta conexión y la respuesta dice a cuántos ha
// llegado. El `clientId` se mantiene entre reintentos (no se manda dos veces).

import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import AppTextField from '@/components/ui/AppTextField';
import { IconSymbol } from '@/components/ui/IconSymbol';
import SegmentedControl from '@/components/ui/SegmentedControl';
import typography from '@/constants/typography';
import { comunicaNow } from '@/services/comunica';
import { isComunicaApiError } from '@/services/comunica/client';
import {
  PLAN_DOCS_MAX,
  PLAN_MESSAGE_MAX,
  PLAN_NOTE_MAX,
  PLAN_PARTS_MAX,
  PLAN_TITLE_MAX,
  type GroupsResponse,
  type SessionPlanDetail,
  type SessionSchedule,
} from '@/services/comunica/contract';
import {
  useSessionPlan,
  useSessionPlanActions,
  useSessionSchedules,
} from '@/hooks/comunica/sessionPlans';
import { useGroups } from '@/hooks/comunica/usePasarLista';
import { useMe } from '@/hooks/comunica/useMe';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import { worthWarning } from '@/utils/comunica/worthWarning';
import { madridDay } from '@/utils/comunica/madrid';
import { groupTitle } from '@/utils/comunica/marks';
import {
  draftFromDetail,
  draftProblems,
  emptyPart,
  messageInput,
  newDraft,
  pickText,
  sendsNow,
  toggleExtra,
  toPlanBody,
  type ExtraPerson,
  type NoticeWhen,
  type PartDraft,
  type PlanDraft,
} from '@/utils/comunica/sessionPlanDraft';
import {
  DEFAULT_SCHEDULE,
  audiencePresets,
  dayLabel,
  longDay,
  nextText,
  NOTICE_TEXTS,
  planResultText,
  upcomingSessionDays,
  type AudiencePreset,
} from '@/utils/comunica/sessionPlans';
import { STAGE_TEXT } from '@/utils/comunica/scope';
import { uuidV4 } from '@/utils/comunica/uuid';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import AreaScreen from '../comun/AreaScreen';
import AreaState from '../comun/AreaState';
import BottomActionBar from '../comun/BottomActionBar';
import DateTimeField from '../comun/DateTimeField';
import FilterChips from '../comun/FilterChips';
import CheckListField from '../comun/form/CheckListField';
import FormSection from '../comun/form/FormSection';
import PersonRow from '../comun/PersonRow';
import { memberAsPerson } from '../pasar-lista/RollRow';
import SelectField from '../comun/form/SelectField';
import SwitchField from '../comun/form/SwitchField';
import { TextFormField } from '../comun/form/FormField';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { FORBIDDEN_COORDINATION } from './MonitorsRollScreen';
import ExtraPeopleSheet from './ExtraPeopleSheet';
import ScheduleEditor from './ScheduleEditor';

const WHEN_OPTIONS: { value: NoticeWhen; label: string }[] = [
  { value: 'now', label: 'Ahora' },
  { value: 'dayBefore', label: 'El día antes' },
  { value: 'day', label: 'Ese día' },
];
const STYLE_OPTIONS: { value: PlanDraft['style']; label: string }[] = [
  { value: 'live', label: 'Pantalla de bloqueo' },
  { value: 'push', label: 'Solo aviso' },
];
const CUSTOM = 'custom';
const OTHER_DAY = 'other';

export default function SessionPlanComposer({ planId }: { planId?: string }) {
  const groups = useGroups();
  const schedules = useSessionSchedules();
  const detail = useSessionPlan(planId ?? '');
  // Las tres cosas a la vez: sin grupos no se sabe para quién.
  const all = {
    data:
      groups.data && schedules.data && (!planId || detail.data)
        ? {
            groups: groups.data,
            schedules: schedules.data.schedules,
            detail: planId ? (detail.data ?? null) : null,
          }
        : undefined,
    error: groups.error ?? schedules.error ?? (planId ? detail.error : null),
    isPending:
      groups.isPending || schedules.isPending || (!!planId && detail.isPending),
    refetch: () => {
      void groups.refetch();
      void schedules.refetch();
      if (planId) void detail.refetch();
    },
  };
  return (
    <>
      <Stack.Screen
        options={{
          title: planId ? 'Corregir la sesión' : 'Preparar la sesión',
        }}
      />
      <AreaState
        screen
        skeleton={{ kind: 'form' }}
        query={all}
        forbidden={FORBIDDEN_COORDINATION}
      >
        {(d) => <Composer {...d} />}
      </AreaState>
    </>
  );
}

function Composer({
  groups,
  schedules,
  detail,
}: {
  groups: GroupsResponse;
  schedules: SessionSchedule[];
  detail: SessionPlanDetail | null;
}) {
  const t = useComunicaTheme();
  const router = useRouter();
  const actions = useSessionPlanActions();
  const today = madridDay(comunicaNow());
  const presets = useMemo(() => audiencePresets(groups.groups), [groups]);
  const days = useMemo(
    () => upcomingSessionDays(groups.stageEvents, today),
    [groups, today],
  );
  const codeOf = (id: string) => {
    const g = groups.groups.find((x) => x.id === id);
    return g ? (groupTitle(g).code ?? g.name) : '';
  };
  const fallback =
    schedules.find((s) => s.isDefault) ?? schedules[0] ?? DEFAULT_SCHEDULE;

  const [draft, setDraft] = useState<PlanDraft>(() =>
    detail
      ? draftFromDetail(detail, presets)
      : newDraft({
          date: days[0]?.date ?? today,
          schedule: fallback,
          firstPreset: presets[0] ?? null,
        }),
  );
  const { me } = useMe();
  const [picking, setPicking] = useState(false);
  const [editHours, setEditHours] = useState(false);
  const [notify, setNotify] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const clientId = useRef<string | null>(null);

  const set = (patch: Partial<PlanDraft>) => {
    clientId.current = null;
    setDraft((d) => ({ ...d, ...patch }));
  };
  const setPart = (i: number, patch: Partial<PartDraft>) =>
    set({
      parts: draft.parts.map((p, j) => (j === i ? { ...p, ...patch } : p)),
    });

  // «A mí también»: quien prepara la sesión, como una persona suelta más.
  const self: ExtraPerson | null = me
    ? {
        id: me.personId,
        firstName: me.name.split(' ')[0] ?? me.name,
        lastName: me.name.split(' ').slice(1).join(' '),
        detail: 'Tú',
      }
    : null;
  const selfIn = !!self && draft.extras.some((x) => x.id === self.id);
  const others = draft.extras.filter((x) => x.id !== self?.id);
  // Funcional: en la hoja se tocan varios seguidos antes de que se pinte.
  const toggle = (p: ExtraPerson) => {
    clientId.current = null;
    setDraft((d) => ({ ...d, extras: toggleExtra(d.extras, p) }));
  };

  const dayKeys = days.map((d) => d.date);
  const dayChip = dayKeys.includes(draft.date) ? draft.date : OTHER_DAY;
  const problems = draftProblems(draft, today);
  const now = sendsNow(draft, today);
  const wasSent = detail?.status === 'sent';

  const submit = async () => {
    setTried(true);
    if (problems.length) {
      h.error();
      return;
    }
    setSending(true);
    setError(null);
    clientId.current ??= uuidV4();
    const body = toPlanBody(draft, today, presets, codeOf);
    try {
      const r = detail
        ? await actions.update(detail.id, {
            ...body,
            clientId: clientId.current,
            notify: wasSent && notify,
          })
        : await actions.create({ ...body, clientId: clientId.current });
      clientId.current = null;
      h.formSuccess();
      router.replace({
        pathname: '/comunica/coordinacion/sesion/[planId]',
        params: { planId: r.plan.id, aviso: planResultText(r) },
      });
    } catch (e) {
      if (worthWarning(e)) logger.warn('[comunica] mandar la sesión', e);
      h.error();
      setError(
        isComunicaApiError(e) && e.reason === 'person_out_of_scope'
          ? 'Alguien de «Y también a» ya no está en el equipo. Quítalo y prueba otra vez.'
          : isComunicaApiError(e) && e.code === 'forbidden'
            ? 'Solo puedes mandarla a los grupos que coordinas.'
            : isComunicaApiError(e) && e.code === 'validation'
              ? e.message
              : 'No se ha podido enviar. Comprueba la conexión y prueba otra vez.',
      );
    } finally {
      setSending(false);
    }
  };

  const label = detail
    ? 'Guardar los cambios'
    : now
      ? 'Enviar a los monitores'
      : 'Programar el envío';

  return (
    <AreaScreen
      footer={
        <BottomActionBar>
          {tried && problems.length ? (
            <Text
              style={[styles.problem, { color: t.dangerText }]}
              accessibilityRole="alert"
            >
              {problems[0]}
            </Text>
          ) : error ? (
            <Text
              style={[styles.problem, { color: t.dangerText }]}
              accessibilityRole="alert"
            >
              {error}
            </Text>
          ) : null}
          <AreaPrimaryButton
            label={label}
            icon="paperplane.fill"
            loading={sending}
            haptic={false}
            onPress={() => void submit()}
          />
        </BottomActionBar>
      }
    >
      {/* ── Día ── */}
      <FormSection title="Qué día">
        {days.length ? (
          <FilterChips
            label="Día de la sesión"
            chips={[
              ...days.map((d) => ({
                key: d.date,
                label: `${dayLabel(d.date, today)} · ${d.stages.map((s) => STAGE_TEXT[s]).join(', ')}`,
              })),
              { key: OTHER_DAY, label: 'Otro día' },
            ]}
            value={dayChip}
            onChange={(k) => {
              if (k !== OTHER_DAY) set({ date: k });
              else if (dayKeys.includes(draft.date)) set({ date: today });
            }}
          />
        ) : null}
        {dayChip === OTHER_DAY || !days.length ? (
          <View style={styles.pad}>
            <DateTimeField
              mode="date"
              label="Día"
              value={draft.date}
              onChange={(v) => set({ date: v })}
            />
          </View>
        ) : null}
        <Text style={[styles.hint, styles.pad, { color: t.textSecondary }]}>
          {longDay(draft.date)}
          {dayKeys.includes(draft.date) ? ' · hay sesión' : ''}
        </Text>
      </FormSection>

      {/* ── Título ── */}
      <FormSection title="La sesión">
        <TextFormField
          label="Título"
          value={draft.title}
          onChangeText={(v) => set({ title: v })}
          placeholder="Gymkana de Adviento"
          maxLength={PLAN_TITLE_MAX}
          error={tried && !draft.title.trim() ? 'Ponle un título.' : undefined}
        />
      </FormSection>

      {/* ── Horario ── */}
      <FormSection title="Horario de la tarde">
        {!detail && schedules.length > 1 ? (
          <SelectField
            label="Horario"
            value={draft.scheduleId || null}
            options={schedules.map((s) => ({ value: s.id, label: s.name }))}
            onChange={(id) => {
              const s = schedules.find((x) => x.id === id);
              if (!s) return;
              setEditHours(false);
              set({
                scheduleId: s.id,
                schedule: {
                  name: s.name,
                  liveFrom: s.liveFrom,
                  items: s.items.map((x) => ({ ...x })),
                },
              });
            }}
          />
        ) : null}
        {editHours ? (
          <ScheduleEditor
            value={draft.schedule}
            onChange={(schedule) => set({ schedule })}
          />
        ) : (
          <View style={styles.pad}>
            {draft.schedule.items.map((i) => (
              <Text
                key={`${i.at}-${i.label}`}
                style={[styles.item, { color: t.text }]}
              >
                <Text style={styles.clock}>{i.at}</Text> {i.label}
              </Text>
            ))}
          </View>
        )}
        <LinkRow
          icon={editHours ? 'checkmark' : 'square.and.pencil'}
          label={editHours ? 'Listo' : 'Cambiar las horas solo de este día'}
          onPress={() => setEditHours((v) => !v)}
        />
      </FormSection>

      {/* ── Partes ── */}
      {draft.parts.map((part, i) => (
        <PartEditor
          key={part.id}
          index={i}
          count={draft.parts.length}
          part={part}
          presets={presets}
          groups={groups}
          tried={tried}
          planTitle={draft.title}
          onChange={(patch) => setPart(i, patch)}
          onRemove={() => {
            h.remove();
            set({ parts: draft.parts.filter((_, j) => j !== i) });
          }}
        />
      ))}
      {draft.parts.length < PLAN_PARTS_MAX ? (
        <FormSection
          title="Más grupos"
          footer="Para otros grupos: otra actividad u otro documento. Cada monitor recibe todo lo de sus grupos."
        >
          <LinkRow
            icon="plus.circle"
            label="Añadir otra parte"
            onPress={() => {
              h.add();
              set({ parts: [...draft.parts, emptyPart(null)] });
            }}
          />
        </FormSection>
      ) : null}

      {/* ── Personas sueltas ── */}
      <FormSection
        title="Y también a"
        footer="Monitores de apoyo o de refuerzo, alguien sin grupo… Les llega la sesión entera, con todas las partes."
      >
        {self ? (
          <SwitchField
            label="Mandármela a mí también"
            value={selfIn}
            onChange={() => {
              h.toggle();
              toggle(self);
            }}
          />
        ) : null}
        {others.map((x) => (
          <PersonRow
            key={x.id}
            person={memberAsPerson(x)}
            subtitle={x.detail || undefined}
            right={
              <PressableFeedback
                onPress={() => {
                  h.remove();
                  toggle(x);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Quitar a ${x.firstName}`}
                style={styles.iconButton}
              >
                <IconSymbol
                  name="minus.circle"
                  size={22}
                  color={t.dangerText}
                />
              </PressableFeedback>
            }
          />
        ))}
        <LinkRow
          icon="person.badge.plus"
          label={
            others.length
              ? 'Añadir a alguien más'
              : 'Añadir a alguien del equipo'
          }
          onPress={() => setPicking(true)}
        />
      </FormSection>
      <ExtraPeopleSheet
        visible={picking}
        onClose={() => setPicking(false)}
        selected={draft.extras}
        onToggle={toggle}
        meId={self?.id ?? null}
      />

      {/* ── Aviso ── */}
      <FormSection
        title="Cómo les llega"
        footer={
          draft.style === 'live'
            ? 'Además del aviso, se queda en su pantalla de bloqueo hasta que la lean. Por la tarde, el horario en directo.'
            : 'Un aviso normal en el móvil. Por la tarde tendrán igualmente el horario en directo.'
        }
      >
        <View style={[styles.pad, styles.gap]}>
          <Text style={[styles.label, { color: t.text }]}>Cuándo</Text>
          <SegmentedControl
            options={WHEN_OPTIONS}
            value={draft.when}
            accentColor={t.accentFill}
            onChange={(v) => set({ when: v as NoticeWhen })}
            accessibilityLabel="Cuándo sale el aviso"
          />
          <Text style={[styles.hint, { color: t.textSecondary }]}>
            {now
              ? 'Sale en cuanto le des a enviar.'
              : `Sale ${dayLabel(draft.when === 'day' ? draft.date : prevDay(draft.date), today)} a las 9:00.`}
          </Text>
        </View>
        <View style={[styles.pad, styles.gap]}>
          <Text style={[styles.label, { color: t.text }]}>Cómo</Text>
          <SegmentedControl
            options={STYLE_OPTIONS}
            value={draft.style}
            accentColor={t.accentFill}
            onChange={(v) => {
              const style = v as PlanDraft['style'];
              set({ style, message: pickText(style) });
            }}
            accessibilityLabel="Cómo les llega"
          />
        </View>
        <View style={[styles.pad, styles.gap]}>
          <Text style={[styles.label, { color: t.text }]}>Texto del aviso</Text>
          <AppTextField
            value={messageInput(draft, today)}
            onChangeText={(v) => set({ message: v })}
            multiline
            maxLength={PLAN_MESSAGE_MAX}
            accessibilityLabel="Texto del aviso"
            accentColor={t.accentText}
          />
          <View style={styles.tools}>
            <PressableFeedback
              onPress={() => {
                h.tap();
                set({
                  message: nextText(NOTICE_TEXTS[draft.style], draft.message),
                });
              }}
              accessibilityRole="button"
              accessibilityLabel="Otro texto"
              style={styles.inline}
            >
              <IconSymbol
                name="arrow.clockwise"
                size={18}
                color={t.accentText}
              />
              <Text style={[styles.link, { color: t.accentText }]}>
                Otro texto
              </Text>
            </PressableFeedback>
            <Text style={[styles.hint, { color: t.textSecondary }]}>
              {messageInput(draft, today).length}/{PLAN_MESSAGE_MAX}
            </Text>
          </View>
        </View>
        <SwitchField
          label="Recordar a las 9:00 del día a quien no la haya leído"
          value={draft.morningReminder}
          onChange={(v) => set({ morningReminder: v })}
        />
        {wasSent ? (
          <SwitchField
            label="Avisar a los monitores de que ha cambiado"
            value={notify}
            onChange={setNotify}
          />
        ) : null}
      </FormSection>
    </AreaScreen>
  );
}

function PartEditor({
  index,
  count,
  part,
  presets,
  groups,
  tried,
  planTitle,
  onChange,
  onRemove,
}: {
  index: number;
  count: number;
  part: PartDraft;
  presets: AudiencePreset[];
  groups: GroupsResponse;
  tried: boolean;
  planTitle: string;
  onChange: (patch: Partial<PartDraft>) => void;
  onRemove: () => void;
}) {
  const t = useComunicaTheme();
  const setDoc = (i: number, patch: Partial<PartDraft['docs'][number]>) =>
    onChange({
      docs: part.docs.map((d, j) => (j === i ? { ...d, ...patch } : d)),
    });
  return (
    <FormSection title={count > 1 ? `Parte ${index + 1}` : 'Para quién'}>
      <SelectField
        label="Para quién"
        value={part.presetKey ?? CUSTOM}
        options={[
          ...presets.map((p) => ({ value: p.key, label: p.label })),
          { value: CUSTOM, label: 'Elegir grupos…' },
        ]}
        onChange={(key) => {
          const p = presets.find((x) => x.key === key);
          onChange(
            p
              ? { presetKey: p.key, groupIds: [...p.groupIds] }
              : { presetKey: null },
          );
        }}
      />
      {part.presetKey === null ? (
        <CheckListField
          label="Grupos"
          options={groups.groups.map((g) => {
            const gt = groupTitle(g);
            return {
              value: g.id,
              label: [gt.code, gt.name].filter(Boolean).join(' · '),
            };
          })}
          value={part.groupIds}
          onChange={(ids) => onChange({ groupIds: ids })}
        />
      ) : null}
      {tried && part.groupIds.length === 0 ? (
        <Text style={[styles.pad, styles.hint, { color: t.dangerText }]}>
          Elige al menos un grupo.
        </Text>
      ) : null}
      {count > 1 ? (
        <TextFormField
          label="Actividad"
          value={part.title}
          onChangeText={(v) => onChange({ title: v })}
          placeholder={planTitle.trim() || 'La misma que el título'}
          hint="Si es la misma para todos, déjalo vacío."
          maxLength={PLAN_TITLE_MAX}
        />
      ) : null}
      <TextFormField
        label="Nota para los monitores"
        value={part.note}
        onChangeText={(v) => onChange({ note: v })}
        placeholder="Material, quién prepara qué, dónde…"
        multiline
        maxLength={PLAN_NOTE_MAX}
      />
      {part.docs.map((d, i) => (
        <View key={i} style={[styles.pad, styles.doc]}>
          <View style={styles.docFields}>
            <AppTextField
              value={d.label}
              onChangeText={(v) => setDoc(i, { label: v })}
              placeholder="Nombre (p. ej. Actividad 4º EP)"
              maxLength={60}
              accessibilityLabel={`Nombre del documento ${i + 1}`}
              accentColor={t.accentText}
            />
            <AppTextField
              value={d.url}
              onChangeText={(v) => setDoc(i, { url: v.trim() })}
              placeholder="https://docs.google.com/…"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              accessibilityLabel={`Enlace del documento ${i + 1}`}
              accentColor={t.accentText}
            />
          </View>
          <PressableFeedback
            onPress={() => {
              h.remove();
              onChange({ docs: part.docs.filter((_, j) => j !== i) });
            }}
            accessibilityRole="button"
            accessibilityLabel={`Quitar el documento ${i + 1}`}
            style={styles.iconButton}
          >
            <IconSymbol name="minus.circle" size={22} color={t.dangerText} />
          </PressableFeedback>
        </View>
      ))}
      {part.docs.length < PLAN_DOCS_MAX ? (
        <LinkRow
          icon="link"
          label={
            part.docs.length ? 'Añadir otro documento' : 'Añadir un documento'
          }
          onPress={() => {
            h.add();
            onChange({ docs: [...part.docs, { label: '', url: '' }] });
          }}
        />
      ) : null}
      {count > 1 ? (
        <LinkRow
          icon="trash"
          label="Quitar esta parte"
          danger
          onPress={onRemove}
        />
      ) : null}
    </FormSection>
  );
}

/** Una fila-enlace dentro de una sección («Añadir un documento»). */
function LinkRow({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: React.ComponentProps<typeof IconSymbol>['name'];
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const t = useComunicaTheme();
  const color = danger ? t.dangerText : t.accentText;
  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.pad, styles.inline]}
    >
      <IconSymbol name={icon} size={20} color={color} />
      <Text style={[styles.link, { color }]}>{label}</Text>
      <PressableFeedback.Highlight />
    </PressableFeedback>
  );
}

const prevDay = (day: string) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 16, paddingVertical: 12 },
  gap: { gap: 8 },
  hint: { ...typography.caption },
  label: { ...typography.body },
  item: { ...typography.body, paddingVertical: 2 },
  clock: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  link: { ...typography.button },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  docFields: { flex: 1, gap: 8 },
  iconButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  problem: { ...typography.subhead, textAlign: 'center' },
});
