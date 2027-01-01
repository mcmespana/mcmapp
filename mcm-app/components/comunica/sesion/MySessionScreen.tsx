// components/comunica/sesion/MySessionScreen.tsx
//
// La sesión del sábado, vista por el monitor (docs/funcionalidades/
// SESION_MONITORES.md): solo las partes de SUS grupos, cada una con su
// actividad y sus documentos (enlaces que abren Google Docs, Drive o el PDF),
// y el horario de la tarde con en qué punto está.
//
//   · Abrirla la marca «abierta» (coordinación ve quién la ha visto).
//   · «Ya la he leído» la marca leída: se quita la Live Activity «sin leer»
//     en el momento, sin esperar a que suba (va por la cola).
//
// `MySessionsScreen` es la entrada (la Live Activity y la portada llevan
// aquí): con una sola sesión por delante, la enseña directamente.

import React, { useEffect, useRef } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import EmptyState from '@/components/ui/EmptyState';
import typography from '@/constants/typography';
import { comunicaNow } from '@/services/comunica';
import type { MySessionPlan } from '@/services/comunica/contract';
import {
  useMarkSessionPlan,
  useMySessionPlans,
} from '@/hooks/comunica/sessionPlans';
import { useFlushOutboxOnMount } from '@/hooks/comunica/useOutbox';
import { h } from '@/utils/haptics';
import { madridDay, madridTime } from '@/utils/comunica/madrid';
import {
  dayLabel,
  docsCount,
  docsText,
  longDay,
} from '@/utils/comunica/sessionPlans';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import AreaScreen from '../comun/AreaScreen';
import AreaState from '../comun/AreaState';
import BottomActionBar from '../comun/BottomActionBar';
import NavRow from '../comun/NavRow';
import RecordCard from '../comun/RecordCard';
import Section from '../comun/Section';
import StatusChip from '../comun/StatusChip';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import ScheduleTimeline from './ScheduleTimeline';

const FORBIDDEN = {
  title: 'La sesión del sábado es de los monitores.',
  subtitle: 'Si crees que deberías verla, avisa a tu coordinación.',
};

/** Lo que dice la tarjeta de una sesión: para quién y cuántos documentos. */
export function planLine(plan: MySessionPlan): string {
  const who = plan.parts.map((p) => p.label).join(' · ');
  return [who, docsText(docsCount(plan.parts))].filter(Boolean).join(' · ');
}

export function readKicker(plan: MySessionPlan) {
  return plan.readAt
    ? { label: 'Leída', tone: 'positive' as const }
    : { label: 'Sin leer', tone: 'warning' as const };
}

/** Las de hoy en adelante, la más cercana primero. */
const upcoming = (plans: readonly MySessionPlan[], today: string) =>
  plans
    .filter((p) => p.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));

export function MySessionsScreen() {
  const q = useMySessionPlans();
  useFlushOutboxOnMount();
  return (
    <>
      <Stack.Screen options={{ title: 'Sesión del sábado' }} />
      <AreaState
        screen
        skeleton={{ kind: 'sections', lead: [48] }}
        query={q}
        forbidden={FORBIDDEN}
      >
        {(data) => {
          const today = madridDay(comunicaNow());
          const next = upcoming(data.plans, today);
          if (next.length === 1) {
            return <PlanView plan={next[0]!} refetch={() => q.refetch()} />;
          }
          return <PlanList plans={next} refetch={() => q.refetch()} />;
        }}
      </AreaState>
    </>
  );
}

function PlanList({
  plans,
  refetch,
}: {
  plans: MySessionPlan[];
  refetch: () => Promise<unknown>;
}) {
  const t = useComunicaTheme();
  const router = useRouter();
  const today = madridDay(comunicaNow());
  return (
    <AreaScreen onRefresh={refetch}>
      {plans.length === 0 ? (
        <EmptyState
          icon="event"
          title="Aún no tienes ninguna sesión."
          subtitle="Cuando coordinación mande la del sábado, la verás aquí y te llegará un aviso."
          titleColor={t.text}
          subtitleColor={t.textSecondary}
          compact
        />
      ) : (
        <Section bare>
          {plans.map((p) => (
            <RecordCard
              key={p.id}
              kicker={readKicker(p)}
              title={p.title}
              day={p.date}
              lines={[`Sesión de ${dayLabel(p.date, today)}`, planLine(p)]}
              cta="Ver la sesión"
              onPress={() =>
                router.push({
                  pathname: '/comunica/sesion/[planId]',
                  params: { planId: p.id },
                })
              }
            />
          ))}
        </Section>
      )}
    </AreaScreen>
  );
}

export function MySessionPlanScreen({ planId }: { planId: string }) {
  const q = useMySessionPlans();
  const t = useComunicaTheme();
  useFlushOutboxOnMount();
  return (
    <>
      <Stack.Screen options={{ title: 'Sesión' }} />
      <AreaState
        screen
        skeleton={{ kind: 'sections', lead: [48] }}
        query={q}
        forbidden={FORBIDDEN}
      >
        {(data) => {
          const plan = data.plans.find((p) => p.id === planId);
          return plan ? (
            <PlanView plan={plan} refetch={() => q.refetch()} />
          ) : (
            <AreaScreen onRefresh={() => q.refetch()}>
              <EmptyState
                icon="event"
                title="Esta sesión ya no está."
                subtitle="Puede que coordinación la haya retirado o que ya haya pasado."
                titleColor={t.text}
                subtitleColor={t.textSecondary}
                compact
              />
            </AreaScreen>
          );
        }}
      </AreaState>
    </>
  );
}

function PlanView({
  plan,
  refetch,
}: {
  plan: MySessionPlan;
  refetch: () => Promise<unknown>;
}) {
  const t = useComunicaTheme();
  const mark = useMarkSessionPlan();
  const now = comunicaNow();
  const today = madridDay(now);

  // Abrirla ya cuenta (una vez).
  const seenSent = useRef<string | null>(null);
  useEffect(() => {
    if (plan.seenAt || seenSent.current === plan.id) return;
    seenSent.current = plan.id;
    void mark(plan.id, 'seen').then((ok) => {
      if (!ok) seenSent.current = null;
    });
  }, [plan.id, plan.seenAt, mark]);

  const markRead = () => {
    h.formSuccess();
    void mark(plan.id, 'read');
  };

  return (
    <AreaScreen
      onRefresh={refetch}
      footer={
        plan.readAt ? undefined : (
          <BottomActionBar>
            <AreaPrimaryButton
              label="Ya la he leído"
              icon="checkmark.circle.fill"
              haptic={false}
              onPress={markRead}
            />
          </BottomActionBar>
        )
      }
    >
      <View style={styles.head}>
        <View style={styles.headLine}>
          <Text style={[styles.day, { color: t.textSecondary }]}>
            {longDay(plan.date)}
            {plan.date === today ? ' · hoy' : ''}
          </Text>
          <StatusChip {...readKicker(plan)} />
        </View>
        <Text
          style={[styles.title, { color: t.text }]}
          accessibilityRole="header"
        >
          {plan.title}
        </Text>
      </View>

      {plan.parts.map((part) => (
        <Section key={part.id} title={`Para ${part.label}`}>
          {part.title || part.note ? (
            <View style={styles.part}>
              {part.title && part.title !== plan.title ? (
                <Text style={[styles.partTitle, { color: t.text }]}>
                  {part.title}
                </Text>
              ) : null}
              {part.note ? (
                <Text style={[styles.note, { color: t.text }]} selectable>
                  {part.note}
                </Text>
              ) : null}
            </View>
          ) : null}
          {part.docs.map((d) => (
            <NavRow
              key={d.url}
              icon="doc.text"
              title={d.label}
              subtitle={hostOf(d.url)}
              onPress={() => {
                h.tap();
                void Linking.openURL(d.url).catch(() => undefined);
              }}
            />
          ))}
          {!part.title && !part.note && part.docs.length === 0 ? (
            <Text
              style={[styles.part, styles.note, { color: t.textSecondary }]}
            >
              Sin actividad ni documentos para esta parte.
            </Text>
          ) : null}
        </Section>
      ))}

      <Section title="Horario de la tarde">
        <ScheduleTimeline
          date={plan.date}
          schedule={plan.schedule}
          now={now.getTime()}
        />
      </Section>

      {plan.readAt ? (
        <Text style={[styles.readAt, { color: t.textSecondary }]}>
          La marcaste como leída{' '}
          {dayLabel(madridDay(new Date(plan.readAt)), today)} a las{' '}
          {madridTime(plan.readAt)}.
        </Text>
      ) : null}
    </AreaScreen>
  );
}

/** «docs.google.com» (sin «www.»): de dónde es el enlace. */
function hostOf(url: string): string {
  const m = /^https:\/\/([^/?#]+)/i.exec(url);
  return m ? m[1]!.replace(/^www\./, '') : '';
}

const styles = StyleSheet.create({
  head: { gap: 6, paddingHorizontal: 4 },
  headLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  day: { ...typography.subhead, flexShrink: 1 },
  title: { ...typography.h2 },
  part: { padding: 16, gap: 8 },
  partTitle: { ...typography.title },
  note: { ...typography.body },
  readAt: { ...typography.caption, paddingHorizontal: 4 },
});
