// «Acompañamiento» (BACKLOG §Q): solo quien acompaña. `?ver=todos`: la pestaña
// de toda la delegación.

import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import AccompaniedScreen from '@/components/comunica/coordinacion/AccompaniedScreen';

export default function Acompanados() {
  const { ver } = useLocalSearchParams<{ ver?: string }>();
  return <AccompaniedScreen initialTab={ver === 'todos' ? 'all' : 'mine'} />;
}
