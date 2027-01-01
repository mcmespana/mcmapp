// Una persona que acompaña: a quiénes lleva y cómo van, y el botón para cambiar
// a quién acompaña. Solo la ve acompañamiento (23/12/2026).

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import EmptyState from '@/components/ui/EmptyState';
import typography from '@/constants/typography';
import { comunicaNow } from '@/services/comunica';
import {
  useAccompaniment,
  useAccompanimentMoments,
  useAccompanimentPlans,
  useCoordination,
} from '@/hooks/comunica/coordination';
import { useMe } from '@/hooks/comunica/useMe';
import {
  accompaniedCount,
  companionProgress,
  fullName,
  membersOf,
  momentsMap,
  momentsOf,
  progressLine,
} from '@/utils/comunica/accompaniment';
import { planStatus, plansWith } from '@/utils/comunica/accompanimentPlans';
import { madridDay } from '@/utils/comunica/madrid';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import AreaScreen from '../comun/AreaScreen';
import AreaState from '../comun/AreaState';
import PersonAvatar from '../comun/PersonAvatar';
import Section from '../comun/Section';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import AccompaniedRow from './AccompaniedRow';
import { FORBIDDEN_ACCOMPANIED } from './AccompaniedScreen';
import { AssignMonitorsSheet } from './AssignSheets';

export default function CompanionScreen({
  companionId,
}: {
  companionId: string;
}) {
  const t = useComunicaTheme();
  const q = useAccompaniment();
  const team = useCoordination();
  const moments = useAccompanimentMoments();
  const planned = useAccompanimentPlans();
  const { me } = useMe();
  const [editing, setEditing] = useState(false);
  const query = q.data && !team.data ? team : q;
  const companion = q.data?.companions.find((c) => c.person.id === companionId);

  return (
    <>
      <Stack.Screen
        options={{ title: companion?.person.firstName ?? 'Acompañante' }}
      />
      <AreaState
        screen
        skeleton={{ kind: 'list', lead: [48] }}
        query={query as typeof q}
        forbidden={FORBIDDEN_ACCOMPANIED}
      >
        {() => {
          if (!q.data || !team.data || !me) return null;
          if (!companion) {
            return (
              <EmptyState
                icon="groups"
                title="Esta persona ya no acompaña en la delegación."
                titleColor={t.text}
              />
            );
          }
          const isViewer = companion.person.id === me.personId;
          const map = momentsMap(moments.data);
          // De otra persona, solo lo que está por venir: apuntar es cosa suya.
          const plans = plansWith(planned.plans, companion.person.id).filter(
            (x) => isViewer || planStatus(x, comunicaNow()) !== 'due',
          );
          const members = membersOf(team.data.team, companion.monitorIds);
          const p = companionProgress(
            companion.monitorIds,
            map,
            me.personId,
            madridDay(comunicaNow()),
            q.data.goal,
          );
          return (
            <AreaScreen
              onRefresh={() =>
                Promise.all([
                  q.refetch(),
                  team.refetch(),
                  moments.refetch(),
                  planned.query.refetch(),
                ])
              }
            >
              <View style={styles.identity}>
                <PersonAvatar
                  person={companion.person}
                  size={72}
                  tone="brand"
                />
                <View style={styles.identityText}>
                  <Text
                    style={[styles.name, { color: t.text }]}
                    accessibilityRole="header"
                  >
                    {fullName(companion.person)}
                  </Text>
                  <Text style={[styles.body, { color: t.textSecondary }]}>
                    {accompaniedCount(members.length, isViewer)}
                  </Text>
                </View>
              </View>

              {p && p.counted > 0 ? (
                <Text style={[styles.body, { color: t.textSecondary }]}>
                  {`${progressLine(p)}. Con los ${q.data.goal} momentos del curso: ${p.done} de ${p.counted}.`}
                </Text>
              ) : moments.error ? (
                <Text style={[styles.body, { color: t.textSecondary }]}>
                  Sin conexión no se ven los momentos de acompañamiento.
                </Text>
              ) : null}

              {members.length > 0 ? (
                <Section title="A quién acompaña">
                  {members.map((m) => (
                    <AccompaniedRow
                      key={m.id}
                      member={m}
                      dates={momentsOf(map, m.id, me.personId)}
                      goal={q.data!.goal}
                      from={`acompanante:${companion.person.id}`}
                      isViewer={m.id === me.personId}
                      plan={plans.find((x) => x.monitorId === m.id)}
                    />
                  ))}
                </Section>
              ) : null}

              <AreaPrimaryButton
                icon="person.badge.plus"
                label={
                  members.length === 0
                    ? isViewer
                      ? 'Elegir a quién acompañas'
                      : 'Elegir a quién acompaña'
                    : isViewer
                      ? 'Cambiar a quién acompañas'
                      : 'Cambiar a quién acompaña'
                }
                onPress={() => setEditing(true)}
              />

              <AssignMonitorsSheet
                visible={editing}
                companion={companion}
                isViewer={isViewer}
                overview={q.data}
                team={team.data.team}
                onClose={() => setEditing(false)}
              />
            </AreaScreen>
          );
        }}
      </AreaState>
    </>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  identityText: { flex: 1, gap: 4 },
  name: { ...typography.h2 },
  body: { ...typography.subhead },
});
