/**
 * Registry de eventos (Jubileo, encuentros, retiros, etc.).
 *
 * Documentación completa: /docs/funcionalidades/EVENTOS.md en la raíz del monorepo.
 *
 * ── Resumen para añadir un evento nuevo ──
 * 1. Duplica JUBILEO más abajo y cámbiale `id`, `title`, `tintColor`,
 *    `firebasePrefix` y las `sections`.
 *    · Jubileo vive en `jubileo/` (raíz de Firebase).
 *    · Eventos creados desde el panel MCM viven en
 *      `activities/<nombreDelEvento>/`.
 * 2. Regístralo en `EVENTS` con su `id` como clave.
 * 3. Sube los datos a Firebase bajo `<firebasePrefix>/<section.firebaseKey>`
 *    (el panel MCM ya lo hace).
 * 4. Añade un ítem en `getAllNavigationItems` de `MasHomeScreen` con
 *    `target: 'JubileoHome'` y `eventId: '<id>'`.
 *
 * No hace falta tocar ninguna sub-pantalla: todas leen `eventId` del
 * route y resuelven su path de Firebase desde este registry.
 *
 * Secciones ocultas: cualquier sección con `hidden: true` en la config
 * local o con `hidden: true` en el nodo Firebase queda oculta en el hub.
 */
import type { ComponentProps } from 'react';
import type { ImageSourcePropType } from 'react-native';
import type { MaterialIcons } from '@/components/ui/icons';
import type { EventAccessRule } from '@/utils/eventAccess';

export interface EventSection {
  label: string;
  subtitle?: string;
  emoji: string;
  materialIcon?: ComponentProps<typeof MaterialIcons>['name'];
  /**
   * Nombre de la pantalla a la que navegar en MasStackParamList. Opcional:
   * las secciones-enlace (`url`) no navegan a ninguna pantalla.
   */
  target?: string;
  /**
   * Enlace externo. Si está presente, la tarjeta abre la URL con
   * `Linking.openURL` en vez de navegar a `target` (ej. una lista de Google
   * Maps). Reutilizable para cualquier sección que sea solo un enlace.
   */
  url?: string;
  tintColor: string;
  /**
   * Slug de Firebase relativo al `firebasePrefix` del evento.
   * Ej.: 'horario' → path final `jubileo/horario` o
   * `activities/evento2027/horario`. Si se omite, la sub-pantalla no
   * intenta leer Firebase con el prefijo del evento.
   */
  firebaseKey?: string;
  /**
   * Oculta la sección en el hub del evento. Equivale al flag `hidden`
   * que el panel MCM puede poner en el nodo Firebase. Si falta, false.
   */
  hidden?: boolean;
}

export interface EventConfig {
  /** Identificador único (también usado como prefijo de cache). */
  id: string;
  /** Título mostrado en el header del stack. */
  title: string;
  /** Color de acento del evento (header, accent bars del hub). */
  tintColor: string;
  /**
   * Logo/emblema del evento que se muestra en el hero del hub. Si falta, el
   * hero usa el emblema-placeholder (icono `auto-awesome`).
   * Ej.: `require('@/assets/alzalamirada.png')`.
   */
  heroImage?: ImageSourcePropType;
  /**
   * Logo dibujado con código (SVG como texto), alternativa a `heroImage` para
   * eventos sin logo de verdad. Normalmente llega de `_meta.heroSvg` en Firebase.
   * `currentColor` se pinta con la tinta del hero. Ver `utils/eventHeroSvg.ts`.
   */
  heroSvg?: string;
  /**
   * Prefijo de Firebase Realtime Database para todas las secciones.
   * · Jubileo: `jubileo` (raíz).
   * · Eventos del panel MCM: `activities/<nombre>` (ej.
   *   `activities/evento2027`).
   */
  firebasePrefix: string;
  /**
   * Estado del evento:
   * · `active`   → evento destacado (modo evento): tab propia + botón Home +
   *   banner en la Home. Es el `ACTIVE_EVENT_ID`.
   * · `archived` → evento pasado: accesible en "Más > Eventos pasados".
   * Si falta, se trata como activo de cara al catálogo.
   */
  status?: 'active' | 'archived';
  /** Subtítulo del banner destacado de la Home (modo evento). */
  bannerText?: string;
  /**
   * Lema del encuentro, al pie del hub. Si falta, no se pinta nada: el hub es
   * genérico y no puede enseñar el lema de otro evento.
   */
  motto?: string;
  /**
   * Categorías de la pantalla de Grupos que se ocultan en este evento
   * (ej. `['Alojamiento']`). La comparación ignora mayúsculas y acentos.
   * Si falta, se muestran todas las categorías.
   */
  hiddenGroupCategories?: string[];
  /**
   * Nombre del tab de expo-router que representa este evento (ej.
   * `'visitapapa'`). Lo usa el banner de la Home para el gating de visibilidad
   * (solo se muestra si el perfil tiene acceso al tab o al botón Home).
   * Vacío/ausente = sin tab propio (evento solo accesible desde "Más").
   */
  tabId?: string;
  /**
   * Acceso solo para inscritos (`activities/<id>/_meta.access`, lo pone el
   * panel). Ausente = abierto, como siempre. Ver `utils/eventAccess.ts` y
   * «Eventos restringidos» en `docs/funcionalidades/EVENTOS.md`.
   */
  access?: EventAccessRule;
  sections: EventSection[];
}

// ─── Eventos ─────────────────────────────────────────────────────────

export const JUBILEO: EventConfig = {
  id: 'jubileo',
  title: 'Jubileo',
  tintColor: '#A3BD31',
  firebasePrefix: 'jubileo',
  status: 'archived',
  sections: [
    {
      label: 'Horario',
      subtitle: 'Minuto a minuto',
      emoji: '⏰',
      materialIcon: 'schedule',
      target: 'Horario',
      tintColor: '#FF8A65',
      firebaseKey: 'horario',
    },
    {
      label: 'Materiales',
      subtitle: 'Recursos y dinámicas',
      emoji: '📦',
      materialIcon: 'inventory-2',
      target: 'Materiales',
      tintColor: '#4FC3F7',
      firebaseKey: 'materiales',
    },
    {
      label: 'Comida',
      subtitle: 'Menú y turnos',
      emoji: '🍽️',
      materialIcon: 'restaurant',
      target: 'Comida',
      tintColor: '#F06292',
      firebaseKey: 'comida',
    },
    {
      label: 'Visitas',
      subtitle: 'Salidas y traslados',
      emoji: '🚌',
      materialIcon: 'directions-bus',
      target: 'Visitas',
      tintColor: '#81C784',
      firebaseKey: 'visitas',
    },
    {
      label: 'Profundiza',
      subtitle: 'Reflexión y textos',
      emoji: '📖',
      materialIcon: 'menu-book',
      target: 'Profundiza',
      tintColor: '#BA68C8',
      firebaseKey: 'profundiza',
    },
    {
      label: 'Grupos',
      subtitle: 'Conso+, Movilidad y Buses',
      emoji: '👥',
      materialIcon: 'groups',
      target: 'Grupos',
      tintColor: '#FFD54F',
      firebaseKey: 'grupos',
    },
    {
      label: 'Contactos',
      subtitle: 'Teléfonos útiles',
      emoji: '☎️',
      materialIcon: 'contact-phone',
      target: 'Contactos',
      tintColor: '#9FA8DA',
      firebaseKey: 'contactos',
    },
    {
      label: 'Apps',
      subtitle: 'Las vas a necesitar...',
      emoji: '📲',
      materialIcon: 'apps',
      target: 'Apps',
      tintColor: '#FFB74D',
      firebaseKey: 'apps',
    },
  ],
};

export const VISITAPAPA: EventConfig = {
  id: 'visitapapa26',
  title: 'Visita Papa León XIV 2026',
  tintColor: '#FCD200',
  heroImage: require('@/assets/alzalamirada.png'),
  firebasePrefix: 'activities/visitapapa26',
  // Archivado tras la visita: ya no tiene tab propia, ni botón en la Home, ni
  // banner. Se accede desde "Más > Eventos pasados". El panel MCM puede
  // devolverlo a `active` desde `activities/visitapapa26/_meta.status`.
  status: 'archived',
  bannerText: 'Horarios, materiales y todo para vivir un momento histórico',
  motto: 'Alzad la mirada',
  tabId: 'visitapapa',
  hiddenGroupCategories: ['Alojamiento'],
  sections: [
    {
      label: 'Horario',
      subtitle: 'Minuto a minuto',
      emoji: '⏰',
      materialIcon: 'schedule',
      target: 'Horario',
      tintColor: '#FF8A65',
      firebaseKey: 'horario',
    },
    {
      label: 'Materiales',
      subtitle: 'Recursos y dinámicas',
      emoji: '📦',
      materialIcon: 'inventory-2',
      target: 'Materiales',
      tintColor: '#4FC3F7',
      firebaseKey: 'materiales',
    },
    {
      // Sección-enlace: abre una lista de Google Maps en vez de navegar.
      label: 'Comida de Domingo',
      subtitle: 'Lista de Google Maps',
      emoji: '🍽️',
      materialIcon: 'restaurant',
      tintColor: '#F06292',
      url: 'https://maps.app.goo.gl/7DEtUhW1tfrnY9Sk7',
    },
    {
      label: 'Sectores Eventos',
      subtitle: 'Consulta donde estaremos',
      emoji: '🚌',
      materialIcon: 'directions-bus',
      target: 'Visitas',
      tintColor: '#81C784',
      firebaseKey: 'visitas',
    },
    {
      label: 'Profundiza',
      subtitle: 'Reflexión y textos',
      emoji: '📖',
      materialIcon: 'menu-book',
      target: 'Profundiza',
      tintColor: '#BA68C8',
      firebaseKey: 'profundiza',
    },
    {
      label: 'Grupos',
      subtitle: 'Conso+, movilidad y buses',
      emoji: '👥',
      materialIcon: 'groups',
      target: 'Grupos',
      tintColor: '#FFD54F',
      firebaseKey: 'grupos',
    },
    {
      label: 'Contactos',
      subtitle: 'Por si te hacen falta',
      emoji: '☎️',
      materialIcon: 'contact-phone',
      target: 'Contactos',
      tintColor: '#9FA8DA',
      firebaseKey: 'contactos',
    },
    {
      label: 'Apps',
      subtitle: 'Herramientas MCM',
      emoji: '📲',
      materialIcon: 'apps',
      target: 'Apps',
      tintColor: '#FFB74D',
      firebaseKey: 'apps',
    },
    // La evaluación ya no es una tarjeta de la rejilla: la pinta
    // `EventEvaluationHubCard` encima, para todos los eventos (aviso si está
    // abierta, «ya la has hecho» si la hiciste).
  ],
};

/**
 * Congreso M+C — Curso Despierta (naranja), 27–29 de noviembre de 2026.
 *
 * Datos en `activities/congresomc26/` (creado desde el panel MCM). Todavía no
 * es el evento activo: se destaca cuando el panel pone
 * `activities/_meta.activeEventId = 'congresomc26'`. Hasta entonces no sale en
 * ningún sitio (no está archivado, así que tampoco en «Eventos pasados»).
 *
 * Tiene VARIOS horarios (`horario1` Curso Despierta, `horario2` y `horario3`
 * las dos formaciones de Pre-monitores): la tarjeta «Horario» abre un selector
 * con ellos, cada uno con su `meta.nombre` (ver `utils/eventHorarios.ts`).
 *
 * `tabId: 'visitapapa'` — el tab del evento en curso es ese hueco de la barra
 * (su layout resuelve el `eventId` del evento activo). Para que lo vean, el
 * perfil tiene que llevar `visitapapa` en `tabs` o `homeButtons`.
 */
export const CONGRESO_MC: EventConfig = {
  id: 'congresomc26',
  title: 'Congreso M+C',
  tintColor: '#F07C2B',
  firebasePrefix: 'activities/congresomc26',
  bannerText: 'Curso Despierta: Despertando Evangelizadores',
  motto: 'Despertando evangelizadores',
  tabId: 'visitapapa',
  sections: [
    {
      label: 'Horario',
      subtitle: 'Despierta y Pre-monitores',
      emoji: '⏰',
      materialIcon: 'schedule',
      target: 'Horario',
      tintColor: '#FF8A65',
      // El hub mira este nodo para saber si la tarjeta se enseña; la pantalla
      // descubre sola el resto (`horario2`, `horario3`…).
      firebaseKey: 'horario1',
    },
    {
      label: 'Materiales',
      subtitle: 'Recursos y dinámicas',
      emoji: '📦',
      materialIcon: 'inventory-2',
      target: 'Materiales',
      tintColor: '#4FC3F7',
      firebaseKey: 'materiales',
    },
    {
      label: 'Profundiza',
      subtitle: 'Reflexión y textos',
      emoji: '📖',
      materialIcon: 'menu-book',
      target: 'Profundiza',
      tintColor: '#BA68C8',
      firebaseKey: 'profundiza',
    },
    {
      label: 'Grupos',
      subtitle: 'Tu grupo y su equipo',
      emoji: '👥',
      materialIcon: 'groups',
      target: 'Grupos',
      tintColor: '#FFD54F',
      firebaseKey: 'grupos',
    },
    {
      label: 'Contactos',
      subtitle: 'Por si te hacen falta',
      emoji: '☎️',
      materialIcon: 'contact-phone',
      target: 'Contactos',
      tintColor: '#9FA8DA',
      firebaseKey: 'contactos',
    },
    {
      label: 'Apps',
      subtitle: 'Herramientas MCM',
      emoji: '📲',
      materialIcon: 'apps',
      target: 'Apps',
      tintColor: '#FFB74D',
      firebaseKey: 'apps',
    },
  ],
};

// ─── Registry ────────────────────────────────────────────────────────

export const EVENTS: Record<string, EventConfig> = {
  [JUBILEO.id]: JUBILEO,
  [VISITAPAPA.id]: VISITAPAPA,
  [CONGRESO_MC.id]: CONGRESO_MC,
};

/**
 * Evento "en curso" por defecto: el que la app usa cuando no se le pasa un
 * `eventId` explícito y el que consulta en `activities/<id>/_meta`.
 *
 * OJO: que este evento esté DESTACADO ("modo evento": tab propia, botón en la
 * Home y banner) NO depende de esta constante, sino de su `status`. Con
 * `status: 'archived'` la app lo trata como evento pasado aunque siga siendo el
 * `ACTIVE_EVENT_ID`. El panel MCM puede cambiar ese `status` en
 * `activities/<id>/_meta` sin publicar una versión nueva de la app.
 */
export const ACTIVE_EVENT_ID = VISITAPAPA.id;

export const DEFAULT_EVENT_ID = ACTIVE_EVENT_ID;

/** Devuelve la config del evento. Cae al evento activo si el id es inválido. */
export function getEvent(id?: string | null): EventConfig {
  if (!id) return EVENTS[DEFAULT_EVENT_ID];
  return EVENTS[id] ?? EVENTS[DEFAULT_EVENT_ID];
}

/** True si el evento es pasado: no se destaca en la app (tab/botón/banner). */
export function isEventArchived(event: EventConfig): boolean {
  return event.status === 'archived';
}

/** Eventos archivados (pasados), para "Más > Eventos pasados". */
export function getArchivedEvents(): EventConfig[] {
  return Object.values(EVENTS).filter(isEventArchived);
}

/** Path de Firebase de una sección: `<firebasePrefix>/<key>`. */
export function getEventFirebasePath(event: EventConfig, key: string): string {
  return `${event.firebasePrefix}/${key}`;
}

/** Clave de caché AsyncStorage de una sección: `<id>_<key>`. */
export function getEventCacheKey(event: EventConfig, key: string): string {
  return `${event.id}_${key}`;
}
