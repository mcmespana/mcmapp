// El acompañamiento en la portada del área (23/12/2026).
//
//   · `AccompanimentHome`: la portada de quien SOLO acompaña (ni monitor ni
//     coordinación). Lo suyo, a la vista nada más entrar: sus acompañados y
//     cómo van. Sin «Pasar lista» ni los grupos, que no son su tarea.
//   · `AccompanimentEntry`: el bloque «Acompañamiento» de la portada de quien
//     además es monitor o coordina.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import NotificationPermissionBanner from '@/components/NotificationPermissionBanner';
import typography from '@/constants/typography';
import { comunicaNow } from '@/services/comunica';
import type { Me } from '@/services/comunica/contract';
import {
  useAccompaniment,
  useAccompanimentMoments,
  useAccompanimentPlans,
  useCoordination,
} from '@/hooks/comunica/coordination';
import { useEvents } from '@/hooks/comunica/events';
import { useManagedEvents } from '@/hooks/comunica/managedEvents';
import { useFirstAnswers } from '@/hooks/comunica/useFirstAnswers';
import {
  accompaniedCount,
  companionProgress,
  membersOf,
  momentsMap,
  momentsOf,
  progressLine,
  withoutCompanion,
} from '@/utils/comunica/accompaniment';
import { planStatus, plansWith } from '@/utils/comunica/accompanimentPlans';
import { classifyEvents } from '@/utils/comunica/events';
import { madridDay } from '@/utils/comunica/madrid';
import { capitalize, scopeLabel } from '@/utils/comunica/scope';
import AreaScreen from '../comun/AreaScreen';
import AreaState from '../comun/AreaState';
import DelegationSwitcher from '../comun/DelegationSwitcher';
import NavRow from '../comun/NavRow';
import Section from '../comun/Section';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { EventsEntryRow } from '../eventos/EventCards';
import ManagedHomeEntry from '../gestor/ManagedHomeEntry';
import MemberHome from '../inicio/MemberHome';
import HomeCertificateAlert from '../yo/HomeCertificateAlert';
import AccompaniedRow from './AccompaniedRow';
import { FORBIDDEN_ACCOMPANIED } from './AccompaniedScreen';
import NewAccompaniment from './NewAccompaniment';

/** Lo que comparten las dos: a quién llevo y cómo va. */
function useMyAccompaniment(me: Me) {
  const overview = useAccompaniment();
  const moments = useAccompanimentMoments();
  const planned = useAccompanimentPlans();
  const plans = plansWith(planned.plans, me.personId);
  const map = momentsMap(moments.data);
  const ids =
    overview.data?.companions.find((c) => c.person.id === me.personId)
      ?.monitorIds ?? [];
  const progress = overview.data
    ? progressLine(
        companionProgress(
          ids,
          map,
          me.personId,
          madridDay(comunicaNow()),
          overview.data.goal,
        ),
      )
    : null;
  return { overview, moments, planned, plans, map, ids, progress };
}

export default function AccompanimentHome({
  me,
  footer,
}: {
  me: Me;
  footer?: React.ReactNode;
}) {
  const t = useComunicaTheme();
  const router = useRouter();
  const { overview, moments, planned, plans, map, ids, progress } =
    useMyAccompaniment(me);
  const team = useCoordination();
  const events = useEvents();
  const eventsCount = events.data
    ? classifyEvents(events.data.events, madridDay(comunicaNow())).count
    : 0;
  const base = overview.data && !team.data ? team : overview;
  const managed = useManagedEvents(!!me.managesEvents);
  // Lo programado, los momentos y los eventos que gestionas salen ENCIMA de las
  // filas: se espera a que contesten para no empujarlas.
  const answered = useFirstAnswers(moments, planned.query, managed, events);
  const query =
    base.data && !answered
      ? { ...base, data: undefined, error: null, isPending: true }
      : base;
  const open = (ver?: 'todos') =>
    router.push({
      pathname: '/comunica/coordinacion/acompanados',
      params: ver ? { ver } : {},
    });

  return (
    <AreaScreen
      onRefresh={() =>
        Promise.all([
          overview.refetch(),
          team.refetch(),
          moments.refetch(),
          planned.query.refetch(),
        ])
      }
    >
      <DelegationSwitcher />
      <View style={styles.intro}>
        <Text
          style={[styles.title, { color: t.text }]}
          accessibilityRole="header"
        >
          Acompañamiento
        </Text>
        <Text style={[styles.subtitle, { color: t.textSecondary }]}>
          {[
            capitalize(scopeLabel(me.scope)),
            overview.data ? `Curso ${overview.data.season}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      <NotificationPermissionBanner
        placement="comunica"
        accentColor={t.accentText}
      />
      {answered ? <ManagedHomeEntry /> : null}
      <AreaState
        query={query as unknown as typeof overview}
        skeleton={{ kind: 'sections', lead: [48] }}
        forbidden={FORBIDDEN_ACCOMPANIED}
      >
        {() => {
          if (!overview.data || !team.data) return null;
          const { goal } = overview.data;
          const mine = membersOf(team.data.team, ids);
          const free = withoutCompanion(team.data.team, overview.data).length;
          return (
            <>
              <NewAccompaniment
                team={team.data.team}
                mineIds={ids}
                plans={plans}
              />
              {mine.length > 0 ? (
                <View style={styles.block}>
                  <Section title={`Mis acompañados · ${mine.length}`}>
                    {mine.map((m) => (
                      <AccompaniedRow
                        key={m.id}
                        member={m}
                        dates={momentsOf(map, m.id, me.personId)}
                        goal={goal}
                        from="acompanados"
                        plan={plans.find((p) => p.monitorId === m.id)}
                      />
                    ))}
                  </Section>
                  <Text style={[styles.small, { color: t.textSecondary }]}>
                    {[progress, `objetivo: ${goal} en el curso`]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              ) : null}
              <Section title={mine.length > 0 ? 'En la delegación' : undefined}>
                {mine.length === 0 ? (
                  <NavRow
                    key="choose"
                    icon="person.badge.plus"
                    title="Elegir a quién acompañas"
                    subtitle="Los tendrás aquí, con sus momentos y cómo les va"
                    onPress={() => open()}
                  />
                ) : null}
                <NavRow
                  key="all"
                  icon="person.2"
                  title="Todos los acompañamientos"
                  subtitle={[
                    'Quién acompaña a quién',
                    free > 0 ? `${free} sin acompañante` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  onPress={() => open('todos')}
                />
                <NavRow
                  key="team"
                  icon="person.3"
                  title="Todos los monitores"
                  subtitle="Sus fichas y seguimientos"
                  onPress={() => router.push('/comunica/coordinacion')}
                />
                <NavRow
                  key="summary"
                  icon="chart.bar"
                  title="Resumen de grupos"
                  onPress={() => router.push('/comunica/coordinacion/resumen')}
                />
                {eventsCount > 0 ? (
                  <EventsEntryRow key="events" count={eventsCount} />
                ) : null}
              </Section>
            </>
          );
        }}
      </AreaState>
      <HomeCertificateAlert me={me} />
      {answered ? <MemberHome embedded /> : null}
      <ManagedHomeEntry placement="bottom" />
      {footer}
    </AreaScreen>
  );
}

/** El bloque «Acompañamiento» en la portada del equipo. */
export function AccompanimentEntry({ me }: { me: Me }) {
  const router = useRouter();
  const { overview, plans, ids, progress } = useMyAccompaniment(me);
  const due = plans.filter(
    (p) => planStatus(p, comunicaNow()) === 'due',
  ).length;
  return (
    <Section title="Acompañamiento">
      <NavRow
        icon="message.fill"
        title="Mis acompañados"
        subtitle={
          overview.data
            ? ids.length === 0
              ? 'Elige a quién acompañas'
              : [
                  due > 0 ? `${due} por apuntar` : null,
                  accompaniedCount(ids.length),
                  progress,
                ]
                  .filter(Boolean)
                  .join(' · ')
            : 'Los monitores que acompañas'
        }
        onPress={() => router.push('/comunica/coordinacion/acompanados')}
      />
      <NavRow
        icon="person.2"
        title="Todos los acompañamientos"
        subtitle="Quién acompaña a quién y cómo va"
        onPress={() =>
          router.push({
            pathname: '/comunica/coordinacion/acompanados',
            params: { ver: 'todos' },
          })
        }
      />
      {me.roles.includes('coordination') ? null : (
        <NavRow
          icon="person.3"
          title="Todos los monitores"
          subtitle="Sus fichas y seguimientos"
          onPress={() => router.push('/comunica/coordinacion')}
        />
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 4 },
  title: { ...typography.h2 },
  subtitle: { ...typography.subhead },
  small: { ...typography.caption, paddingHorizontal: 4 },
  block: { gap: 8 },
});
