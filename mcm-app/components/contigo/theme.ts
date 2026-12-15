// ── Contigo theme tokens — used across all contigo screens ──
// Warm, calm palette inspired by the Contigo Redesign mockups.

export const WARM_LIGHT = {
  bg: '#FAF6F0',
  bgDeep: '#F2EAD9',
  bgCard: '#FFFFFF',
  accent: '#C4922A',
  /**
   * El mismo dorado, oscurecido hasta que se puede LEER (2026-09-09).
   *
   * `accent` está pensado para rellenos: fondos de pastilla, bordes, el punto
   * del calendario, la barra del teaser. Como color de texto no llega: da
   * 2,60:1 sobre el fondo cálido de la sección, por debajo del 4,5:1 mínimo e
   * incluso del 3:1 de los elementos no textuales — y aun así pintaba el
   * kicker "EVANGELIO DEL DÍA", la cita, el CTA, el día de hoy del calendario
   * y la cita de `ReadingCard`. Es el mismo fallo que el azul de marca en
   * oscuro (§H4 de PLAN_DISENO): un color de marca vale como relleno y no como
   * primer plano.
   *
   * `#876208` conserva tono (43°) y saturación y solo baja luminosidad, así
   * que sigue siendo el dorado de Contigo: 5,16:1 sobre `bg`, 5,55:1 sobre
   * `bgCard` y 4,64:1 sobre `bgDeep`. En oscuro no hacía falta tocar nada
   * (`#DAA520` ya da 7,98:1), así que allí `accentText` es el propio `accent`
   * y el par se usa igual en los dos modos.
   *
   * Hay un trinquete en `__tests__/designTokens.test.ts` que lo comprueba.
   */
  accentText: '#876208',
  accentLight: 'rgba(196,146,42,0.10)',
  accentMid: 'rgba(196,146,42,0.22)',
  blue: '#2563EB',
  blueLight: 'rgba(37,99,235,0.10)',
  green: '#3A7D44',
  greenLight: 'rgba(58,125,68,0.10)',
  purple: '#7C3AED',
  purpleLight: 'rgba(124,58,237,0.10)',
  fire: '#EA580C',
  text: '#1C1610',
  textSec: '#7A6550',
  /**
   * DECORATIVO: placeholders, iconos inactivos y chevrones. NO vale para texto
   * que haya que leer: da 2,33:1 sobre `bg` y 2,10:1 sobre `bgDeep`. Subirlo no
   * lo arregla (para llegar a 4,5:1 sobre `bgDeep` hay que bajar a ~`#7A644D`,
   * que es justo `textSec` y se perdería el escalón), así que el texto pequeño
   * —etiquetas, leyendas, fechas, subtítulos— usa `textSec` (5,13:1).
   */
  textMuted: '#B5A08A',
  border: 'rgba(196,146,42,0.13)',
  shadow: 'rgba(100,70,20,0.08)',
  /**
   * Fondo de pantalla de las tres hermanas (inicio, guardados, examen): de `bg`
   * al beige profundo. Estaba escrito a mano en cada pantalla, y la del examen
   * había derivado a `#FBF7F1` de inicio.
   */
  bgGradient: ['#FAF6F0', '#F0E8D8'] as const,
  /** La tarjeta de «Tu año» en temporada: dorado de Contigo, con luz. */
  recapGradient: ['#E8B44A', '#B07D1E'] as const,
  /**
   * Cuadritos de «Tu año», de nada a los tres hábitos. Escalones que se
   * distinguen: antes el de un hábito era casi igual que el vacío.
   */
  recapLevels: [
    'rgba(196,146,42,0.10)',
    'rgba(196,146,42,0.42)',
    'rgba(196,146,42,0.75)',
    '#8A5F12',
  ] as const,
} as const;

export const WARM_DARK = {
  bg: '#1A1712',
  bgDeep: '#100F0C',
  bgCard: '#26221C',
  accent: '#DAA520',
  /** En oscuro el acento ya se lee (7,98:1): mismo color. Ver `WARM_LIGHT`. */
  accentText: '#DAA520',
  accentLight: 'rgba(218,165,32,0.12)',
  accentMid: 'rgba(218,165,32,0.25)',
  blue: '#60A5FA',
  blueLight: 'rgba(96,165,250,0.12)',
  green: '#6DBF7E',
  greenLight: 'rgba(109,191,126,0.12)',
  purple: '#A78BFA',
  purpleLight: 'rgba(167,139,250,0.12)',
  fire: '#FB923C',
  text: '#F5EFE3',
  textSec: '#A09A8A',
  /** Decorativo, igual que en `WARM_LIGHT`: 3,02:1 sobre `bg`. No para texto. */
  textMuted: '#6B6358',
  border: 'rgba(218,165,32,0.12)',
  shadow: 'rgba(0,0,0,0.25)',
  bgGradient: ['#1A1712', '#100F0C'] as const,
  recapGradient: ['#C9962C', '#7A5512'] as const,
  recapLevels: [
    'rgba(218,165,32,0.12)',
    'rgba(218,165,32,0.38)',
    'rgba(218,165,32,0.68)',
    '#F0C14B',
  ] as const,
} as const;

export type WarmTheme = {
  bg: string;
  bgDeep: string;
  bgCard: string;
  accent: string;
  /** El acento cuando pinta TEXTO o iconos. Ver el docblock de `WARM_LIGHT`. */
  accentText: string;
  accentLight: string;
  accentMid: string;
  blue: string;
  blueLight: string;
  green: string;
  greenLight: string;
  purple: string;
  purpleLight: string;
  fire: string;
  text: string;
  textSec: string;
  textMuted: string;
  border: string;
  shadow: string;
  /** Fondo en degradado de las pantallas de Contigo. */
  bgGradient: readonly [string, string];
  recapGradient: readonly [string, string];
  recapLevels: readonly [string, string, string, string];
};

export const warm = (isDark: boolean): WarmTheme =>
  (isDark ? WARM_DARK : WARM_LIGHT) as WarmTheme;

// ── Habit definitions ──
export const HABITS = {
  evangelio: {
    icon: 'menu-book',
    label: 'Evangelio',
    light: '#2563EB',
    dark: '#60A5FA',
    grad: ['#3B82F6', '#1D4ED8'] as const,
  },
  oracion: {
    icon: 'self-improvement',
    label: 'Oración',
    light: '#C4922A',
    dark: '#DAA520',
    grad: ['#E8A838', '#C4922A'] as const,
  },
  revision: {
    icon: 'search',
    label: 'Revisión',
    light: '#7C3AED',
    dark: '#A78BFA',
    grad: ['#8B5CF6', '#6D28D9'] as const,
  },
} as const;

export type HabitKey = keyof typeof HABITS;

export const habitColor = (key: HabitKey, isDark: boolean) =>
  isDark ? HABITS[key].dark : HABITS[key].light;

// ── Date helpers ──
export const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const DAYS_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];
export const MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
export const MONTHS_CAP = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export function offsetDate(base: string, delta: number): string {
  const [y, m, d] = base.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return [
    dt.getFullYear(),
    String(dt.getMonth() + 1).padStart(2, '0'),
    String(dt.getDate()).padStart(2, '0'),
  ].join('-');
}

export function formatDateLong(ds: string): string {
  const [y, m, d] = ds.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${DAYS_ES[dt.getDay()]}, ${d} de ${MONTHS_ES[m - 1]}`;
}

/**
 * Últimos `n` días TERMINANDO en `todayStr` (hoy siempre el último).
 * No se reinicia cada lunes: la racha se lee
 * como una ventana móvil, que es lo que de verdad refleja el hábito.
 */
export function getRollingDays(todayStr: string, n = 7): string[] {
  return Array.from({ length: n }, (_, i) => offsetDate(todayStr, i - (n - 1)));
}

/** Inicial del día de la semana (L M X J V S D) de una fecha 'YYYY-MM-DD'. */
export function weekdayLetter(ds: string): string {
  const [y, m, d] = ds.split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay(); // 0 = domingo
  return WEEKDAYS[(dow + 6) % 7];
}

export function buildCalendar(ds: string) {
  const [y, m] = ds.split('-').map(Number);
  const dim = new Date(y, m, 0).getDate();
  const first = new Date(y, m - 1, 1).getDay();
  const offset = (first + 6) % 7; // Monday-first
  const cells: (number | null)[] = Array(offset).fill(null);
  for (let i = 1; i <= dim; i++) cells.push(i);
  return { cells, year: y, month: m, dim };
}

// ── Rato de oración (temporizador) ──
/**
 * La pantalla del rato de oración en marcha es SIEMPRE de noche, también con
 * el móvil en modo claro: es una capilla a media luz, no una pantalla de
 * ajustes. Es el mismo dorado de Contigo sobre un fondo casi negro y cálido.
 *
 * Contrastes sobre `bg` (#14110D): `text` 16,9:1 · `textSec` 8,4:1 ·
 * `accent` 9,9:1. `textFaint` es DECORATIVO (no para leer).
 */
export const PRAYER_NIGHT = {
  bg: '#14110D',
  bgGradient: ['#211C15', '#14110D', '#0B0907'] as const,
  text: '#F5EFE3',
  textSec: '#B7AD9C',
  textFaint: 'rgba(245,239,227,0.38)',
  accent: '#E8B44A',
  /** Tinta sobre un relleno `accent`. */
  onAccent: '#1C1610',
  glow: 'rgba(232,180,74,0.10)',
  glowCore: 'rgba(232,180,74,0.14)',
  ringTrack: 'rgba(245,239,227,0.10)',
  surface: 'rgba(255,248,235,0.06)',
  surfaceActive: 'rgba(232,180,74,0.16)',
  border: 'rgba(245,239,227,0.12)',
} as const;

/**
 * Las siete familias de la rueda de emociones («¿Qué te llevas de tu
 * oración?», pantalla de oración y final del temporizador), en el orden de la
 * rueda. Paleta pastel hecha a propósito (2026-12-16): misma luminosidad en
 * todas, los tonos repartidos por el círculo cromático para que ninguna
 * familia «grite» más que otra.
 *   · `color`: el relleno pastel (burbujas, celdas del calendario, leyenda).
 *   · `tone`: el mismo tono más vivo (los gajos de la rueda).
 *   · `iconColor`: la tinta, para texto e iconos sobre `color` o `tone`
 *     (≥ 4,5:1 sobre `color` y ≥ 3:1 sobre `tone`; lo vigila
 *     `__tests__/emotionWheel.test.ts`).
 * En oscuro, la burbuja es `tone` translúcido con el texto en `color`.
 */
export const PRAYER_EMOTIONS = [
  {
    id: 'fear',
    label: 'Miedo',
    icon: 'air',
    color: '#DDD5F6',
    tone: '#A996E2',
    iconColor: '#46358A',
  },
  {
    id: 'surprise',
    label: 'Sorpresa',
    icon: 'auto-awesome',
    color: '#FBDCC6',
    tone: '#EEA676',
    iconColor: '#83400F',
  },
  {
    id: 'joy',
    label: 'Alegría',
    icon: 'wb-sunny',
    color: '#F8E7AA',
    tone: '#E6BE52',
    iconColor: '#6B5206',
  },
  {
    id: 'calm',
    label: 'Calma',
    icon: 'waves',
    color: '#CBECDF',
    tone: '#76C3A5',
    iconColor: '#1B5E4A',
  },
  {
    id: 'sadness',
    label: 'Tristeza',
    icon: 'water-drop',
    color: '#D0E1F4',
    tone: '#89B1DC',
    iconColor: '#244A77',
  },
  {
    id: 'disgust',
    label: 'Asco',
    icon: 'block',
    color: '#DEE9C6',
    tone: '#A5BF74',
    iconColor: '#435A1C',
  },
  {
    id: 'anger',
    label: 'Ira',
    icon: 'local-fire-department',
    color: '#F7D2CE',
    tone: '#E3877E',
    iconColor: '#882B24',
  },
] as const;

// ── Lecturas para seguir creciendo ──
/**
 * Portadas generadas para los libros sin imagen: telas de encuadernación
 * (granate, verde botella, azul tinta, ocre, ciruela). El título va encima en
 * `BOOK_COVER_INK` (crema); todas dan más de 4,5:1 con ella.
 */
export const BOOK_COVERS = [
  ['#7A2E2A', '#4E1B19'],
  ['#2F5D4A', '#1B3A2D'],
  ['#2C4566', '#1A2B42'],
  ['#9A6B22', '#6B4712'],
  ['#5B3354', '#3A1F36'],
] as const;
export const BOOK_COVER_INK = '#F6EBD6';
/** El lomo: una sombra hacia el borde izquierdo, como un libro de verdad. */
export const BOOK_SPINE = ['rgba(0,0,0,0.28)', 'rgba(0,0,0,0)'] as const;
