// app/screens/ComunicaGestionScreen.tsx
// WebView para movimientoconsolacion.sinergiacrm.org (área de gestión/monitores)
// Inyecta JS para ocultar elementos de login de la web.

import React from 'react';
import PanelWebView from '@/components/PanelWebView';

const GESTION_URL = 'https://movimientoconsolacion.sinergiacrm.org/';

// Gris azulado de Gestión.
const NOTCH_COLOR = '#607D8B';

// Oculta elementos decorativos de login en la web de SinergíaCRM
const INJECTED_CSS = `
  .p_login_top,
  .p_login_bottom {
    display: none !important;
  }
`;

// JS inyectado SOLO para ocultar elementos de login (ya no detecta color)
const INJECTED_JAVASCRIPT = `
  (function() {
    function hideElements() {
      const els = document.querySelectorAll('.p_login_top, .p_login_bottom');
      els.forEach(el => {
        el.style.display = 'none';
        el.style.visibility = 'hidden';
        el.style.height = '0';
        el.style.overflow = 'hidden';
      });
    }
    const style = document.createElement('style');
    style.textContent = \`${INJECTED_CSS}\`;
    document.head.appendChild(style);
    hideElements();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', hideElements);
    }
    const observer = new MutationObserver(hideElements);
    observer.observe(document.body, { childList: true, subtree: true });
    let attempts = 0;
    const interval = setInterval(() => {
      hideElements();
      if (++attempts > 20) clearInterval(interval);
    }, 100);
  })();
  true;
`;

export default function ComunicaGestionScreen() {
  return (
    <PanelWebView
      url={GESTION_URL}
      title="Comunica Gestión"
      notchColor={NOTCH_COLOR}
      injectedJavaScript={INJECTED_JAVASCRIPT}
    />
  );
}
