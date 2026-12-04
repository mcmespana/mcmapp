// components/comunica/sesion/SessionPlanHomeEntry.tsx
//
// La sesión del sábado en la portada del monitor: la de hoy o la próxima, con
// «Sin leer» o «Leída». Sin ninguna por delante, no sale nada (la portada no
// se llena de huecos vacíos).

import React from 'react';
import { useRouter } from 'expo-router';
import { comunicaNow } from '@/services/comunica';
import { useMySessionPlans } from '@/hooks/comunica/sessionPlans';
import { madridDay } from '@/utils/comunica/madrid';
import { dayLabel, featuredPlan } from '@/utils/comunica/sessionPlans';
import RecordCard from '../comun/RecordCard';
import Section from '../comun/Section';
import { planLine, readKicker } from './MySessionScreen';

export default function SessionPlanHomeEntry() {
  const router = useRouter();
  const q = useMySessionPlans();
  const today = madridDay(comunicaNow());
  const plan = q.data ? featuredPlan(q.data.plans, today) : null;
  if (!plan) return null;
  return (
    <Section title={`Sesión de ${dayLabel(plan.date, today)}`} bare>
      <RecordCard
        kicker={readKicker(plan)}
        title={plan.title}
        day={plan.date}
        lines={[planLine(plan)]}
        cta={plan.readAt ? 'Ver la sesión' : 'Leer la sesión'}
        onPress={() =>
          router.push({
            pathname: '/comunica/sesion/[planId]',
            params: { planId: plan.id },
          })
        }
      />
    </Section>
  );
}
