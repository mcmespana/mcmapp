// La TARJETA de un monitor/a: lo que ve de él un compañero de equipo. Su ficha
// (coordinacion/MonitorScreen) es de coordinación y acompañamiento; el resto,
// esto: qué grupos lleva, cómo contactarle y sus alergias, si la delegación lo
// enseña, y lo delicado que haya abierto (`more`, casi siempre nada). Solo con conexión y sin guardar nada (`useMonitorCard`).

import React, { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Skeleton } from '@/components/ui/Skeleton';
import BottomSheet, { SheetScrollView } from '@/components/BottomSheet';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useMonitorCard } from '@/hooks/comunica/useGrupos';
import { groupLabel } from '@/utils/comunica/marks';
import { hiddenMonitorText } from '@/utils/comunica/privacy';
import PrivacyNote from '../comun/PrivacyNote';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import MonitorContact from '../coordinacion/MonitorContact';
import { HEALTH_LABEL, isOfflineError } from './healthCopy';

type Person = { id: string; firstName: string; lastName: string };

export const MONITOR_CARD_OFFLINE = 'Necesitas conexión para verlo.';
export const MONITOR_CARD_ERROR = 'No se ha podido cargar.';

export default function MonitorCardSheet({
  person,
  onClose,
}: {
  person: Person | null;
  onClose: () => void;
}) {
  // La última se queda mientras la hoja se cierra (como `HealthSheet`).
  const [shown, setShown] = useState(person);
  const { height } = useWindowDimensions();
  if (person && person !== shown) setShown(person);
  return (
    <BottomSheet
      visible={!!person}
      onClose={onClose}
      title={shown ? `${shown.firstName} ${shown.lastName}` : ''}
    >
      {shown ? (
        // Con lo delicado abierto (certificados, apuntes) puede ser larga.
        <SheetScrollView style={{ maxHeight: height * 0.7 }}>
          <MonitorCardBody monitorId={shown.id} />
        </SheetScrollView>
      ) : (
        <View />
      )}
    </BottomSheet>
  );
}

export function MonitorCardBody({
  monitorId,
  named,
}: {
  monitorId: string;
  /** Con el nombre dentro (cuando no lo lleva el título de la hoja). */
  named?: boolean;
}) {
  const t = useComunicaTheme();
  const q = useMonitorCard(monitorId);
  const d = q.data;
  if (!d) {
    return (
      <View style={styles.body}>
        {q.error ? (
          <Text style={[styles.text, { color: t.textSecondary }]}>
            {isOfflineError(q.error)
              ? MONITOR_CARD_OFFLINE
              : MONITOR_CARD_ERROR}
          </Text>
        ) : (
          <View
            style={styles.block}
            accessible
            accessibilityLabel="Cargando"
            accessibilityState={{ busy: true }}
          >
            <Skeleton
              style={[
                styles.line,
                styles.long,
                { backgroundColor: t.separator },
              ]}
            />
            <Skeleton
              style={[
                styles.line,
                styles.short,
                { backgroundColor: t.separator },
              ]}
            />
          </View>
        )}
      </View>
    );
  }
  const m = d.monitor;
  const groups = m.groups.map((g) => groupLabel(g)).join(' · ');
  return (
    <View style={styles.body}>
      {named ? (
        <Text
          style={[styles.name, { color: t.text }]}
          accessibilityRole="header"
        >
          {m.firstName} {m.lastName}
        </Text>
      ) : null}
      <Text style={[styles.text, { color: t.textSecondary }]}>
        {groups ? `Monitor/a de ${groups}` : 'Monitor/a'}
      </Text>
      <MonitorContact
        monitor={{
          firstName: m.firstName,
          mobile: d.mobile,
          otherPhone: d.otherPhone,
          email: d.email,
          doNotCall: d.doNotCall,
        }}
      />
      {d.allergies.map((a, i) => (
        <View key={`${a.kind}-${i}`} style={styles.item}>
          <Text style={[styles.label, { color: t.textSecondary }]}>
            {HEALTH_LABEL[a.kind]}
          </Text>
          <Text style={[styles.text, { color: t.text }]}>{a.text}</Text>
        </View>
      ))}
      {(d.more ?? []).map((section) => (
        <View key={section.block} style={styles.section}>
          <Text
            style={[styles.title, { color: t.text }]}
            accessibilityRole="header"
          >
            {section.title}
          </Text>
          {section.rows.length === 0 ? (
            <Text style={[styles.text, { color: t.textSecondary }]}>
              Nada anotado.
            </Text>
          ) : (
            section.rows.map((r, i) => (
              <View key={`${r.label}-${i}`} style={styles.row}>
                <Text style={[styles.label, { color: t.textSecondary }]}>
                  {r.label}
                </Text>
                <Text style={[styles.text, { color: t.text }]} selectable>
                  {r.value}
                </Text>
              </View>
            ))
          )}
        </View>
      ))}
      <PrivacyNote text={hiddenMonitorText(d.hidden)} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingBottom: 16 },
  block: { gap: 10 },
  item: { gap: 2, paddingHorizontal: 4 },
  section: { gap: 10, paddingHorizontal: 4 },
  row: { gap: 2 },
  title: { ...typography.h3 },
  name: { ...typography.h2 },
  text: { ...typography.body },
  label: { ...typography.caption, fontWeight: '600' },
  line: { height: 14, borderRadius: radii.sm },
  long: { width: '80%' },
  short: { width: '50%' },
});
