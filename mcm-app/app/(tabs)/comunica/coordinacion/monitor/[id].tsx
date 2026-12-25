// La ficha del monitor (plan 06). `?desde=grupo:<id>`: anterior/siguiente
// sobre los monitores de ese grupo; sin él, sobre «Tu equipo».
// `?apuntar=<id>` (el aviso del día siguiente): abre la hoja de escribir ese
// acompañamiento programado.

import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import MonitorScreen from '@/components/comunica/coordinacion/MonitorScreen';

export default function Monitor() {
  const { id, desde, apuntar } = useLocalSearchParams<{
    id: string;
    desde?: string;
    apuntar?: string;
  }>();
  return (
    <MonitorScreen
      monitorId={String(id)}
      from={desde || undefined}
      openPlan={apuntar || undefined}
    />
  );
}
