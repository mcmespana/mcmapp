// app/screens/McmPanelScreen.tsx
// WebView para mcmpanel.vercel.app — solo accesible para administradores.

import React from 'react';
import PanelWebView from '@/components/PanelWebView';
import { themeColors } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme';

const MCM_PANEL_URL = 'https://mcmpanel.vercel.app';

// Violeta oscuro — evoca "panel de administración", distinto del azul MCM.
const NOTCH_COLOR = '#4C1D95';

export default function McmPanelScreen() {
  const scheme = useColorScheme() ?? 'light';
  return (
    <PanelWebView
      url={MCM_PANEL_URL}
      title="MCM Panel"
      notchColor={NOTCH_COLOR}
      // El fondo del sistema, no blanco: el cristal de la barra no brilla.
      background={themeColors(scheme === 'dark').backgroundSunken}
    />
  );
}
