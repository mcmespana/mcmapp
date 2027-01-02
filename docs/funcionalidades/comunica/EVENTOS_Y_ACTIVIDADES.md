# Eventos y actividades (Comunica)

## 1. Qué es

Dos apartados distintos del área nativa de Comunica, que no hay que confundir:

- **Eventos (`/comunica/eventos`)**: la herramienta del equipo para **pasar lista en un evento** (convivencia, excursión, campamento): «¿estamos todos en el autobús?». Funciona sin cobertura.
- **Actividades (`/comunica/actividades`)**: en pantalla se llama «Eventos». Es lo de la familia: a qué actividades se puede apuntar quien se ve, a cuáles ya se ha apuntado, la ficha de cada una y el alta.

## 2. Quién lo ve

| Apartado | Quién | Si no puede |
|---|---|---|
| Pasar lista en un evento | `monitor`, `coordination` o `accompaniment`; el alcance de coordinación no recorta (los eventos son de toda la delegación) | Un evento fuera de su alcance → 403 `forbidden`, exista o no |
| Eventos de la familia | `member` y `child` (miembro, o un familiar viendo a un hijo). El familiar a secas (`guardian`) viéndose a sí mismo **no** tiene esta sección: solo Pagos | La entrada no sale (`sectionVisible`, `utils/comunica/profiles.ts`) |

- Eventos de pasar lista: la delegación de trabajo elegida va en la cabecera `X-Comunica-Delegation`.
- Eventos de la familia: cuelgan de `/v1/profiles/:pid/…`; un `pid` ajeno da 403. Cambiar de hijo deja en la misma pantalla con el otro perfil (un evento no es de nadie).
- Viendo a un hijo no se pasa lista.

## 3. Pantallas y rutas (`mcm-app/app/(tabs)/comunica/`)

| Ruta | Qué enseña | Componente |
|---|---|---|
| `eventos/` | Elegir evento: hoy, próximos, ya pasados del curso, buscador con más de 8, y lo que quedó sin subir | `eventos/EventsIndexScreen` (+ `EventCards`) |
| `eventos/[eventId]` (`view`, `by`, `group`, `session`) | La lista del autobús para marcar; con `view` una pestaña de grupos de actividad (solo lectura); con `by` la lista partida por esos grupos | `eventos/EventScreen`, `EventRollList`, `ActivityTabView` |
| `actividades/` | «Para apuntarte» y «Te has apuntado». Si queda algo por pagar, «Pagos pendientes» (`pendingSummary`): al final, y arriba desde seis días antes de que venza un pago | `actividades/ActivitiesScreen`, `EventCard` |
| `actividades/[eventId]/` | Ficha: cartel, datos, cuerpo en bloques, mapa, adjuntos y la acción | `actividades/EventDetailScreen`, `EventCover`, `EventBody`, `BodySections`, `ImageViewer` (todas las imágenes del evento, deslizando o con flechas: `utils/comunica/eventImages.ts`) |
| `actividades/[eventId]/inscribirme` | Alta corta (ver [INSCRIPCIONES.md](INSCRIPCIONES.md)) | `inscripciones/SignupScreen` |
| `actividades/publica/[slug]` | Puente del enlace público `/actividades/?e=`: con sesión va a la ficha del perfil que se ve; sin sesión, «Entra para apuntarte» | `actividades/ActivityBridgeScreen` |

**Personas de fuera** (20/12/2026): quien en el CRM solo tiene el papel «Externo» (lo apunta Comunica Tools con «Persona de fuera», `comunicaTools:docs/EXTERNOS.md`) llega con `external: true` y sale en su bloque **«De fuera»**, detrás de las otras delegaciones y antes de los monitores (`courseSections`).

`ShareEventButton` pone «Compartir evento» en la cabecera del evento de pasar lista (funciona sin conexión).

## 4. Datos

| Método y ruta | Uso | En el móvil |
|---|---|---|
| `GET /v1/events` | Eventos de pasar lista (de la delegación dueña, del curso, de 50 días o menos; sin sesiones semanales ni reuniones; los nacionales no salen) | Se guarda |
| `GET /v1/events/:id/roll` | Inscritos, marcas por sesión, «No van» y grupos de actividad, en una sola consulta | Se guarda (es lo que se usa sin cobertura) |
| `PUT /v1/events/:id/roll` | Guardar marcas; con `sessionId: null` el servidor crea la sesión del día | **Por la cola** (`kind: 'event-roll'`) |
| `GET /v1/profiles/:pid/events` | `toSignUp` y `signedUp` | Se guarda (sin datos personales) |
| `GET /v1/profiles/:pid/events/:eventId` y `…/by-slug/:slug` | Ficha (`EventDetail`) | Se guarda; los archivos, nunca |
| `GET …/events/:eventId/documents/:documentId` | Adjunto del evento, binario con sesión | Se baja a `comunica/open/` y se borra al cerrar el visor |

- La salud nunca viaja en la lista de pasar lista: solo marcas (`badges`).
- `GET /v1/public/events/:slug` (ficha sin sesión) está **pendiente** en el servidor: sin sesión la app dice «Entra para apuntarte».
- Hoy, lo pasado y lo próximo lo clasifica la app con la fecha de hoy, para que lo guardado siga bien al día siguiente sin red.

## 5. Reglas que no se rompen

- Una escritura de la lista va siempre por la cola y el borrador se ve al momento; lo no enviado no se toca (una marca no se borra). «Están todos» marca solo lo sin marcar y lo que se ve.
- Los grupos de actividad son de solo lectura en la app: los crea y reparte Comunica Tools.
- El cuerpo de la ficha viaja en bloques (`BodyBlock`) y la app **no interpreta HTML**: un bloque de tipo desconocido no se pinta; imágenes solo `https`; vídeo como miniatura, nunca un WebView en el scroll.
- **Secciones con formato propio** (`utils/comunica/bodySections.ts`): «Preguntas frecuentes», «Qué llevar», «Qué incluye» y «Plan de viaje» o «Plan de pagos» se reconocen por su Título 1, con las mismas reglas que la web (`mcm_cuerpo_seccion()` de `comunicaAreaPrivada:inc/eventos-cuerpo.php`). Si cambian allí, cambian aquí. Cómo se escriben: `comunicaFormularios:inicio/PLANTILLA-EVENTO.md`.
- La acción de la ficha sigue este orden (`utils/comunica/eventSignup.ts`): pasado → con plaza → no es para ti → fuera de plazo → abierta. «Inscribirme» es la única acción principal. La ficha se sirve aunque no sea para ti, con el motivo en `signup.audience`.
- `capacity` y `price` a 0 llegan como `null`.
- Sin conexión, «Inscribirme» no hace nada y lo dice.
- **Eventos restringidos de la app** (`GET /v1/me/event-access`, solo booleanos `linked/self/child`, `persist: false`): es la puerta de los eventos de la **MCM App** (p. ej. `congresomc27`), no de estas pantallas. Vive en `services/comunica/eventAccess.ts` y `components/events/EventGate.tsx`. Ver [`../EVENTOS.md`](../EVENTOS.md), «Eventos restringidos».

## 6. Ficheros clave y tests

- Componentes: `mcm-app/components/comunica/eventos/`, `…/actividades/`.
- Hooks: `hooks/comunica/events.ts`, `useActivities.ts`. Lógica pura: `utils/comunica/{events,eventRoll,activityGroups,nameKey,activityList,eventSignup,eventWindow,recordDates,bodyLinks,bodySections,eventMap,eventShare}.ts`.
- Falsos: `services/comunica/fake/events.ts`, `fixturesEvents.ts`, `profileEvents.ts`.
- Tests (`mcm-app/__tests__/comunica/`): `eventsFake`, `eventUtils`, `eventScreens`, `eventShare`, `activityLogic`, `bodySections`, `activitiesScreen`, `adopcionActividades`, `eventAccessService`.

## 7. Relacionados

- [INSCRIPCIONES.md](INSCRIPCIONES.md), [PAGOS.md](PAGOS.md), [GESTOR_DE_EVENTO.md](GESTOR_DE_EVENTO.md)
- [`../EVENTOS.md`](../EVENTOS.md) (eventos de la app y restringidos)
- Contrato: [`../../contratos/COMUNICA_API.md`](../../contratos/COMUNICA_API.md) («Pasar lista en un evento», «Familias: eventos y su ficha»)
- Planes: [`07-eventos.md`](../../planes/area-nativa/07-eventos.md), [`13-eventos-y-ficha.md`](../../planes/area-nativa/13-eventos-y-ficha.md)
