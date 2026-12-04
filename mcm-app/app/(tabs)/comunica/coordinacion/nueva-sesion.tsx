// «Preparar la sesión» (coordinación). Con `?planId=` corrige una ya mandada.

import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import SessionPlanComposer from '@/components/comunica/coordinacion/SessionPlanComposer';

export default function NuevaSesion() {
  const { planId } = useLocalSearchParams<{ planId?: string }>();
  return <SessionPlanComposer planId={planId || undefined} />;
}
