// «Asistencia» en la portada, viendo a un hijo: el anillo, «Ha venido a 8 de 10 sesiones» y qué pasó la última vez. Contesta sin tocar nada; tocarla
// abre el detalle. Sin ninguna sesión marcada (o sin datos todavía) no sale: nunca «sin datos» ni un hueco.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { useFamilyAttendance } from '@/hooks/comunica/useFamilyAttendance';
import {
  attendanceSentence,
  stampSentence,
} from '@/utils/comunica/familyAttendance';
import { h } from '@/utils/haptics';
import CardSurface from '../comun/CardSurface';
import Section from '../comun/Section';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import AttendanceRing from './AttendanceRing';

export default function AttendanceHomeEntry() {
  const t = useComunicaTheme();
  const router = useRouter();
  const { events } = useFamilyAttendance();
  const main = events?.[0];
  if (!main) return null;
  const title = attendanceSentence(main);
  const last = stampSentence(main.last);
  return (
    <Section title="Asistencia" bare>
      <CardSurface clip>
        <PressableFeedback
          onPress={() => {
            h.tap();
            router.push('/comunica/asistencia');
          }}
          accessibilityRole="button"
          accessibilityLabel={`Asistencia. ${title}. ${last}. Ver cada sesión`}
          style={styles.row}
        >
          <AttendanceRing data={main} size="small" />
          <View style={styles.text}>
            <Text style={[styles.title, { color: t.text }]}>{title}</Text>
            <Text style={[styles.last, { color: t.textSecondary }]}>
              {last}
            </Text>
          </View>
          <IconSymbol name="chevron.right" size={16} color={t.textMuted} />
          <PressableFeedback.Highlight />
        </PressableFeedback>
      </CardSurface>
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  text: { flex: 1, gap: 4 },
  title: { ...typography.title },
  last: { ...typography.subhead },
});
