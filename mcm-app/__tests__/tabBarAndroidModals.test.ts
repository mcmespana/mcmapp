/**
 * La barra de pestañas flotante en Android: dónde va y cuándo se quita.
 *
 * 1. **Dónde.** La vista nativa de `expo-native-compact-tabs` ya aparta la
 *    cápsula de la barra de navegación del sistema. Levantar además la vista
 *    `insets.bottom` contaba esa barra dos veces: con los tres botones la
 *    cápsula flotaba ~48dp más arriba y tapaba el «Empezar» del rato de
 *    oración (y cualquier botón pegado a la barra).
 * 2. **Cuándo se quita.** En Android la barra es una capa por encima del
 *    navegador: un modal u hoja de una pestaña se pinta DEBAJO de ella (en iOS
 *    el modal nativo la tapa). Toda ruta con `presentation` dentro de
 *    `app/(tabs)/` tiene que estar en `ANDROID_TABLESS_ROUTES`.
 */
import fs from 'fs';
import path from 'path';

import { CANTORAL_SLUGS } from '@/utils/eventRoutes';
import {
  ANDROID_TABLESS_ROUTES,
  compactTabBarFrame,
  hidesTabBarOnAndroid,
} from '@/utils/tabRoutes';

describe('compactTabBarFrame', () => {
  it('Android: pegada abajo y crece lo que mide la barra de navegación', () => {
    expect(compactTabBarFrame('android', 48, 78)).toEqual({
      bottom: 0,
      height: 126,
    });
    expect(compactTabBarFrame('android', 0, 78)).toEqual({
      bottom: 0,
      height: 78,
    });
  });

  it('iOS: pegada abajo, UIKit reserva el home indicator por dentro', () => {
    expect(compactTabBarFrame('ios', 34, 78)).toEqual({
      bottom: 0,
      height: 78,
    });
  });

  it('nunca se levanta por su cuenta (la vista nativa ya lo hace)', () => {
    for (const os of ['ios', 'android']) {
      expect(compactTabBarFrame(os, 48, 78).bottom).toBe(0);
    }
  });
});

describe('hidesTabBarOnAndroid', () => {
  it('quita la barra en los modales del cantoral', () => {
    expect(hidesTabBarOnAndroid('/cancionero/pantalla-completa')).toBe(true);
    expect(hidesTabBarOnAndroid('/cancionero/editar')).toBe(true);
    expect(hidesTabBarOnAndroid('/cancionero/ordenar')).toBe(true);
    expect(hidesTabBarOnAndroid('/cancionero/afinador?x=1')).toBe(true);
  });

  it('y en las hojas de Comunica, con parámetro o sin él', () => {
    expect(hidesTabBarOnAndroid('/comunica/documentos/subir')).toBe(true);
    expect(hidesTabBarOnAndroid('/comunica/calendario/sesion/abc123')).toBe(
      true,
    );
  });

  it('la deja en las pantallas normales', () => {
    for (const p of [
      '/',
      '/cancionero',
      '/cancionero/cancion',
      '/contigo/temporizador',
      '/comunica/documentos',
      '/comunica/calendario',
      '/comunica/documentos/abc',
    ]) {
      expect(hidesTabBarOnAndroid(p)).toBe(false);
    }
  });
});

// ── Guardarraíl: cada modal de una pestaña está en la lista ────────────────

const TABS_DIR = path.join(__dirname, '..', 'app', '(tabs)');

/** `<Stack.Screen name=… options={{ … presentation: '…' … }}` de un layout. */
function modalRoutesOf(tab: string): string[] {
  const file = path.join(TABS_DIR, tab, '_layout.tsx');
  if (!fs.existsSync(file)) return [];
  const src = fs.readFileSync(file, 'utf8');
  const out: string[] = [];
  const screenRe = /<Stack\.Screen\b([\s\S]*?)\/>/g;
  for (const m of src.matchAll(screenRe)) {
    const block = m[1];
    if (!/presentation:\s*'[a-zA-Z]+'/.test(block)) continue;
    const literal = block.match(/name="([^"]+)"/);
    const slug = block.match(/name=\{CANTORAL_SLUGS\.(\w+)\}/);
    const name = literal
      ? literal[1]
      : slug
        ? CANTORAL_SLUGS[slug[1] as keyof typeof CANTORAL_SLUGS]
        : null;
    if (name == null) {
      throw new Error(`${tab}/_layout.tsx: no sé leer el name de un modal`);
    }
    out.push(`${tab}/${name}`.replace(/\/index$/, ''));
  }
  return out;
}

it('todas las rutas con `presentation` de una pestaña van sin barra en Android', () => {
  const tabs = fs
    .readdirSync(TABS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  const modals = tabs.flatMap(modalRoutesOf);
  // Que el guardarraíl lea algo de verdad.
  expect(modals).toEqual(
    expect.arrayContaining([
      'cancionero/pantalla-completa',
      'comunica/documentos/subir',
    ]),
  );
  for (const route of modals) {
    const sample = `/${route.replace(/\[[^\]]+\]/g, 'x')}`;
    expect({ route, hidden: hidesTabBarOnAndroid(sample) }).toEqual({
      route,
      hidden: true,
    });
  }
  // Y la lista no arrastra rutas que ya no son modales.
  expect([...ANDROID_TABLESS_ROUTES].sort()).toEqual([...modals].sort());
});
