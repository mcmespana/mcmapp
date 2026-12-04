// Una sesión del sábado (el aviso `session_plan` lleva aquí).

import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { MySessionPlanScreen } from '@/components/comunica/sesion/MySessionScreen';

export default function SesionPlan() {
  const { planId } = useLocalSearchParams<{ planId: string }>();
  return <MySessionPlanScreen planId={String(planId ?? '')} />;
}
