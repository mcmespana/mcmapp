# Eventos — MCM App

> Guía para crear y mantener "eventos" (Jubileo, encuentros, retiros, etc.) en la app.

La app agrupa contenido relacionado con un encuentro (horario, materiales, grupos, etc.) bajo un "evento". Jubileo 2025 es el primer evento. La infraestructura está preparada para añadir más eventos con muy poco código.

## Estructura en Firebase

Hay dos convenciones según el origen del evento:

### 1. Evento legacy (Jubileo) — en la raíz

```
jubileo/
├── horario/       { updatedAt, data }
├── materiales/    { updatedAt, data }
├── comida/        { updatedAt, data }
├── visitas/       { updatedAt, data }
├── profundiza/    { updatedAt, data }
├── grupos/        { updatedAt, data }
├── contactos/     { updatedAt, data }
├── apps/          { updatedAt, data }
├── compartiendo/  { updatedAt, data }   (reflexiones — ver COMPARTIENDO.md)
└── calendarios/   { updatedAt, data }
```

### 2. Evento creado desde el panel MCM — bajo `activities/`

```
activities/
├── updatedAt: <timestamp>                  (cambia cuando se crea/edita un evento)
└── <nombreDelEvento>/                      p.ej. "evento2027"
    ├── horario/     { updatedAt, data, hidden? }
    ├── materiales/  { updatedAt, data, hidden? }
    ├── profundiza/  { updatedAt, data, hidden? }
    └── …
```

### 3. Evento activo global — `activities/_meta`

La app decide qué evento está "destacado" (tab propia + botón Home + banner)
leyendo este nodo (`contexts/ActiveEventContext.tsx`), con fallback al
`ACTIVE_EVENT_ID` hardcodeado en `constants/events.ts`:

```
activities/_meta
├── updatedAt: "2026-07-06T..."          (ISO — invalida la caché)
└── data
    └── activeEventId: "visitapapa26"    (id del registry de events.ts)
```

> ⚠️ La forma es `{ updatedAt, data: {...} }` (patrón `useFirebaseData`), NO
> campos en plano. El panel MCM escribe este nodo desde Actividades → "Modo
> evento global".

**Metadatos por evento** (`activities/<evento>/_meta` con `status`, `title`,
`tintColor`, `bannerText`): desde 2026-07-07 (B1 del PLAN_INTEGRACIONES) la app
**sí los lee para el evento activo** y los mergea sobre el registry
(`utils/mergeEventMeta.ts` + `hooks/useEventMeta.ts`, aplicado en
`ActiveEventContext`). Así el panel puede cambiar título/color/banner del evento
activo, o archivarlo, sin publicar la app. ⚠️ Nota de forma: este nodo `_meta`
per-evento es **plano** (`{ status, title, tintColor, bannerText, updatedAt }`),
NO `{ updatedAt, data }` como el `activities/_meta` global. **Pendiente**: los
eventos NO activos siguen tomando `status` del registry (la lista "Eventos
pasados" no refleja aún un `archived` puesto desde el panel a un evento no
activo). Ver `docs/planes/PLAN_INTEGRACIONES.md`, Integración B.

**Logo del hub** (`activities/<evento>/_meta.heroImageUrl`): URL `https://` de
una imagen PNG/WebP/JPG (SVG no). La app la pinta en la cabecera del hub en
lugar del emblema de estrellitas; un valor que no sea `https://` se ignora. Se
sube desde el panel (Actividades → metadatos del evento → «Logo del evento»,
a Firebase Storage). Se pinta sobre el color del evento: usar una versión del
logo que se lea sobre él.

**Logo dibujado con código** (`activities/<evento>/_meta.heroSvg`): alternativa
al logo subido, para eventos sin logo de verdad. Es el SVG como TEXTO, que la
app pinta con `react-native-svg`; `currentColor` se sustituye por la tinta del
hero. Solo se admite SVG de formas y degradados: sin `script`, `image`, `use`,
`style`, `href`, `on…=` ni `data:`, y de 24 000 caracteres como máximo
(`utils/eventHeroSvg.ts`; el panel avisa si no lo cumple). Prioridad de logo:
`heroImageUrl` (imagen subida) > `heroSvg` > `heroImage` del registry > emblema
de estrellitas.

**Qué hace `status: 'archived'` en la app** (desde 2026-07-29): archivar el
evento activo lo saca de todos los sitios donde estaba destacado y lo deja sólo
en "Más > Eventos pasados":

| Sitio                           | Quién lo filtra                              |
| ------------------------------- | -------------------------------------------- |
| Tab propia (`tabId`)            | `hooks/useVisibleTabs.ts` → `(tabs)/_layout` |
| Tarjeta de overflow en iOS      | `useVisibleTabs` → `MasHomeScreen`           |
| Botón del grid de la Home       | `app/(tabs)/index.tsx` (`quickItems`)        |
| Banner "modo evento" de la Home | `app/(tabs)/index.tsx` (`showEventBanner`)   |
| Lista "Eventos pasados"         | `EventosPasadosScreen` (lo AÑADE)            |

Ojo: el `status` es lo único que decide si un evento se destaca. `tabId` puede
seguir en la lista `tabs` del perfil (`/profileConfig`) sin que el tab aparezca,
y `ACTIVE_EVENT_ID` puede apuntar a un evento archivado (sigue siendo el evento
por defecto para routing/caché, simplemente no se destaca).

### Forma de cada sección

Cada sección (nodo hijo del evento) tiene siempre:

| Campo       | Tipo      | Obligatorio | Descripción                                                  |
| ----------- | --------- | ----------- | ------------------------------------------------------------ |
| `updatedAt` | string    | sí          | Timestamp para invalidar caché. Cambia en cada modificación. |
| `data`      | cualquier | sí          | Contenido real de la sección (array, objeto, string…).       |
| `hidden`    | boolean   | no          | Si `true`, oculta la sección en el hub. Ausente = `false`.   |

## Cómo añadir un evento nuevo

Sólo tocas código y Firebase. Tres pasos.

### Paso 1 — Registrar el evento en el código

Edita `mcm-app/constants/events.ts` y añade una config nueva:

```ts
export const EVENTO_2027: EventConfig = {
  id: "evento2027", // identificador único en código
  title: "Evento 2027", // título del header
  tintColor: "#E15C62", // color de acento del evento
  firebasePrefix: "activities/evento2027", // ← prefijo en Firebase
  motto: "Lema del encuentro", // opcional (ver abajo)
  sections: [
    {
      label: "Horario",
      subtitle: "Programa del encuentro",
      emoji: "⏰",
      materialIcon: "schedule",
      target: "Horario", // nombre de la sub-pantalla (ya registrada)
      tintColor: "#FF8A65",
      firebaseKey: "horario", // path final: activities/evento2027/horario
    },
    {
      label: "Materiales",
      subtitle: "Recursos y dinámicas",
      emoji: "📦",
      materialIcon: "inventory-2",
      target: "Materiales",
      tintColor: "#4FC3F7",
      firebaseKey: "materiales",
    },
    // … añadir las secciones que tenga el evento
  ],
};

export const EVENTS: Record<string, EventConfig> = {
  [JUBILEO.id]: JUBILEO,
  [EVENTO_2027.id]: EVENTO_2027, // ← registrar aquí
};
```

> **`motto`** (opcional, `EventConfig.motto` en `constants/events.ts`): lema del
> encuentro, al pie del hub del evento (`EventHomeScreen`). Solo se pinta si el
> evento lo tiene; el hub es genérico y no inventa el de otro. Hoy solo lo
> lleva la Visita del Papa («Alzad la mirada»).

> Para Jubileo, `firebasePrefix` es `'jubileo'` (no `'activities/jubileo'`) porque Jubileo vive en la raíz de Firebase por motivos históricos.

### Paso 2 — Subir los datos a Firebase

Desde el panel MCM (o a mano), crear los nodos:

```
activities/
├── updatedAt: "1714000000"
└── evento2027/
    ├── horario/
    │   ├── updatedAt: "1714000000"
    │   └── data: [ … ]
    ├── materiales/
    │   ├── updatedAt: "1714000000"
    │   └── data: [ … ]
    └── …
```

El path de cada sección es `<firebasePrefix>/<firebaseKey>`.

### Paso 3 — Añadir el evento al menú de "Más"

Edita `mcm-app/app/screens/MasHomeScreen.tsx`. Dentro de `getAllNavigationItems` hay una plantilla comentada — descoméntala y ajústala:

```ts
items.push({
  label: "Evento 2027",
  subtitle: "Programa y materiales",
  emoji: "✨",
  materialIcon: "auto-awesome",
  target: "JubileoHome", // mismo hub genérico — no cambiar
  tintColor: "#E15C62",
  eventId: "evento2027", // ← id declarado en events.ts
});
```

Listo. No hay que tocar ninguna sub-pantalla ni el stack de navegación.

> **Próximamente — eventos restringidos a los inscritos.** Hoy cualquier perfil
> con el hueco `visitapapa` ve el evento activo. El plan para que solo lo vean (o
> solo lo abran) los inscritos, con `_meta.access`, está en
> [`../planes/PLAN_EVENTOS_RESTRINGIDOS.md`](../planes/PLAN_EVENTOS_RESTRINGIDOS.md),
> sin empezar.

## Evento en curso: el tab y la Home

Un evento solo se **destaca** (tab, botón de la Home, banner) si es el evento
activo (`activities/_meta.activeEventId`) y declara `tabId`. Todos los eventos
con tab usan el mismo hueco, `tabId: 'visitapapa'` (la carpeta
`app/(tabs)/visitapapa/` se llama así por historia): su layout resuelve el
`eventId` del evento activo, así que **no hay que duplicar la carpeta** para un
evento nuevo. Basta con registrarlo en `events.ts` con `tabId: 'visitapapa'` y
poner su id en `activeEventId` desde el panel. El perfil tiene que llevar
`visitapapa` en `tabs` o `homeButtons`. Sin `tabId`, el evento solo es
accesible desde «Más».

Ejemplo: `CONGRESO_MC` (Congreso M+C, 27–29 nov 2026).

## Varios horarios en un evento

Si un evento tiene programas distintos el mismo fin de semana (Congreso M+C:
Curso Despierta y dos formaciones de Pre-monitores), no se hacen varios eventos:
se cargan varios horarios en el mismo.

```
activities/<evento>/horario1   { updatedAt, data: [días], meta: { nombre: "Curso Despierta", color?: "#RRGGBB" } }
activities/<evento>/horario2   { updatedAt, data: [días], meta: { nombre: "Pre-monitores 1" } }
…                              (hasta 8; `hidden: true` lo oculta del selector)
```

- `data` tiene la forma de siempre (`[{ fecha, titulo, eventos: [...] }]`);
  `meta.nombre` es lo que se lee en el selector (sin él, «Horario N»).
- La pantalla de Horario prueba `horario1`, `horario2`… (`useEventHorarios`) y,
  si hay más de uno, enseña un conmutador arriba y recuerda el último elegido
  en el móvil. Con uno solo no enseña conmutador.
- **Color de cada horario**: `meta.color` (`#RRGGBB`) si se pone a mano; si no,
  el primero lleva el color del evento y el resto, colores que lo complementan
  (`utils/colorHarmony.ts`, en OKLCH). Al cambiar de horario, el segmento activo
  y los acentos de la pantalla toman su color.
- La tarjeta del hub se declara con `firebaseKey: 'horario1'` en `events.ts`.
- Sin `horario1` el evento usa el `horario` único de siempre; no hay que migrar
  nada (Jubileo y la Visita del Papa siguen igual).

## El horario en la pantalla de bloqueo (Android ya; iOS desde la 2.7)

En el horario, bajo los días, **«Ver en la pantalla de bloqueo»**: lo que toca
ahora y lo siguiente sin abrir la app (Live Activity en iOS, notificación fija
y silenciosa en Android). Solo sale mientras el evento tiene algo por delante;
se quita sola al acabar. Con la app cerrada no miente: horas en absoluto y, si
pasa la hora de lo siguiente, deja de decir «ahora». En iOS (Live Activity) llega con el binario 2.7 (rama `native/2.7.0`);
en Android es una notificación y sale por OTA. Detalle en
`docs/planes/PLAN_LIVE_ACTIVITIES.md` §5 (en esa rama).

## Ocultar secciones

Dos formas, ambas respetadas por el hub:

1. **Desde el panel MCM (recomendado)** — poner `hidden: true` en el nodo Firebase de la sección. Ejemplo: `activities/evento2027/comida/hidden = true`. Al volver a abrir la app, el hub esconde la tarjeta. Cambiar `hidden` a `false` (o borrar el campo) la muestra de nuevo.
2. **Desde el código** — poner `hidden: true` en la entrada de la sección en `events.ts`. Útil mientras preparas el evento en local.

Ambas tienen el mismo efecto visual: la tarjeta no aparece y el espacio se reacomoda.

## Evaluación del evento y de la app

Cada evento puede ofrecer una sección de **evaluación** (valorar la actividad con
estrellas + preguntas abiertas) y, aparte, una **evaluación de la app**. Forman
parte del **sistema de encuestas** — guía completa en `ENCUESTAS.md` y contrato de
datos en `ENCUESTAS_CONTRATO.md`. Aquí va solo lo específico del evento.

### Nodo Firebase (config + respuestas)

```
activities/<evento>/evaluacion
├── updatedAt: <timestamp>
├── hidden?:   boolean              (la quita de la página del evento)
├── data:                           ← configuración (editable sin desplegar OTA)
│   ├── status: 'open'              (preferido; o legacy evaluationOpen: true)
│   ├── opensAt? / closesAt?        (epoch ms — ventana de apertura)
│   ├── showIn?: { home?: 'subscribed'|'all'|'off', event?: boolean }
│   ├── title / intro / thanksTitle / thanksBody
│   └── questions: [ { id, type, label, optional?, ... } ]   ← 6 tipos, ver ENCUESTAS.md
└── respuestas/<deviceId>           ← las escribe la app sola (una por dispositivo)
    └── { answers, userName, userProfileType, userDelegation, platform, timestamp }
```

- La app **lee la config de Firebase** (con caché) y, si falta, cae a
  `constants/evaluation.ts` (`DEFAULT_EVENT_EVALUATION`). Si `data.questions` está
  vacío usa las del fallback, pero el resto de campos (`status`, título…) sí se
  aplican.
- Tipos de pregunta: `stars`, `text`, `yesno`, `scale`, `single`, `multi`.
- La **evaluación de la app** no es del evento: config en `app/evaluationConfig`
  (fallback `DEFAULT_APP_EVALUATION`) y respuestas en `app/evaluations/<deviceId>`.

### Pasos para activarla

1. **Importar el seed** `mcm-app/firebase-seed/evaluacion.json` en el nodo
   `activities/<evento>/evaluacion` (consola de Firebase → Realtime Database →
   ⋮ → _Importar JSON_). ⚠️ Importar **reemplaza** el nodo; hazlo antes de que
   haya respuestas.
2. Nada en `constants/events.ts`: el hub pinta la evaluación solo
   (`EventEvaluationHubCard`, debajo del héroe) para cualquier evento que la
   tenga. Ya no es una tarjeta de la rejilla.
3. Cuando quieras pedir la evaluación (típicamente al terminar el evento), pon
   `data.status = "open"` (y toca `updatedAt`), o hazlo desde el panel
   (Encuestas). Dónde sale lo decide `data.showIn` (panel → Publicación →
   «Dónde se muestra en la app»):
   - **Principal**: por defecto, a quien **sigue el evento** (campanita; entrar
     al evento la activa sola). También `all` (todo el mundo) u `off`.
   - **Página del evento**: por defecto sí. Aviso «Evaluar» mientras está
     abierta y, a quien ya la hizo, **«Evaluación enviada»** (también cuando ya
     ha cerrado).
   - **Archivar el evento NO la quita** (antes sí: el banner de la Home exigía
     el evento activo y sin archivar, y la evaluación del Congreso M+C
     desapareció al archivarlo). Lógica pura en `eventEvaluationPlacement`
     (`constants/evaluation.ts`), hook `useEventEvaluation`.
   Para cerrarla, `status: "closed"`.

> El anti-duplicado es **por dispositivo**: caché local (`evaluacion_done_<id>`) +
> comprobación en Firebase (`respuestas/<deviceId>`; con sesión, también el
> marcador de la cuenta). Una persona no puede reenviar la evaluación desde el
> mismo dispositivo. La Home y el hub hacen esa misma comprobación una vez por
> sesión (`utils/eventEvaluation.ts`), así que «ya la has hecho» se ve también
> tras reinstalar o en otro móvil con la misma cuenta.

## Cómo navega la app

```
MasHomeScreen
   │
   └─ navigate('JubileoHome', { eventId: 'evento2027' })
      │
      └─ EventHomeScreen (hub)
         ├─ useCurrentEvent() → resuelve config desde events.ts
         ├─ Filtra secciones con hidden=true (config local)
         └─ Para cada sección visible:
            ├─ Prefetch de Firebase (<prefix>/<key>)
            ├─ Si Firebase dice hidden=true → no renderiza
            └─ Al pulsar: navigate('Horario', { eventId: 'evento2027' })
               │
               └─ HorarioScreen
                  ├─ useCurrentEvent() → misma config
                  └─ useFirebaseData(<prefix>/horario, cacheKey)
```

Las sub-pantallas (HorarioScreen, MaterialesScreen, etc.) son las mismas para todos los eventos — no se duplica código.

## Archivos clave

| Archivo                                   | Qué hace                                                 |
| ----------------------------------------- | -------------------------------------------------------- |
| `mcm-app/constants/events.ts`             | Registry de eventos + `getEventFirebasePath`/`…CacheKey` |
| `mcm-app/hooks/useCurrentEvent.ts`        | Lee `eventId` del route, resuelve config                 |
| `mcm-app/hooks/useFirebaseData.ts`        | Fetch + caché + lectura de `hidden`                      |
| `mcm-app/app/screens/EventHomeScreen.tsx` | Hub genérico (grid de secciones)                         |
| `mcm-app/app/screens/MasHomeScreen.tsx`   | Menú de "Más" — añadir entrada por evento                |
| `mcm-app/app/(tabs)/mas/_layout.tsx`      | Stack de «Más» (un fichero de ruta por pantalla)         |
| `mcm-app/utils/eventRoutes.ts`            | Nombre de pantalla → ruta (`'Horario'` → `/mas/horario`) |

## Preguntas frecuentes

**¿Puedo reutilizar sólo algunas sub-pantallas para un evento nuevo?**
Sí. Cada sección es opcional; incluye en `sections[]` sólo las que tenga el evento. Las demás no aparecerán en el hub.

**¿Dos eventos pueden tener los mismos `firebaseKey`?**
Sí. El path final es `<firebasePrefix>/<firebaseKey>`, y la caché usa `<id>_<firebaseKey>`, así que no colisionan.

**¿Qué pasa si `eventId` no llega al route?**
`useCurrentEvent()` cae al evento por defecto (`DEFAULT_EVENT_ID` en `events.ts`, que apunta a Jubileo).

**¿Hay que añadir nuevas pantallas al stack para un evento nuevo?**
No, mientras reuse las pantallas existentes (Horario, Materiales, etc.). El stack es genérico: cada pantalla resuelve el `eventId` del route. Sólo tocarías el stack si el evento introduce una **sub-pantalla nueva** que no existe aún.
