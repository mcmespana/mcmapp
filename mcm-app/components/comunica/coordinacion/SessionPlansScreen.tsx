// components/comunica/coordinacion/SessionPlansScreen.tsx
//
// «Sesión del sábado» (coordinación): las sesiones mandadas o programadas
// (de las dos últimas semanas en adelante) con cuántos monitores la han
// leído, «Preparar la sesión» y los horarios de la delegación.

import React from 'react';
import { Stack, useRouter } from 'expo-router';
import EmptyState from '@/components/ui/EmptyState';
import { comunicaNow } from '@/services/comunica';
import type { SessionPlanSummary } from '@/services/comunica/contract';
import { useSessionPlans } from '@/hooks/comunica/sessionPlans';
import { madridDay } from '@/utils/comunica/madrid';
import { dayLabel } from '@/utils/comunica/sessionPlans';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import AreaScreen from '../comun/AreaScreen';
import AreaState from '../comun/AreaState';
import NavRow from '../comun/NavRow';
import RecordCard from '../comun/RecordCard';
import Section from '../comun/Section';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { FORBIDDEN_COORDINATION } from './MonitorsRollScreen';

export function planStatusKicker(p: Pick<SessionPlanSummary, 'status'>) {
  return p.status === 'scheduled'
    ? { label: 'Programada', tone: 'info' as const }
    : p.status === 'sent'
      ? { label: 'Enviada', tone: 'positive' as const }
      : { label: 'Retirada', tone: 'neutral' as const };
}

export function readText(p: Pick<SessionPlanSummary, 'monitors' | 'read'>) {
  if (p.monitors === 0) return 'Ningún monitor en esos grupos';
  return `${p.read} de ${p.monitors} la han leído`;
}

export default function SessionPlansScreen() {
  const q = useSessionPlans();
  const t = useComunicaTheme();
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ title: 'Sesión del sábado' }} />
      <AreaState
        screen
        skeleton={{ kind: 'cards', lead: [48], label: true }}
        query={q}
        forbidden={FORBIDDEN_COORDINATION}
      >
        {(data) => {
          const today = madridDay(comunicaNow());
          const next = data.plans
            .filter((p) => p.date >= today)
            .sort((a, b) => a.date.localeCompare(b.date));
          const past = data.plans
            .filter((p) => p.date < today)
            .sort((a, b) => b.date.localeCompare(a.date));
          const card = (p: SessionPlanSummary) => (
            <RecordCard
              key={p.id}
              kicker={planStatusKicker(p)}
              title={p.title}
              day={p.date}
              capsuleTone={p.date < today ? 'neutral' : 'brand'}
              lines={[
                p.parts.map((x) => x.label).join(' · '),
                p.status === 'scheduled'
                  ? `Sale ${dayLabel(p.notice.day ?? p.date, today)} a las 9:00`
                  : readText(p),
              ]}
              cta="Ver quién la ha leído"
              onPress={() =>
                router.push({
                  pathname: '/comunica/coordinacion/sesion/[planId]',
                  params: { planId: p.id },
                })
              }
            />
          );
          return (
            <AreaScreen onRefresh={() => q.refetch()}>
              <AreaPrimaryButton
                label="Preparar la sesión"
                icon="plus"
                onPress={() =>
                  router.push('/comunica/coordinacion/nueva-sesion')
                }
              />
              {next.length ? (
                <Section title="Las que vienen" bare>
                  {next.map(card)}
                </Section>
              ) : (
                <EmptyState
                  icon="event"
                  title="No hay ninguna sesión preparada."
                  subtitle="Prepárala y les llega a los monitores de los grupos que elijas, con su actividad y sus documentos."
                  titleColor={t.text}
                  subtitleColor={t.textSecondary}
                  compact
                />
              )}
              <Section>
                <NavRow
                  icon="clock"
                  title="Horarios de la tarde"
                  subtitle="El de siempre y los especiales"
                  onPress={() => router.push('/comunica/coordinacion/horarios')}
                />
              </Section>
              {past.length ? (
                <Section title="Las dos últimas semanas" bare>
                  {past.map(card)}
                </Section>
              ) : null}
            </AreaScreen>
          );
        }}
      </AreaState>
    </>
  );
}
