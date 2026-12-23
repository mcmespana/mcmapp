// A quién acompaña una persona y cómo van (solo acompañamiento).

import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import CompanionScreen from '@/components/comunica/coordinacion/CompanionScreen';

export default function Acompanante() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CompanionScreen companionId={String(id)} />;
}
