// components/comunica/coordinacion/SessionSchedulesScreen.tsx
//
// «Horarios de la tarde» (coordinación): el de siempre (15:45 en directo,
// 16:00 llegan los monitores…) y los especiales que quiera la delegación (uno
// para la Eucaristía de familias, otro para el día de la excursión…). Uno es
// el de por defecto: con él se abre «Preparar la sesión». Se guarda la lista
// entera de una vez.

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import {
  PLAN_SCHEDULES_MAX,
  type SessionSchedule,
  type SessionSchedulesWrite,
} from '@/services/comunica/contract';
import {
  useSessionPlanActions,
  useSessionSchedules,
} from '@/hooks/comunica/sessionPlans';
import { useClientId } from '@/hooks/comunica/useClientId';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import {
  DEFAULT_SCHEDULE,
  normalizeSchedule,
  scheduleProblem,
} from '@/utils/comunica/sessionPlans';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import AreaScreen from '../comun/AreaScreen';
import AreaState from '../comun/AreaState';
import BottomActionBar from '../comun/BottomActionBar';
import FormSection from '../comun/form/FormSection';
import { TextFormField } from '../comun/form/FormField';
import SwitchField from '../comun/form/SwitchField';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { FORBIDDEN_COORDINATION } from './MonitorsRollScreen';
import ScheduleEditor from './ScheduleEditor';

type Row = SessionSchedulesWrite['schedules'][number];

export default function SessionSchedulesScreen() {
  const q = useSessionSchedules();
  return (
    <>
      <Stack.Screen options={{ title: 'Horarios de la tarde' }} />
      <AreaState
        screen
        skeleton={{ kind: 'form', lead: [68] }}
        query={q}
        forbidden={FORBIDDEN_COORDINATION}
      >
        {(data) => <Editor initial={data.schedules} />}
      </AreaState>
    </>
  );
}

function Editor({ initial }: { initial: SessionSchedule[] }) {
  const t = useComunicaTheme();
  const actions = useSessionPlanActions();
  const [rows, setRows] = useState<Row[]>(() =>
    // El de siempre que manda el servidor sin nada guardado no tiene id real.
    initial.map((s) => ({ ...s, id: s.id === 'default' ? undefined : s.id })),
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const clientId = useClientId();

  const setRow = (i: number, patch: Partial<Row>) => {
    setNotice(null);
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  };
  const makeDefault = (i: number) => {
    setNotice(null);
    setRows((rs) => rs.map((r, j) => ({ ...r, isDefault: j === i })));
  };
  const remove = (i: number) => {
    h.remove();
    setNotice(null);
    setRows((rs) => {
      const next = rs.filter((_, j) => j !== i);
      if (!next.some((r) => r.isDefault) && next[0])
        next[0] = { ...next[0], isDefault: true };
      return next;
    });
  };

  const problem = rows
    .map((r) => ({ r, n: normalizeSchedule(r) }))
    .find(({ r, n }) => !r.name.trim() || !n.items.length);

  const save = async () => {
    if (problem) {
      h.error();
      setError(
        problem.r.name.trim()
          ? `«${problem.r.name.trim()}» necesita al menos un momento con hora y nombre.`
          : 'A un horario le falta el nombre.',
      );
      return;
    }
    const clock = rows.map(scheduleProblem).find(Boolean);
    if (clock) {
      h.error();
      setError(clock);
      return;
    }
    setSaving(true);
    setError(null);
    const schedules = rows.map((row) => ({
      ...normalizeSchedule(row),
      name: row.name.trim(),
      isDefault: row.isDefault,
      ...(row.id ? { id: row.id } : {}),
    }));
    try {
      const r = await actions.saveSchedules({
        clientId: clientId.get(schedules),
        schedules,
      });
      clientId.done();
      setRows(r.schedules.map((s) => ({ ...s })));
      h.formSuccess();
      setNotice('Guardados. Las sesiones nuevas ya salen con estos horarios.');
    } catch (e) {
      logger.warn('[comunica] guardar los horarios', e);
      h.error();
      setError('No se han podido guardar. Comprueba la conexión.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AreaScreen
      footer={
        <BottomActionBar>
          {error || notice ? (
            <Text
              style={[
                styles.message,
                { color: error ? t.dangerText : t.textSecondary },
              ]}
              accessibilityRole="alert"
            >
              {error ?? notice}
            </Text>
          ) : null}
          <AreaPrimaryButton
            label="Guardar los horarios"
            icon="checkmark"
            loading={saving}
            haptic={false}
            onPress={() => void save()}
          />
        </BottomActionBar>
      }
    >
      <Text style={[styles.intro, { color: t.textSecondary }]}>
        El horario sale en la pantalla de bloqueo de los monitores: en qué punto
        de la tarde están y cuánto falta para lo siguiente. Al preparar una
        sesión se puede cambiar solo para ese día.
      </Text>
      {rows.map((row, i) => (
        <FormSection key={row.id ?? `nuevo-${i}`} title={row.name || 'Horario'}>
          <TextFormField
            label="Nombre"
            value={row.name}
            onChangeText={(v) => setRow(i, { name: v })}
            maxLength={40}
            placeholder="El de siempre"
          />
          <SwitchField
            label="El de por defecto"
            value={row.isDefault}
            onChange={(v) => (v ? makeDefault(i) : undefined)}
          />
          <ScheduleEditor value={row} onChange={(next) => setRow(i, next)} />
          {rows.length > 1 ? (
            <PressableFeedback
              onPress={() => remove(i)}
              accessibilityRole="button"
              accessibilityLabel={`Quitar el horario «${row.name}»`}
              style={styles.inline}
            >
              <IconSymbol name="trash" size={18} color={t.dangerText} />
              <Text style={[styles.link, { color: t.dangerText }]}>
                Quitar este horario
              </Text>
            </PressableFeedback>
          ) : null}
        </FormSection>
      ))}
      {rows.length < PLAN_SCHEDULES_MAX ? (
        <PressableFeedback
          onPress={() => {
            h.add();
            setNotice(null);
            setRows((rs) => [
              ...rs,
              {
                name: '',
                liveFrom: DEFAULT_SCHEDULE.liveFrom,
                items: DEFAULT_SCHEDULE.items.map((x) => ({ ...x })),
                isDefault: false,
              },
            ]);
          }}
          accessibilityRole="button"
          style={styles.inline}
        >
          <IconSymbol name="plus.circle" size={20} color={t.accentText} />
          <Text style={[styles.link, { color: t.accentText }]}>
            Añadir un horario especial
          </Text>
        </PressableFeedback>
      ) : null}
      <View style={styles.bottom} />
    </AreaScreen>
  );
}

const styles = StyleSheet.create({
  intro: { ...typography.subhead, paddingHorizontal: 4 },
  message: { ...typography.subhead, textAlign: 'center' },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
  },
  link: { ...typography.button },
  bottom: { height: 8 },
});
