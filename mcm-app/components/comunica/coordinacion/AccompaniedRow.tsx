// Una persona acompañada, de un vistazo: sus momentos del curso y lo primero
// que haya que mirar de su tarea (racha de faltas, lista sin pasar) o el
// resumen del trimestre. Si ya hay día puesto, la barrita de ese momento va de
// otro color. Tocar abre su ficha, con anterior y siguiente dentro de la lista
// de la que se viene (`from`).

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { comunicaNow } from '@/services/comunica';
import type {
  AccompanimentPlan,
  TeamMember,
} from '@/services/comunica/contract';
import { useMonitorDetail } from '@/hooks/comunica/coordination';
import { madridDay } from '@/utils/comunica/madrid';
import { momentsState, momentsText } from '@/utils/comunica/accompaniment';
import { planChip, planStatus } from '@/utils/comunica/accompanimentPlans';
import { memberLine } from '@/utils/comunica/monitorsRoll';
import { accompaniedLine } from '@/utils/comunica/trimester';
import PersonRow from '../comun/PersonRow';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { memberAsPerson } from '../pasar-lista/RollRow';
import Moments, { NoticeLine } from './Moments';

export default function AccompaniedRow({
  member,
  dates,
  goal,
  from,
  isViewer,
  plan,
}: {
  member: TeamMember;
  /** Los días de sus momentos; `null`, no se saben. */
  dates: readonly string[] | null;
  goal: number;
  /** `acompanados` o `acompanante:<id>`. */
  from: string;
  /** Es quien mira: sale, pero lo suyo no lo ve. */
  isViewer?: boolean;
  /** El acompañamiento que tiene programado con esa persona. */
  plan?: AccompanimentPlan;
}) {
  const t = useComunicaTheme();
  const router = useRouter();
  const detail = useMonitorDetail(member.id);
  const today = madridDay(comunicaNow());
  const line = detail.data ? accompaniedLine(detail.data, today) : null;
  const planned = plan ? planStatus(plan, comunicaNow()) : undefined;
  const spoken = [
    plan ? planChip(plan, comunicaNow()).label : null,
    isViewer ? 'Tus momentos no los ves aquí' : null,
    dates ? momentsText(momentsState(dates, today, goal), goal) : null,
    line?.text,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <PersonRow
      person={memberAsPerson(member)}
      subtitle={memberLine(member)}
      marksLabel={spoken}
      onPress={() =>
        router.push({
          pathname: '/comunica/coordinacion/monitor/[id]',
          params: { id: member.id, desde: from },
        })
      }
      accessibilityHint="Abre su ficha"
      below={
        <View style={styles.below}>
          {isViewer ? (
            <Text style={[styles.small, { color: t.textSecondary }]}>
              Tus momentos no los ves aquí
            </Text>
          ) : (
            <Moments dates={dates} goal={goal} planned={planned} />
          )}
          {line ? <NoticeLine text={line.text} alert={line.alert} /> : null}
        </View>
      }
      right={<IconSymbol name="chevron.right" size={16} color={t.textMuted} />}
    />
  );
}

const styles = StyleSheet.create({
  below: { gap: 2 },
  small: { ...typography.caption },
});
