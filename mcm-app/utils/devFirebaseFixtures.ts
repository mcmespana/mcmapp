/**
 * Datos de prueba de Firebase para DESARROLLO (simulador y capturas).
 *
 * Solo se usan si el build se lanza con `EXPO_PUBLIC_FIREBASE_FIXTURES=1`
 * (o una de las variantes del peor caso, más abajo; ver
 * `hooks/useFirebaseData.ts`). Las builds de tienda y la web publicada no
 * llevan la variable: ahí este fichero no se lee y todo sigue yendo a Firebase.
 *
 * Es contenido inventado a propósito (no son canciones ni álbumes reales): sirve
 * para ver las pantallas con datos sin tocar la base de verdad. Las portadas de
 * los álbumes sí son las de `portadas-albumes/`, servidas por jsDelivr.
 */

const cover = (file: string) =>
  `https://cdn.jsdelivr.net/gh/mcmespana/mcmapp@main/portadas-albumes/${encodeURIComponent(file)}`;

const ALBUMS = [
  {
    id: '2025-jubileo-2',
    title: 'Jubileo de los jóvenes · Roma',
    location: 'Roma',
    date: 'Agosto 2025',
    imageUrl: cover('2025-jubileo2.png'),
    albumUrl: 'https://photos.google.com/',
  },
  {
    id: '2025-jubileo-1',
    title: 'Jubileo · el camino',
    location: 'Roma',
    date: 'Agosto 2025',
    imageUrl: cover('2025-jubileo1.png'),
    albumUrl: 'https://photos.google.com/',
  },
  {
    id: '2025-pascua-joven',
    title: 'Pascua Joven',
    location: 'Villaclara',
    date: 'Abril 2025',
    imageUrl: cover('25 Pascua Joven.jpg'),
    albumUrl: 'https://photos.google.com/',
  },
  {
    id: '2025-congreso-mc',
    title: 'Congreso MC',
    location: 'Madrid',
    date: 'Marzo 2025',
    imageUrl: cover('25 Congreso MC.jpeg'),
    albumUrl: 'https://photos.google.com/',
  },
  {
    id: '2024-pascua-encuentro',
    title: 'Pascua · Encuentro',
    location: 'Valencia',
    date: 'Abril 2024',
    imageUrl: cover('24 Pascua Encuentro.jpg'),
    albumUrl: 'https://photos.google.com/',
  },
  {
    id: '2024-mat',
    title: 'MAT',
    location: 'Cantabria',
    date: 'Julio 2024',
    imageUrl: cover('24 MAT.jpg'),
    albumUrl: 'https://photos.google.com/',
  },
];

const SONGS = {
  ordinario: {
    categoryTitle: 'Ordinario de la misa',
    songs: [
      {
        title: '01. Señor, ten piedad',
        filename: '01.senor_ten_piedad.cho',
        author: 'Letra de prueba',
        key: 'Am',
        content:
          '{title: Señor, ten piedad}\n{key: Am}\n\n{start_of_verse}\n[Am]Señor, ten pie[G]dad,\n[F]Cristo, ten pie[E]dad,\n[Am]Señor, ten pie[G]dad[Am]\n{end_of_verse}',
      },
      {
        title: '02. Gloria a Dios',
        filename: '02.gloria_a_dios.cho',
        author: 'Letra de prueba',
        key: 'D',
        content:
          '{title: Gloria a Dios}\n{key: D}\n\n{start_of_chorus}\n[D]Gloria a Dios en el [A]cielo,\ny en la [Bm]tierra paz a los [G]hombres\n{end_of_chorus}\n\n{start_of_verse}\n[D]Te alabamos, te ben[A]decimos,\n[Bm]te adoramos, te glori[G]ficamos[D]\n{end_of_verse}',
      },
    ],
  },
  entrada: {
    categoryTitle: 'Entrada',
    songs: [
      {
        title: 'Venid y cantemos',
        filename: 'venid_y_cantemos.cho',
        author: 'Letra de prueba',
        key: 'G',
        capo: 2,
        content:
          '{title: Venid y cantemos}\n{key: G}\n\n{start_of_chorus}\n[G]Venid y can[D]temos al [Em]Señor,\n[C]aclamemos a la [D]Roca de nuestra sal[G]vación\n{end_of_chorus}\n\n{start_of_verse}\n[G]Entremos en su pre[D]sencia con ac[Em]ción de gracias,\n[C]con cantos de ale[D]gría ale[G]mos\n{end_of_verse}',
      },
      {
        title: 'Un pueblo en camino',
        filename: 'un_pueblo_en_camino.cho',
        author: 'Letra de prueba',
        key: 'C',
        content:
          '{title: Un pueblo en camino}\n{key: C}\n\n{start_of_verse}\n[C]Caminamos jun[F]tos hacia la ca[G]sa del [C]Padre,\n[Am]con la mochila [F]llena de espe[G]ranza[C]\n{end_of_verse}',
      },
    ],
  },
  comunion: {
    categoryTitle: 'Comunión',
    songs: [
      {
        title: 'Pan de vida',
        filename: 'pan_de_vida.cho',
        author: 'Letra de prueba',
        key: 'E',
        content:
          '{title: Pan de vida}\n{key: E}\n\n{start_of_chorus}\n[E]Pan de vi[B]da, pan com[C#m]partido,\n[A]alimento del cami[B]nante[E]\n{end_of_chorus}',
      },
    ],
  },
};

/**
 * Historial de notificaciones de prueba (nodo `/notifications` de Firebase).
 *
 * Pensado para ver TODOS los casos de la bandeja de una vez: sin leer y leídas,
 * con y sin icono, imagen grande, texto largo, uno/dos/tres botones, destino
 * interno, deep link a un evento, cada categoría, un título larguísimo, una de
 * hace más de 60 días (se da por leída sola) y dos dirigidas a una audiencia
 * (monitores: se ve con el perfil «Monitor/a»; familias: NO se ve).
 *
 * Las fechas son relativas a «ahora» para que los grupos Hoy / Ayer / Esta
 * semana / Anteriores salgan siempre. En el primer uso la app deja SIN LEER las
 * 3 más recientes (`initializeNewUserReadStatus`); para volver a ese estado
 * basta con borrar los datos de la app o reinstalarla en el simulador.
 */
export function devNotificationsFixture(now: number = Date.now()) {
  const ago = (minutes: number) =>
    new Date(now - minutes * 60 * 1000).toISOString();
  const HOUR = 60;
  const DAY = 24 * HOUR;
  const base = (id: string, minutesAgo: number) => ({
    id,
    createdAt: ago(minutesAgo),
    sentAt: ago(minutesAgo),
  });
  const icon = cover('2025-jubileo1.png');

  return [
    {
      ...base('fx-urgente', 12),
      title: 'Cambio de sala para la reunión de hoy',
      body: 'La reunión de coordinación es en el aula 3, no en la capilla.',
      category: 'urgente',
      priority: 'high',
    },
    {
      ...base('fx-rica', 3 * HOUR),
      title: 'Ya están las fotos del Jubileo',
      body: 'Hemos subido las primeras fotos del camino a Roma. ¡Mirad qué caras!',
      bodyLong:
        'Hemos subido las primeras fotos del camino a Roma.\n\nSon más de 300 y todavía faltan las de la vigilia, que llegarán esta semana. Si salís en alguna y preferís que no esté, escribidnos y la quitamos.\n\n¡Gracias a todos los que habéis compartido las vuestras!',
      icon,
      imageUrl: cover('25 Pascua Joven.jpg'),
      category: 'fotos',
      internalRoute: '/(tabs)/fotos',
      actionButtons: [
        {
          text: 'Ver el álbum',
          url: 'https://photos.google.com/',
          isInternal: false,
        },
        { text: 'Ir a Fotos', url: '/(tabs)/fotos', isInternal: true },
        {
          text: 'Compartir tus fotos',
          url: 'https://example.org/fotos',
          isInternal: false,
        },
      ],
    },
    {
      ...base('fx-evento', 5 * HOUR),
      title: 'Jubileo: cambio en el horario del sábado',
      body: 'La acogida pasa a las 10:00. El resto del programa no cambia.',
      category: 'eventos',
      eventId: 'jubileo',
    },
    {
      ...base('fx-calendario', 26 * HOUR),
      title: 'Nuevo evento en el calendario',
      body: 'Encuentro de monitores el 14 de diciembre en Madrid.',
      category: 'eventos',
      icon,
      internalRoute: '/(tabs)/calendario',
      actionButton: {
        text: 'Ver calendario',
        url: '/(tabs)/calendario',
        isInternal: true,
      },
    },
    {
      ...base('fx-cantoral', 2 * DAY),
      title: 'Canciones nuevas en el cantoral',
      body: 'Hemos añadido 4 canciones de Adviento.',
      category: 'cancionero',
      internalRoute: '/(tabs)/cancionero',
    },
    {
      ...base('fx-monitores', 3 * DAY),
      title: 'Solo monitores: material para la próxima reunión',
      body: 'Este aviso llega solo al perfil Monitor/a (prueba del filtro de audiencia).',
      category: 'general',
      audience: {
        match: 'all',
        todos: false,
        perfiles: ['monitor'],
        delegaciones: [],
        eventId: null,
      },
    },
    {
      ...base('fx-familias', 3 * DAY + HOUR),
      title: 'Solo familias: reunión de padres',
      body: 'Este aviso NO debe verse con el perfil Monitor/a (prueba del filtro de audiencia).',
      category: 'general',
      audience: {
        match: 'all',
        todos: false,
        perfiles: ['familia'],
        delegaciones: [],
        eventId: null,
      },
    },
    {
      ...base('fx-celebracion', 5 * DAY),
      title: '¡Feliz cumpleaños, Consolación!',
      body: 'Hoy celebramos un año más de camino juntos.',
      category: 'celebraciones',
      icon,
    },
    {
      ...base('fx-mantenimiento', 9 * DAY),
      title: 'Mantenimiento programado de la app',
      body: 'El jueves de 3:00 a 4:00 la app puede ir más lenta.',
      category: 'mantenimiento',
    },
    {
      ...base('fx-titulo-largo', 12 * DAY),
      title:
        'Un título extraordinariamente largo para comprobar que la fila lo recorta en una sola línea sin romper nada',
      body: 'Y un cuerpo también largo: lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua, ut enim ad minim veniam.',
      category: 'general',
      icon,
    },
    {
      ...base('fx-general', 20 * DAY),
      title: 'Bienvenida a la nueva versión',
      body: 'Gracias por usar la app. Cuéntanos qué te parece desde Ajustes.',
      category: 'general',
    },
    {
      ...base('fx-antigua', 75 * DAY),
      title: 'Aviso antiguo (más de 60 días)',
      body: 'Se da por leída automáticamente por su antigüedad.',
      category: 'general',
    },
  ];
}

/**
 * Calendarios de prueba (nodo `/calendars`): tres calendarios PÚBLICOS de
 * festivos de Google, para que la pantalla de Calendario tenga botones
 * (suscribirse, calendarios activos) y eventos de verdad. Hace falta red.
 */
const CALENDARS = [
  {
    id: 'fx-espana',
    name: 'Festivos de España',
    url: 'https://calendar.google.com/calendar/ical/es.spain%23holiday%40group.v.calendar.google.com/public/basic.ics',
    color: '#E15C62',
    defaultSelected: true,
  },
  {
    id: 'fx-cristianos',
    name: 'Fiestas cristianas',
    url: 'https://calendar.google.com/calendar/ical/en.christian%23holiday%40group.v.calendar.google.com/public/basic.ics',
    color: '#6C4B9E',
    defaultSelected: true,
  },
  {
    id: 'fx-usa',
    name: 'Festivos de EE. UU.',
    url: 'https://calendar.google.com/calendar/ical/en.usa%23holiday%40group.v.calendar.google.com/public/basic.ics',
    color: '#31AADF',
    defaultSelected: false,
  },
];

/**
 * Frases del día (`/frases`). Son de PRUEBA y lo dicen: no se inventan frases
 * de María Rosa Molas, ni siquiera para desarrollo.
 */
const FRASES = {
  modo: 'frases',
  frases: [
    {
      texto: 'Frase de prueba: aquí saldrá una frase de María Rosa Molas.',
      fuente: 'Datos de prueba',
    },
  ],
};

/**
 * Estantería de lecturas (`/recursos`). Libros de verdad, reseñas de PRUEBA:
 * sirven para ver las portadas de tela (sin imagen), la estantería, las
 * propuestas y los contadores.
 */
const RECURSOS = {
  items: {
    r1: {
      tipo: 'libro',
      titulo: 'El principito',
      autor: 'Antoine de Saint-Exupéry',
      resena: 'Reseña de prueba.',
      resenaPor: 'Prueba',
      estado: 'oficial',
      propuestoPor: { uid: 'dev-1', nombre: 'Prueba' },
      createdAt: 1,
      promovidoAt: 3,
    },
    r2: {
      tipo: 'libro',
      titulo: 'Confesiones',
      autor: 'San Agustín',
      estado: 'oficial',
      propuestoPor: { uid: 'dev-2', nombre: 'Prueba' },
      createdAt: 2,
      promovidoAt: 2,
    },
    r3: {
      tipo: 'libro',
      titulo: 'Historia de un alma',
      autor: 'Santa Teresa de Lisieux',
      estado: 'oficial',
      propuestoPor: { uid: 'dev-3', nombre: 'Prueba' },
      createdAt: 3,
      promovidoAt: 1,
    },
    r4: {
      tipo: 'libro',
      titulo: 'El hombre en busca de sentido',
      autor: 'Viktor Frankl',
      resena: 'Propuesta de prueba.',
      resenaPor: 'Ade',
      estado: 'propuesta',
      propuestoPor: { uid: 'dev-4', nombre: 'Ade' },
      createdAt: 10,
    },
  },
  reacciones: {
    r1: { a: { gusta: true, hecho: true }, b: { gusta: true } },
    r4: { a: { gusta: true } },
  },
};

// ─── Peor caso (`break-ui`, PLAN_PASADA_EMIL §5.1) ────────────────────────
//
// Variantes del modo fixtures para ver la app con los datos más incómodos que
// pueden llegar de verdad. Se eligen con el valor de la variable:
//
//   EXPO_PUBLIC_FIREBASE_FIXTURES=1      → los datos de demo de arriba
//   EXPO_PUBLIC_FIREBASE_FIXTURES=worst  → peor caso realista (mezclado)
//   EXPO_PUBLIC_FIREBASE_FIXTURES=empty  → cantoral y álbumes vacíos
//   EXPO_PUBLIC_FIREBASE_FIXTURES=one    → una categoría con UNA canción
//   EXPO_PUBLIC_FIREBASE_FIXTURES=huge   → 1.284 canciones en una categoría
//
// Todo es plausible en MCM: títulos con versión entre paréntesis, autores
// compuestos, catalán/gallego/euskera, una categoría con una sola canción.
// Nada de «aaaaaaaa»: eso no prueba nada. Es la prueba de regresión de la
// tanda 1 de la pasada Emil: se queda.

/** Modo de datos de prueba que pide la variable, o `null` si no hay. */
export type DevFixtureMode = 'demo' | 'worst' | 'empty' | 'one' | 'huge';
export function devFixtureMode(
  raw: string | undefined = process.env.EXPO_PUBLIC_FIREBASE_FIXTURES,
): DevFixtureMode | null {
  if (!raw || raw === '0') return null;
  if (raw === 'worst' || raw === 'empty' || raw === 'one' || raw === 'huge') {
    return raw;
  }
  return 'demo';
}

/**
 * Cuánto tarda en llegar un nodo de prueba, en ms. De serie, nada: por eso
 * los saltos de pantalla al cargar NO se ven con datos de prueba. Para
 * buscarlos, `EXPO_PUBLIC_FIREBASE_FIXTURES_DELAY=1500`: cada nodo tarda eso y
 * un pico distinto (siempre el mismo), como con mala cobertura.
 */
export function devFixtureDelay(
  path: string,
  raw: string | undefined = process.env.EXPO_PUBLIC_FIREBASE_FIXTURES_DELAY,
): number {
  const base = Number(raw) || 0;
  let sum = 0;
  for (const c of path) sum += c.charCodeAt(0);
  return Math.round(base * (1 + (sum % 5) / 5));
}

/** Espera `devFixtureDelay`; sin la variable no espera ni un turno. */
export const devFixtureWait = (path: string): Promise<void> | undefined => {
  const ms = devFixtureDelay(path);
  return ms ? new Promise((resolve) => setTimeout(resolve, ms)) : undefined;
};

const cho = (title: string, key: string, body: string, extra = '') =>
  `{title: ${title}}\n{key: ${key}}\n${extra}\n${body}`;

const VERSO_LARGO =
  '{start_of_verse}\n[C#m]Id y anunciad a todas las na[A]ciones que el [E]Reino de Dios ya está aquí entre vo[B]sotros,\n[C#m]que los pobres, los que lloran y los que tienen [A]hambre de justicia se[B]rán sacia[E]dos\n{end_of_verse}';

const WORST_SONGS = {
  // Categoría con nombre larguísimo y orden alfabético que la deja arriba.
  a_maria: {
    categoryTitle:
      'Cantos a María y a los santos de la familia Consolación (Navidad, Pascua y fiestas propias) 🙏',
    songs: [
      {
        title:
          '128. Id y anunciad a todas las naciones (versión Taizé, a cuatro voces)',
        filename: '128.id_y_anunciad_taize.cho',
        author:
          'Cesáreo Gabaráin Azurmendi, Juan Antonio Espinosa y Comunidad de Taizé',
        key: 'C#m',
        capo: 7,
        tags: [
          'adviento',
          'navidad',
          'cuaresma',
          'pascua',
          'pentecostes',
          'envio',
          'maria',
          'jovenes',
          'ninos',
          'taize',
          'oracion-de-la-tarde',
          'encuentro-de-monitores-y-coordinadores',
        ],
        content: cho(
          'Id y anunciad a todas las naciones (versión Taizé, a cuatro voces)',
          'C#m',
          VERSO_LARGO,
          '{capo: 7}',
        ),
      },
      {
        title: 'Al vespre, quan el sol s’amaga darrere la muntanya',
        filename: 'al_vespre.cho',
        author: 'Popular catalana · arr. Mn. Jaume Gonçalves i Puigdollers',
        key: 'Bb',
        content: cho(
          'Al vespre, quan el sol s’amaga darrere la muntanya',
          'Bb',
          '{start_of_verse}\n[Bb]Al vespre, quan el [F]sol s’a[Gm]maga,\n[Eb]Mare de Déu, guar[F]deu-nos[Bb]\n{end_of_verse}',
        ),
      },
      {
        title: 'Benvida sexa a Nai de Deus',
        filename: 'benvida_sexa.cho',
        key: 'F#',
        content: cho(
          'Benvida sexa a Nai de Deus',
          'F#',
          '{start_of_verse}\n[F#]Benvida sexa a [C#]Nai de [F#]Deus\n{end_of_verse}',
        ),
      },
      {
        title: 'Ave',
        filename: 'ave.cho',
        author: 'J',
        key: 'G',
        content: cho(
          'Ave',
          'G',
          '{start_of_verse}\n[G]Ave, [D]Ave[G]\n{end_of_verse}',
        ),
      },
      {
        title: 'Zure bihotzean, Jauna, aurkitzen dugu atsedena',
        filename: 'zure_bihotzean.cho',
        author: 'Herrikoia (Euskal Herria)',
        key: 'Ebm',
        content: cho(
          'Zure bihotzean, Jauna, aurkitzen dugu atsedena',
          'Ebm',
          '{start_of_verse}\n[Ebm]Zure bihotzean, [Bbm]Jauna\n{end_of_verse}',
        ),
      },
    ],
  },
  // Una sola canción: «1 canciones» y la lista de una fila.
  salmos: {
    categoryTitle: 'Salmos 🎶',
    songs: [
      {
        title: 'El Señor es mi pastor, nada me falta',
        filename: 'salmo_22.cho',
        author: 'Salmo 22',
        key: 'D',
        content: cho(
          'El Señor es mi pastor, nada me falta',
          'D',
          '{start_of_chorus}\n[D]El Señor es mi pas[A]tor, nada me [D]falta\n{end_of_chorus}',
        ),
      },
    ],
  },
  // Sin canciones (categoría recién creada en el panel).
  vacia: { categoryTitle: 'Navidad (nueva) 🎄', songs: [] },
  ...SONGS,
};

/** 1.284 canciones en una categoría: la lista sin paginar. */
function hugeSongs(count = 1284) {
  const songs = [];
  for (let i = 1; i <= count; i++) {
    const t = `${i}. Canción de prueba número ${i.toLocaleString('es-ES')}`;
    songs.push({
      title: t,
      filename: `${String(i).padStart(4, '0')}.prueba_${i}.cho`,
      author: i % 7 === 0 ? undefined : `Autor de prueba ${i % 41}`,
      key: ['C', 'G', 'Am', 'F#m', 'Bb'][i % 5],
      content: cho(
        t,
        'C',
        '{start_of_verse}\n[C]La [G]la [C]la\n{end_of_verse}',
      ),
    });
  }
  return { grande: { categoryTitle: 'Cantoral completo', songs } };
}

const WORST_ALBUMS = [
  {
    id: 'fx-largo',
    title:
      'Encuentro de monitores y coordinadores de la Familia Consolación · Valladolid',
    location: 'Santiago de Compostela (Casa de espiritualidad Nuestra Señora)',
    date: 'Del 28 de diciembre de 2025 al 2 de enero de 2026',
    imageUrl: cover('24 MAT.jpg'),
    albumUrl: 'https://photos.google.com/',
  },
  {
    id: 'fx-sin-datos',
    title: 'MC',
    imageUrl: cover('25 Congreso MC.jpeg'),
    albumUrl: 'https://photos.google.com/',
  },
  {
    id: 'fx-portada-rota',
    title: 'Portada que no carga',
    location: 'Roma',
    date: 'Agosto 2025',
    imageUrl: cover('no-existe.jpg'),
    albumUrl: 'https://photos.google.com/',
  },
  ...ALBUMS,
];

/**
 * Lecturas del día (`seccion_oracion/lecturas/<fecha>`), ya en la forma de
 * `DailyReadings`: la misma para cualquier fecha. Texto inventado a propósito
 * (no es ninguna traducción de la Biblia): sirve para ver Contigo con datos.
 */
const LECTURAS = {
  info: {
    diaLiturgico: 'Miércoles de la I semana de Adviento',
    titulo: 'Feria',
  },
  lectura1: {
    cita: 'Is 25, 6-10a',
    texto:
      'Aquel día, el Señor preparará para todos los pueblos un banquete en este monte.\n\nY se dirá: «Aquí está nuestro Dios, de quien esperábamos que nos salvara».',
  },
  salmo: {
    cita: 'Sal 22',
    texto:
      'R. Habitaré en la casa del Señor por años sin término.\n\nEl Señor es mi pastor, nada me falta.',
  },
  evangelio: {
    cita: 'Mt 15, 29-37',
    texto:
      'En aquel tiempo, Jesús subió al monte y se sentó. Acudió a él mucha gente, y él los curaba.\n\nY dijo: «Me da lástima de la gente».',
    comentario:
      'Jesús no despide a nadie con hambre. Mira lo poco que tienes: con eso empieza él.',
    comentarista: 'Equipo de pastoral',
    url: 'https://example.org/evangelio',
  },
};

const PARRAFO =
  'Y mientras iban de camino, les hablaba de lo que había de venir, de cómo el que siembra con lágrimas cosecha entre cantares, y de que nadie enciende una lámpara para meterla debajo del celemín, sino que la pone en el candelero para que alumbre a todos los de casa.';

/** El peor caso: todo largo, y sin segunda lectura (los días de diario). */
const WORST_LECTURAS = {
  info: {
    diaLiturgico:
      'Solemnidad de la Inmaculada Concepción de la Bienaventurada Virgen María, patrona de España',
    titulo: 'Solemnidad',
  },
  lectura1: {
    cita: 'Gén 3, 9-15. 20; 4, 1-2. 8-10 (forma larga, opcional)',
    texto: Array.from({ length: 6 }, () => PARRAFO).join('\n'),
  },
  salmo: {
    cita: 'Sal 97, 1. 2-3ab. 3cd-4',
    texto: [
      'R. Cantad al Señor un cántico nuevo, porque ha hecho maravillas.',
      ...Array.from(
        { length: 8 },
        (_, i) => `${PARRAFO.slice(0, 90 + i * 5)}.`,
      ),
    ].join('\n'),
  },
  evangelio: {
    cita: 'Lc 1, 26-38; 2, 1-14. 15-20 (forma larga)',
    texto: Array.from({ length: 12 }, () => PARRAFO).join('\n'),
    comentario: Array.from({ length: 4 }, () => PARRAFO).join('\n'),
    comentarista:
      'Hna. María de la Consolación Fernández-Villalobos de Santa Teresa, religiosa consoladora',
    url: 'https://example.org/evangelio',
  },
};

/**
 * Eventos de calendario de prueba (pasada Emil, tanda 3): sin esto la Agenda
 * dependía de que Google sirviera los ICS. Fechas relativas a hoy, por id de
 * calendario (`fx-espana`, `fx-cristianos`, `fx-usa`).
 */
function calendarDay(offset: number, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function calendarEventsFixture() {
  return {
    'fx-espana': [
      {
        startDate: calendarDay(0),
        title: 'Reunión de monitores',
        startTime: '18:00',
        endTime: '19:30',
        location: 'Colegio',
      },
      { startDate: calendarDay(3), title: 'Festivo local', isAllDay: true },
    ],
    'fx-cristianos': [
      {
        startDate: calendarDay(0),
        title: 'Eucaristía de familias',
        startTime: '12:00',
        endTime: '13:00',
      },
      {
        startDate: calendarDay(7),
        endDate: calendarDay(10),
        title: 'Convivencia de grupos',
        isAllDay: true,
      },
    ],
    'fx-usa': [],
  };
}
function worstCalendarEventsFixture() {
  const LONG =
    'Encuentro de familias, monitores y antiguos alumnos del Movimiento Consolación en la casa de espiritualidad';
  const many = Array.from({ length: 9 }, (_, i) => ({
    startDate: calendarDay(0),
    title: i % 2 ? LONG : `Actividad ${i + 1}`,
    startTime: `${String(8 + i).padStart(2, '0')}:00`,
    endTime: `${String(9 + i).padStart(2, '0')}:30`,
    location:
      i % 3
        ? undefined
        : 'Casa de espiritualidad Nuestra Señora de la Consolación, San Sebastián de los Reyes',
    description:
      i === 1 ? Array.from({ length: 8 }, () => LONG).join('. ') : undefined,
  }));
  return {
    'fx-espana': many,
    'fx-cristianos': [
      {
        startDate: calendarDay(-2),
        endDate: calendarDay(12),
        title: LONG,
        isAllDay: true,
      },
      { startDate: calendarDay(0), title: LONG, isAllDay: true },
    ],
    'fx-usa': [{ startDate: calendarDay(1), title: LONG, isAllDay: true }],
  };
}

/**
 * Secciones de los eventos (Jubileo y Visita del Papa) con los datos semilla
 * de `firebase-seed/eventos` (pasada Emil, tanda 3): sin esto, Horario,
 * Contactos, Grupos… se quedaban en el esqueleto y no había nada que mirar.
 * La Visita del Papa reutiliza los del Jubileo salvo sus materiales.
 */
const JUBILEO_SEED: Record<string, unknown> = {
  horario: require('../firebase-seed/eventos/jubileo-2025/jubileo-horario.json'),
  materiales: require('../firebase-seed/eventos/jubileo-2025/jubileo-materiales.json'),
  visitas: require('../firebase-seed/eventos/jubileo-2025/jubileo-visitas.json'),
  profundiza: require('../firebase-seed/eventos/jubileo-2025/jubileo-profundiza.json'),
  grupos: require('../firebase-seed/eventos/jubileo-2025/jubileo-grupos.json'),
  contactos: require('../firebase-seed/eventos/jubileo-2025/jubileo-contactos.json'),
  apps: require('../firebase-seed/eventos/jubileo-2025/jubileo-apps.json'),
};
/** Evaluación del congreso, abierta y sin ventana, para poder rellenarla. */
const EVALUACION_SEED = (() => {
  const {
    opensAt: _o,
    closesAt: _c,
    ...rest
  } = require('../firebase-seed/eventos/congresomc26-evaluacion.json').data;
  return { ...rest, status: 'open' };
})();
const VISITA_SEED: Record<string, unknown> = {
  ...JUBILEO_SEED,
  evaluacion: EVALUACION_SEED,
  materiales: require('../firebase-seed/eventos/visita-papa-2026/visitapapa-materiales.json'),
};
const EVENT_FIXTURES: Record<string, unknown> = Object.fromEntries([
  ...Object.entries(JUBILEO_SEED).map(([k, v]) => [`jubileo/${k}`, v]),
  ...Object.entries(VISITA_SEED).map(([k, v]) => [
    `activities/visitapapa26/${k}`,
    v,
  ]),
]);

const FIXTURES: Record<string, unknown> = {
  ...EVENT_FIXTURES,
  recursos: RECURSOS,
  albums: ALBUMS,
  songs: SONGS,
  calendars: CALENDARS,
  calendarEvents: calendarEventsFixture(),
  frases: FRASES,
  lecturas: LECTURAS,
};

const VARIANTS: Record<
  Exclude<DevFixtureMode, 'demo'>,
  Record<string, unknown>
> = {
  worst: {
    songs: WORST_SONGS,
    albums: WORST_ALBUMS,
    lecturas: WORST_LECTURAS,
    calendarEvents: worstCalendarEventsFixture(),
  },
  empty: {
    songs: {},
    albums: [],
    lecturas: undefined,
    recursos: undefined,
    calendarEvents: {},
  },
  one: { songs: { salmos: WORST_SONGS.salmos }, albums: ALBUMS.slice(0, 1) },
  huge: { songs: { ...hugeSongs(), ...SONGS } },
};

/** `undefined` = no hay dato de prueba para ese nodo (se va a Firebase). */
export function devFixtureFor(
  path: string,
  mode: DevFixtureMode | null = devFixtureMode(),
): unknown {
  if (mode && mode !== 'demo') {
    const variant = VARIANTS[mode];
    if (path in variant) return variant[path];
  }
  return FIXTURES[path];
}
