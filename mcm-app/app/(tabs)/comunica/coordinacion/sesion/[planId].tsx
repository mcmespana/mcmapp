// Una sesión mandada (coordinación): quién la ha leído, recordar, corregir y
// retirar. `?aviso=` es lo que dijo el servidor al mandarla.

import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import SessionPlanDetailScreen from '@/components/comunica/coordinacion/SessionPlanDetailScreen';

export default function SesionCoordinacion() {
  const { planId, aviso } = useLocalSearchParams<{
    planId: string;
    aviso?: string;
  }>();
  return (
    <SessionPlanDetailScreen
      planId={String(planId ?? '')}
      notice={aviso || undefined}
    />
  );
}
