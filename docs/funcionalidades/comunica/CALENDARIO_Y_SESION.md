# Calendario y sesión del sábado (área nativa «Comunica»)

Son dos apartados distintos que comparten carpeta de rutas: el **Calendario** de una persona (`calendario/*`) y la
**sesión del sábado** que recibe el monitor (`sesion/*`).

## 1. Qué es

- **Calendario**: el mes (o la agenda) de la persona que estás viendo, con sus sesiones coloreadas por asistencia y los
  eventos con plaza o abiertos a inscripción. Solo lee.
- **Sesión del sábado**: la actividad, los documentos y el horario de la tarde que coordinación prepara y le llega al
  monitor, con el botón «Ya la he leído». Cómo se prepara y se lanza (partes, avisos, pantalla de bloqueo, servidor)
  está en [`../SESION_MONITORES.md`](../SESION_MONITORES.md): aquí solo la vista del monitor.

## 2. Quién lo ve

- **Calendario**: cualquiera con sesión en el área. Es el de la **persona activa** (`useActiveProfile`): la propia o,
  si tienes hijos, la del hijo elegido en la barra «¿A quién ves?» (`profileBar: scope 'shared'`). El calendario de un
  hijo no es el del otro. Entra desde la portada de familias («Próximas actividades» → «Ver calendario»).
- **Sesión del sábado**: monitores de los grupos para los que coordinación la preparó, y quien coordinación añadió a
  mano. Si el servidor no te da acceso, «La sesión del sábado es de los monitores. Si crees que deberías verla, avisa
  a tu coordinación.» Coordinación la gestiona desde [COORDINACION.md](COORDINACION.md).
- **Una sesión del calendario** sin inscripción activa al evento: 403 → «Esta sesión ya no está disponible» (con
  «Volver»); lo mismo si no existe.

## 3. Pantallas y rutas (`app/(tabs)/comunica/`)

| Ruta | Qué enseña | Componente |
|---|---|---|
| `calendario` (`?vista=agenda`) | «Calendario», Mes / Agenda; el mes desde el lunes con hasta 4 puntitos por día, la lista del día debajo y la leyenda; en iPad y web anchos, mes y día en dos paneles | `calendario/CalendarScreen` (+ `CalendarParts`: `DayList`, `AgendaList`, `Legend`) |
| `calendario/sesion/[id]` | «Sesión» en hoja (`formSheet`): nombre, día, «17:30 – 19:00», estado en chip, el evento (toca y abre su ficha) y la descripción | `calendario/SessionScreen` |
| `sesion` | «Sesión del sábado»: con una sola por delante, la enseña directa; con varias, lista de tarjetas «Sin leer» / «Leída»; sin ninguna, «Aún no tienes ninguna sesión.» | `sesion/MySessionScreen` (`MySessionsScreen`) |
| `sesion/[planId]` | La sesión: una sección «Para <grupos>» por parte (actividad, nota y documentos), «Horario de la tarde» con el punto de «ahora» y el botón fijo «Ya la he leído» | `MySessionPlanScreen`, `PlanView`, `ScheduleTimeline` |

La sesión que viene también sale en la portada del monitor (`sesion/SessionPlanHomeEntry`: la de hoy o la próxima,
sin hueco vacío si no hay) y la abre la notificación `session_plan` o la pantalla de bloqueo.

Destinos desde el calendario: una sesión abre su hoja; un evento abierto a inscripción, su ficha
(`/comunica/actividades/[eventId]`); un evento con plaza, «Inscripciones».

## 4. Datos

| Endpoint | Para qué | En el móvil |
|---|---|---|
| `GET /v1/profiles/:pid/calendar` | Sesiones con su marca de asistencia y eventos (`registeredEvents`, `openEvents`) | Se guarda (`persist`, clave `['calendar', pid]`, 5 min); ni documentos, ni dirección, ni correo |
| `GET /v1/profiles/:pid/sessions/:id` | Detalle de una sesión (exige inscripción activa) | Se guarda; sin red, sale del calendario guardado |
| `GET /v1/me/session-plans` | Las sesiones del monitor, con partes, documentos, horario y `seenAt`/`readAt` | Se guarda |
| `POST /v1/me/session-plans/:id/read` | «La he abierto» (`seen`) y «ya la he leído» (`read`) | **Cola de escrituras**: `kind: 'plan-read'`, clave `plan-read:<planId>:<estado>` |

El calendario no escribe nada. En la sesión, abrirla marca `seen` una vez (se reintenta si la cola aún no está montada)
y el botón marca `read`; ambos se ven al momento en la pantalla y en la Live Activity, y suben por la cola también
sin red. Apuntarse a un evento invalida la caché del calendario.

## 5. Reglas que no se rompen

- **Color de una sesión** (`sessionState`): si empieza después de ahora es «Próxima», tenga la marca que tenga; si no,
  cuando acaba, «Asististe» (`yes`) o «No asististe» (`no_unjustified`); viendo a un hijo, «Vino» y «No vino». **Sin
  marca, o aún en curso, no se dice nada** (ni en la leyenda): nunca que falta la lista (usuario, 1/1/2027). «Parcial» se junta con
  «Asististe» y «Justificada» con «No asististe» (`JOIN_PARTIAL_AND_JUSTIFIED`, decisión `calendario-marcas`, como el
  plugin).
- **Bandas de evento** («Con plaza», «Abierto a inscripción»): no se pintan si el evento ya aporta sesiones; un evento
  de varios días marca todos sus días. Al cambiar de mes se elige hoy si cae dentro, si no el día 1.
- «17:30 – 19:00»: si la sesión no tiene fin o cruza la medianoche, solo el inicio. Todo en hora de Madrid.
- **Un monitor recibe la suma** de las partes de sus grupos; las que no son suyas no llegan. A quien coordinación
  añade a mano le llega la sesión entera.
- **«Ya la he leído»** solo aparece mientras no está leída; después, «La marcaste como leída el … a las …».
- Los documentos de la sesión son enlaces https que se abren fuera (Google Docs, Drive, PDF); la app solo enseña el
  nombre y el dominio.
- La pantalla de bloqueo **nunca enseña el horario entero**, solo la fase y cuánto queda (lo vigila
  `__tests__/sesionActivityRender.test.ts`; detalle en SESION_MONITORES.md).
- La asistencia de un hijo tiene su pantalla: [ASISTENCIA.md](ASISTENCIA.md).
- No se inventan sesiones ni listados que el plugin tiene desactivados («Mis sesiones»,
  crear/editar sesiones, suscripción `.ics`).

## 6. Ficheros clave y tests

- Calendario: `utils/comunica/calendar.ts` (`sessionState`, `dayItems`, `dotsOf`, `monthWeeks`, `agendaOfMonth`,
  `CALENDAR_TEXT`), `hooks/comunica/useCalendar.ts`, `components/comunica/calendario/*`; reutiliza
  `components/calendar/SwipeableMonthCalendar`.
- Sesión: `hooks/comunica/sessionPlans.ts` (`useMySessionPlans`, `useMarkSessionPlan`),
  `utils/comunica/sessionPlans.ts` (`featuredPlan`, `dayLabel`, horario, fases), `components/comunica/sesion/*`,
  manejador `plan-read` en `ComunicaAreaProvider.tsx`.
- Tests (`mcm-app/__tests__/comunica/`): `docsCalendarLogic.test.ts`, `docsCalendarScreens.test.tsx`,
  `sessionPlans.test.ts`, `sessionPlansPace.test.ts`; `__tests__/sesionActivityRender.test.ts`.

## 7. Documentos relacionados

- [`../SESION_MONITORES.md`](../SESION_MONITORES.md) (preparación, avisos, pantalla de bloqueo, servidor)
- Plan del calendario: [`../../planes/area-nativa/16-documentos-y-calendario.md`](../../planes/area-nativa/16-documentos-y-calendario.md)
- [`../../planes/PLAN_LIVE_ACTIVITIES.md`](../../planes/PLAN_LIVE_ACTIVITIES.md) · [COORDINACION.md](COORDINACION.md)
- Contrato: [`../../contratos/COMUNICA_API.md`](../../contratos/COMUNICA_API.md)
