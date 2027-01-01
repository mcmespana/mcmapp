// «Acompañamiento» (BACKLOG §Q, rehecha el 23/12/2026): solo para quien
// acompaña a monitores. Coordinación no entra: también es acompañada.
//
//   · «Mis acompañados»: «Nuevo acompañamiento», lo que tienes programado y los tuyos, con sus momentos del curso (el objetivo son
//     tres) y lo que hay que mirar de su tarea.
//   · «Todos»: quién acompaña en la delegación, a cuántos y cómo va; nombrar a
//     otra persona, y los monitores que aún no tienen acompañante.

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import EmptyState from '@/components/ui/EmptyState';
import { IconSymbol } from '@/components/ui/IconSymbol';
import SegmentedControl from '@/components/ui/SegmentedControl';
import typography from '@/constants/typography';
import { comunicaNow } from '@/services/comunica';
import type {
  AccompanimentOverview,
  AccompanimentPlan,
  Companion,
  TeamMember,
} from '@/services/comunica/contract';
import {
  useAccompaniment,
  useAccompanimentMoments,
  useAccompanimentPlans,
  useCoordination,
} from '@/hooks/comunica/coordination';
import { useMe } from '@/hooks/comunica/useMe';
import { useFirstAnswers } from '@/hooks/comunica/useFirstAnswers';
import { useFlushOutboxOnMount } from '@/hooks/comunica/useOutbox';
import {
  accompaniedCount,
  companionProgress,
  membersOf,
  momentsMap,
  momentsOf,
  progressLine,
  withoutCompanion,
  type MomentsMap,
} from '@/utils/comunica/accompaniment';
import { plansWith } from '@/utils/comunica/accompanimentPlans';
import { madridDay } from '@/utils/comunica/madrid';
import { memberLine } from '@/utils/comunica/monitorsRoll';
import { h } from '@/utils/haptics';
import AreaScreen from '../comun/AreaScreen';
import AreaState from '../comun/AreaState';
import DelegationSwitcher from '../comun/DelegationSwitcher';
import NavRow from '../comun/NavRow';
import PersonRow from '../comun/PersonRow';
import Section from '../comun/Section';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { memberAsPerson } from '../pasar-lista/RollRow';
import AccompaniedRow from './AccompaniedRow';
import { NoticeLine } from './Moments';
import NewAccompaniment from './NewAccompaniment';
import {
  AppointSheet,
  AssignCompanionSheet,
  AssignMonitorsSheet,
} from './AssignSheets';

export const FORBIDDEN_ACCOMPANIED = {
  title:
    'Esta pantalla es de quien acompaña a monitores. Si crees que deberías verla, avisa a la oficina técnica.',
};

export type AccompanimentTab = 'mine' | 'all';

/** Cuántos «sin acompañante» se ven antes de «Ver todos». */
const FREE_PREVIEW = 5;

export default function AccompaniedScreen({
  initialTab = 'mine',
}: {
  initialTab?: AccompanimentTab;
}) {
  const q = useAccompaniment();
  const team = useCoordination();
  const moments = useAccompanimentMoments();
  const planned = useAccompanimentPlans();
  const { me } = useMe();
  const t = useComunicaTheme();
  const [tab, setTab] = useState(initialTab);
  useFlushOutboxOnMount();
  // Sin el equipo no hay nombres: se espera a los dos (o al que falle).
  const base = q.data && !team.data ? team : q;
  // Y a lo programado y los momentos: llegaban después y bajaban la lista
  // entera 330 px.
  const answered = useFirstAnswers(moments, planned.query);
  const query =
    base.data && !answered
      ? { ...base, data: undefined, error: null, isPending: true }
      : base;

  return (
    <>
      <Stack.Screen options={{ title: 'Acompañamiento' }} />
      <AreaState
        screen
        skeleton={{ kind: 'sections', lead: [35, 48] }}
        query={query as unknown as typeof q}
        forbidden={FORBIDDEN_ACCOMPANIED}
      >
        {() => {
          if (!q.data || !team.data || !me) return null;
          const props = {
            overview: q.data,
            team: team.data.team,
            moments: momentsMap(moments.data),
            viewerId: me.personId,
            plans: plansWith(planned.plans, me.personId),
          };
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
              <DelegationSwitcher />
              <SegmentedControl
                options={[
                  { value: 'mine', label: 'Mis acompañados' },
                  { value: 'all', label: 'Todos' },
                ]}
                value={tab}
                accentColor={t.accentFill}
                onChange={setTab}
              />
              {moments.error ? (
                <Text style={[styles.body, { color: t.textSecondary }]}>
                  Sin conexión no se ven los momentos de acompañamiento.
                </Text>
              ) : null}
              {tab === 'mine' ? <Mine {...props} /> : <Everyone {...props} />}
            </AreaScreen>
          );
        }}
      </AreaState>
    </>
  );
}

interface TabProps {
  overview: AccompanimentOverview;
  team: TeamMember[];
  moments: MomentsMap;
  viewerId: string;
  /** Lo que tiene programado quien mira, por día. */
  plans: AccompanimentPlan[];
}

// ── Mis acompañados ─────────────────────────────────────────────────────────

function Mine({ overview, team, moments, viewerId, plans }: TabProps) {
  const t = useComunicaTheme();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const own = overview.companions.find((c) => c.person.id === viewerId);
  const mine = membersOf(team, own?.monitorIds ?? []);
  const progress = progressLine(
    companionProgress(
      mine.map((m) => m.id),
      moments,
      viewerId,
      madridDay(comunicaNow()),
      overview.goal,
    ),
  );
  return (
    <>
      <NewAccompaniment
        team={team}
        mineIds={own?.monitorIds ?? []}
        plans={plans}
      />
      <Text style={[styles.body, { color: t.textSecondary }]}>
        {[
          progress,
          `El objetivo es hablar ${overview.goal} veces con cada persona este curso, una por trimestre.`,
        ]
          .filter(Boolean)
          .join('. ')}
      </Text>
      {mine.length === 0 ? (
        <EmptyState
          icon="groups"
          title="Todavía no acompañas a nadie."
          subtitle="Elige a tus monitores y los tendrás aquí, con sus momentos y cómo les va."
          titleColor={t.text}
          subtitleColor={t.textSecondary}
          compact
        />
      ) : (
        <Section>
          {mine.map((m) => (
            <AccompaniedRow
              key={m.id}
              member={m}
              dates={momentsOf(moments, m.id, viewerId)}
              goal={overview.goal}
              from="acompanados"
              plan={plans.find((p) => p.monitorId === m.id)}
            />
          ))}
        </Section>
      )}
      <Section>
        {own ? (
          <NavRow
            icon="person.badge.plus"
            title={
              mine.length === 0
                ? 'Elegir a quién acompañas'
                : 'Cambiar a quién acompañas'
            }
            onPress={() => setEditing(true)}
          />
        ) : null}
        <NavRow
          icon="person.3"
          title="Todos los monitores"
          subtitle="Sus fichas, también las de quien no acompañas"
          onPress={() => router.push('/comunica/coordinacion')}
        />
      </Section>
      {own ? (
        <AssignMonitorsSheet
          visible={editing}
          companion={own}
          isViewer
          overview={overview}
          team={team}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </>
  );
}

// ── Todos ───────────────────────────────────────────────────────────────────

function Everyone({ overview, team, moments, viewerId }: TabProps) {
  const t = useComunicaTheme();
  const router = useRouter();
  const [appointing, setAppointing] = useState(false);
  const [assignFor, setAssignFor] = useState<TeamMember | null>(null);
  const [showAll, setShowAll] = useState(false);
  const free = withoutCompanion(team, overview);
  const shown = showAll ? free : free.slice(0, FREE_PREVIEW);
  const open = (id: string) =>
    router.push({
      pathname: '/comunica/coordinacion/acompanante/[id]',
      params: { id },
    });

  return (
    <>
      <Section title={`Quién acompaña · ${overview.companions.length}`}>
        {overview.companions.map((c) => (
          <CompanionRow
            key={c.person.id}
            companion={c}
            moments={moments}
            viewerId={viewerId}
            goal={overview.goal}
            onPress={() => open(c.person.id)}
          />
        ))}
        {overview.canAppoint ? (
          <NavRow
            key="appoint"
            icon="person.badge.plus"
            title="Nombrar acompañante"
            subtitle="Y elegir después a quién acompaña"
            onPress={() => setAppointing(true)}
          />
        ) : null}
      </Section>

      {free.length > 0 ? (
        <View style={styles.block}>
          <Section title={`Sin acompañante · ${free.length}`}>
            {shown.map((m) => (
              <PersonRow
                key={m.id}
                person={memberAsPerson(m)}
                subtitle={memberLine(m)}
                onPress={() => {
                  h.tap();
                  setAssignFor(m);
                }}
                accessibilityHint="Elige quién le acompaña"
                right={
                  <Text style={[styles.link, { color: t.accentText }]}>
                    Asignar
                  </Text>
                }
              />
            ))}
          </Section>
          {free.length > FREE_PREVIEW ? (
            <PressableFeedback
              onPress={() => {
                h.toggle();
                setShowAll((s) => !s);
              }}
              accessibilityRole="button"
              accessibilityState={{ expanded: showAll }}
              style={styles.tapTarget}
            >
              <Text style={[styles.link, { color: t.accentText }]}>
                {showAll ? 'Ver menos' : `Ver los ${free.length}`}
              </Text>
            </PressableFeedback>
          ) : null}
        </View>
      ) : (
        <View style={styles.allSet}>
          <IconSymbol
            name="checkmark.circle.fill"
            size={18}
            color={t.accentText}
          />
          <Text style={[styles.body, styles.flex, { color: t.textSecondary }]}>
            Todos los monitores tienen acompañante.
          </Text>
        </View>
      )}

      <AppointSheet
        visible={appointing}
        onClose={() => setAppointing(false)}
        onAppointed={(p) => {
          setAppointing(false);
          open(p.id);
        }}
      />
      <AssignCompanionSheet
        monitor={assignFor}
        overview={overview}
        onClose={() => setAssignFor(null)}
      />
    </>
  );
}

function CompanionRow({
  companion: c,
  moments,
  viewerId,
  goal,
  onPress,
}: {
  companion: Companion;
  moments: MomentsMap;
  viewerId: string;
  goal: number;
  onPress: () => void;
}) {
  const t = useComunicaTheme();
  const p = companionProgress(
    c.monitorIds,
    moments,
    viewerId,
    madridDay(comunicaNow()),
    goal,
  );
  const line = progressLine(p);
  return (
    <PersonRow
      person={memberAsPerson(c.person)}
      subtitle={[
        c.person.id === viewerId && c.monitorIds.length > 0 ? 'Tú' : null,
        accompaniedCount(c.monitorIds.length, c.person.id === viewerId),
      ]
        .filter(Boolean)
        .join(' · ')}
      onPress={onPress}
      accessibilityHint="Abre a quién acompaña y cómo va"
      marksLabel={line ?? ''}
      below={line ? <NoticeLine text={line} alert={!!p?.behind} /> : undefined}
      right={<IconSymbol name="chevron.right" size={16} color={t.textMuted} />}
    />
  );
}

const styles = StyleSheet.create({
  body: { ...typography.subhead },
  link: { ...typography.button },
  flex: { flex: 1 },
  block: { gap: 4 },
  tapTarget: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  allSet: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
