/**
 * La barra de pestañas flotante en Android: dónde va y cuándo se quita.
 *
 * 1. **Dónde.** La vista nativa de `expo-native-compact-tabs` ya aparta la
 *    cápsula de la barra de navegación del sistema. Levantar además la vista
 *    `insets.bottom` contaba esa barra dos veces: con los tres botones la
 *    cápsula flotaba ~48dp más arriba y tapaba el «Empezar» del rato de
 *    oración (y cualquier botón pegado a la barra).
 *    Y la vista mide justo la cápsula: en Android `pointerEvents="box-none"`
 *    no llega a la vista nativa, y su rectángulo transparente se tragaba los
 *    toques de lo que asomaba encima y a los lados de la cápsula.
 * 2. **Cuándo se quita.** En Android la barra es una capa por encima del
 *    navegador: un modal u hoja de una pestaña se pinta DEBAJO de ella (en iOS
 *    el modal nativo la tapa). Toda ruta con `presentation` dentro de
 *    `app/(tabs)/` tiene que estar en `ANDROID_TABLESS_ROUTES`.
 */
import fs from 'fs';
import path from 'path';

import { CANTORAL_SLUGS } from '@/utils/eventRoutes';
import {
  ANDROID_EXPANDED_HORIZONTAL_INSET,
  ANDROID_PILL,
  ANDROID_TABLESS_ROUTES,
  compactTabBarFrame,
  hidesTabBarOnAndroid,
} from '@/utils/tabRoutes';

describe('compactTabBarFrame', () => {
  it('Android: pegada abajo y del tamaño de la cápsula expandida', () => {
    // Tres botones (48dp): cápsula de 58 + la barra de navegación debajo.
    expect(compactTabBarFrame('android', 48, 78)).toEqual({
      bottom: 0,
      left: 30,
      right: 30,
      height: 106,
    });
    // Sin barra de navegación la cápsula queda a 12dp del borde.
    expect(compactTabBarFrame('android', 0, 78)).toEqual({
      bottom: 0,
      left: 30,
      right: 30,
      height: 70,
    });
  });

  it('iOS: pegada abajo y a lo ancho, UIKit reserva el home indicator', () => {
    expect(compactTabBarFrame('ios', 34, 78)).toEqual({
      bottom: 0,
      left: 0,
      right: 0,
      height: 78,
    });
  });

  it('nunca se levanta por su cuenta (la vista nativa ya lo hace)', () => {
    for (const os of ['ios', 'android']) {
      expect(compactTabBarFrame(os, 48, 78).bottom).toBe(0);
    }
  });
});

// ── La cápsula de Android dentro de su vista ───────────────────────────────

/**
 * `targetSurfaceGeometry` de ExpoNativeCompactTabsView.kt, en dp. El
 * guardarraíl de abajo comprueba que el Kotlin sigue diciendo lo mismo.
 */
function nativePill(opts: {
  viewWidth: number;
  viewHeight: number;
  navBottom: number;
  inset: number;
  compact: boolean;
}) {
  const { viewWidth, viewHeight, navBottom, inset, compact } = opts;
  const expandedTarget = Math.max(viewWidth - inset * 2, 0);
  const target = compact ? Math.min(352, expandedTarget) : expandedTarget;
  const optical = compact ? 21 : 18;
  const width = Math.max(target - Math.min(optical, target / 2) * 2, 0);
  const height = compact ? 44 : 58;
  const bottomOffset = Math.max(navBottom, 12) + (compact ? 6 : 0);
  return {
    left: (viewWidth - width) / 2,
    top: viewHeight - bottomOffset - height,
    width,
    height,
  };
}

/** La cápsula en coordenadas de pantalla (y medida desde ARRIBA del todo). */
function pillOnScreen(
  screenW: number,
  screenH: number,
  frame: { bottom: number; left: number; right: number; height: number },
  navBottom: number,
  inset: number,
  compact: boolean,
) {
  const viewWidth = screenW - frame.left - frame.right;
  const viewTop = screenH - frame.bottom - frame.height;
  const p = nativePill({
    viewWidth,
    viewHeight: frame.height,
    navBottom,
    inset,
    compact,
  });
  return {
    view: { left: frame.left, top: viewTop, width: viewWidth },
    pill: { ...p, left: frame.left + p.left, top: viewTop + p.top },
  };
}

describe('la cápsula de Android llena su vista y no cambia de sitio', () => {
  const SCREENS = [360, 393, 411, 480, 800];
  const NAV = [0, 16, 24, 48];

  it('expandida: ocupa la vista de lado a lado y desde arriba', () => {
    for (const w of SCREENS) {
      for (const nav of NAV) {
        const frame = compactTabBarFrame('android', nav, 78);
        const { view, pill } = pillOnScreen(
          w,
          800,
          frame,
          nav,
          ANDROID_EXPANDED_HORIZONTAL_INSET,
          false,
        );
        expect(pill.left).toBeCloseTo(view.left);
        expect(pill.width).toBeCloseTo(view.width);
        expect(pill.top).toBeCloseTo(view.top);
      }
    }
  });

  it('en el mismo sitio y con el mismo tamaño que a pantalla completa', () => {
    // Referencia: la vista a lo ancho y con el inset por defecto (12).
    for (const w of SCREENS) {
      for (const nav of NAV) {
        for (const compact of [false, true]) {
          const fullWidth = {
            bottom: 0,
            left: 0,
            right: 0,
            height: 78 + nav,
          };
          const before = pillOnScreen(w, 800, fullWidth, nav, 12, compact);
          const after = pillOnScreen(
            w,
            800,
            compactTabBarFrame('android', nav, 78),
            nav,
            ANDROID_EXPANDED_HORIZONTAL_INSET,
            compact,
          );
          expect(after.pill.left).toBeCloseTo(before.pill.left);
          expect(after.pill.width).toBeCloseTo(before.pill.width);
          expect(after.pill.top).toBeCloseTo(before.pill.top);
          expect(after.pill.height).toBe(before.pill.height);
        }
      }
    }
  });

  it('compacta: cabe dentro de la vista', () => {
    for (const w of SCREENS) {
      for (const nav of NAV) {
        const { view, pill } = pillOnScreen(
          w,
          800,
          compactTabBarFrame('android', nav, 78),
          nav,
          ANDROID_EXPANDED_HORIZONTAL_INSET,
          true,
        );
        expect(pill.left).toBeGreaterThanOrEqual(view.left);
        expect(pill.left + pill.width).toBeLessThanOrEqual(
          view.left + view.width + 1e-9,
        );
        expect(pill.top).toBeGreaterThanOrEqual(view.top);
      }
    }
  });
});

it('las medidas de la cápsula siguen siendo las del Kotlin de la librería', () => {
  const kt = fs.readFileSync(
    path.join(
      __dirname,
      '..',
      'node_modules/expo-native-compact-tabs/android/src/main/java',
      'expo/modules/nativecompacttabs/ExpoNativeCompactTabsView.kt',
    ),
    'utf8',
  );
  // Si una versión nueva cambia esto, revisa `ANDROID_PILL` y
  // `compactTabBarFrame` (y el modelo `nativePill` de este test).
  for (const line of [
    'var expandedHorizontalInset = 12f',
    'var compactWidth = 352f',
    'val expandedTargetWidth = max(width - dp(expandedHorizontalInset) * 2f, 0f)',
    'min(dp(compactWidth), expandedTargetWidth)',
    'val opticalInset = dp(if (isCompact) 21f else 18f)',
    'val resolvedWidth = max(targetWidth - min(opticalInset, targetWidth / 2f) * 2f, 0f)',
    'val resolvedHeight = dp(if (isCompact) 44f else 58f)',
    'val compactLift = if (isCompact) dp(6f) else 0f',
    'val bottomOffset = max(navigationBottom, dp(12f)) + compactLift',
    'left = (width - resolvedWidth) / 2f,',
    'top = height - bottomOffset - resolvedHeight,',
  ]) {
    expect({ line, found: kt.includes(line) }).toEqual({ line, found: true });
  }
  expect(ANDROID_PILL).toEqual({
    height: 58,
    minBottom: 12,
    sideInset: 12,
    opticalInset: 18,
  });
  // Si algún día la vista respeta `pointerEvents`, recortarla ya no hace
  // falta (pero tampoco estorba).
  expect(kt.includes('ReactPointerEventsView')).toBe(false);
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
