# Gestor de un evento (Comunica)

## 1. Qué es

«Eventos que gestionas»: quien Comunica Tools ha nombrado gestor/a de un evento ve desde la app a **todos** los inscritos (de su delegación o no), abre sus fichas, escribe notas, marca quién ha **llegado** (check-in) y reparte **habitaciones**. Es lo mismo que el check-in de Comunica Tools y se guarda en el mismo sitio, así que lo marcado en un lado se ve en el otro en directo. **Nada va al CRM.** No es la asistencia por días de «Pasar lista en un evento».

## 2. Quién lo ve

- Quien Comunica Tools ha nombrado gestor/a de ESE evento (tabla `event_managers`), mientras el evento siga siendo de la delegación con la que se le nombró. **No pide papel de equipo**: puede ser una madre que ayuda en la puerta.
- `Me.managesEvents: true` enciende la entrada (portada del equipo y de la familia, `ManagedHomeEntry`). Un evento en marcha sale como tarjeta que abre el check-in; siempre queda la fila «Eventos que gestionas». **Pasados 2 días del último evento** (y sin ninguno hoy ni por venir) la fila baja al final de la portada (`managedEntryLate`, 20/12/2026).
- Fuera de eso: 403 `event_out_of_scope` (exista o no); ficha de alguien sin inscripción en ese evento, `person_out_of_scope`; inscripción de otro evento, `registration_out_of_scope`. Sin Supabase, 503 `no_checkin_store`.
- Estas rutas no llevan la cabecera de la delegación de trabajo.

## 3. Pantallas y rutas (`mcm-app/app/(tabs)/comunica/gestion/`)

| Ruta | Qué enseña | Componente |
|---|---|---|
| `gestion/` | Eventos de hoy y próximos con «llegados/inscritos»; los pasados (último mes), plegados abajo | `gestor/ManagedEventsScreen` |
| `gestion/[eventId]` | Check-in: cifra y barra, buscador, «Filtros», «Habitaciones», chips Todos/Faltan/Están/No vienen, «Llega» por fila, selección múltiple | `gestor/CheckinScreen`, `CheckinRow`, `CheckinFiltersSheet` |
| `gestion/[eventId]/habitaciones` | Reparto por plantas, «Sin habitación» primero, ocupación y aviso si alguna se pasa | `gestor/RoomsScreen` |
| `gestion/[eventId]/persona/[personId]` | Ficha: llegada, habitación, nota, «A tener en cuenta», contacto, monitor/a, autorizaciones y datos personales plegados | `gestor/ManagedPersonScreen` |
| (hoja) | Selector de habitación de un toque; etiqueta de habitación en cada fila | `gestor/RoomSheet`, `RoomTag`, `useRoomPicker` |

El interruptor «Habitación al llegar» es una preferencia del móvil. Mantener pulsado selecciona varios: «No vienen», «Habitación» y «Llegan (N)».

Sin alojamiento en el evento no sale nada de habitaciones (ni botón, ni filtro, ni agrupar). **Agrupar** (20/12/2026, `DEFAULT_GROUP_BY`): de base **Delegación y curso** (cada delegación aparte, la que más gente lleva arriba; dentro, por apellido; con una sola delegación no se repite su nombre). También Curso, **Delegación y grupo**, **Grupo** (el de COM-LC o MIC/COM vigente, por edad media, los más jóvenes arriba, «Sin grupo» al final), Todos juntos (alfabético), Edad, Delegación, Papel y Habitación.

### Cobro en la puerta (13/12/2026)

Sirve para los dos casos:

- **Evento con pagos en el CRM** (fines de semana grandes, se paga antes): si al llegar aún debe algo según el CRM, «Llega» no marca directamente sino que abre la hoja «¿cómo paga?». Si entra sin pagar, la fila se queda con **«Debe X €» en rojo** y la cabecera lo cuenta.
- **Evento sin pagos en el CRM** (la cena de Navidad: efectivo o Bizum allí): el botón **«Cobro»** (o «Ajustes» del evento en Comunica Tools) pone el **precio en la puerta** del evento (lo comparten todos los gestores y Comunica Tools). A partir de ahí, quien no tiene nada pagado en el CRM debe ese precio.

La hoja (`gestor/PaySheet`) trae el importe relleno y tres botones grandes: **Bizum**, **Efectivo**, **Tarjeta** (datáfono) y **Entra sin pagar**. Un toque deja hecho el check-in y el cobro (dos entradas de cola: `checkin` y `checkin-pay`). En la ficha, la fila «Pago» dice lo del CRM y lo de la puerta, con «Cobrar» / «Cambiar» (sin marcar la llegada). Filtro «Pago»: Deben / Pagado en la puerta. La cabecera suma lo cobrado en efectivo y en Bizum.

**Nada va al CRM**: el cobro se guarda junto al check-in en Supabase (`event_checkins.door_*`) y el precio en `event_door`. Los pagos del CRM se marcan en Comunica Tools.

### Personas de fuera (20/12/2026)

Quien en el CRM solo tiene el papel «Externo» (`comunicaTools:docs/EXTERNOS.md`) llega con `external: true`: «De fuera» en su línea y en el buscador, y su propia sección **«De fuera»** antes de «No van» en todas las formas de agrupar menos por habitación (`checkinSections`).

## 4. Datos

| Método y ruta | Uso | En el móvil |
|---|---|---|
| `GET /v1/managed-events` | Eventos que gestiona | Se guarda |
| `GET /v1/managed-events/:id` | Evento, inscripciones (sin salud, solo `badges`; con `pay` {due, paid} del CRM y `group`), `checkins` (con `door`), `rooms`, `roomExtras`, `doorPrice` | Se guarda (es lo que se usa en la puerta) |
| `GET …/checkins?since=` | Lo cambiado desde `since` | Se mezcla por `updatedAt`; la respuesta suelta no |
| `POST …/checkin` `{registrationIds, to, at}` | Llegada / no viene / pendiente | **Cola** (`checkin`), por tandas, siempre con `at` |
| `POST …/note` | Nota (300 máx., vacía la borra) | **Cola** (`checkin-note`, una entrada por inscripción) |
| `POST …/room` | Habitación (`null` = sin) | **Cola** (`checkin-room`), con «Deshacer» |
| `POST …/pay` `{registrationId, pay, amount?, arrive?, at?}` | Cobro en la puerta (`bizum`, `cash`, `card`, `unpaid`; `null` lo quita); con `arrive`, también la llegada | **Cola** (`checkin-pay`, una por inscripción) |
| `POST …/door` `{price}` | Precio en la puerta del evento (`null` = no se cobra) | Directo, con conexión |
| `GET …/people/:pid` | Ficha (teléfonos, familia, marcas, datos de monitor) | Se guarda como la de Grupos |
| `GET …/people/:pid/health` | Salud | **Nunca** |
| `GET …/people/:pid/personal` | Datos personales con documento (DNI) | **Nunca** |

- Lo de la cola se pinta encima de lo del servidor y sube solo, aunque no haya cobertura. Volver a marcar a alguien lo saca de las tandas aún sin subir.
- **Sondeo** (`useCheckinPolling`): cada 4,5 s, solo con la pantalla a la vista, la app en primer plano y sin saber que no hay red.
- Lo que el servidor rechaza (403, validación) no se pinta como hecho: aviso arriba con «Descartar».

## 5. Reglas que no se rompen

- Salud y DNI nunca se guardan en el móvil; la salud se pide con conexión y aparte, con un botón propio.
- Notas cortas (300) y **nunca datos de salud**.
- Una habitación debe ser de un alojamiento del evento (si no, 422 `room_not_in_event`); pasarse de plazas se deja, pero lo avisa la app. `roomExtras` (gente a mano y plazas reservadas) cuenta en la ocupación.
- La fila del check-in no es la de asistencia del plan 04: solo dice si ha llegado.
- Colores de ocupación con los tokens de estado: verde con hueco, ámbar llena, rojo pasada.

## 6. Ficheros clave y tests

- `mcm-app/components/comunica/gestor/` (cobro: `PaySheet.tsx`, `useDoorPay.tsx`), `hooks/comunica/managedEvents.ts`, `useOutbox.ts`.
- `utils/comunica/checkin.ts` (mezcla, cola, cifras, buscador, filtros, `CHECKIN_KIND`, `CHECKIN_NOTE_KIND`, `CHECKIN_ROOM_KIND`, `CHECKIN_PAY_KIND`; cobro: `owedOf`, `payLook`, `doorTotals`), `utils/comunica/rooms.ts`.
- Falso: `services/comunica/fake/managedEvents.ts` (usuarios `coordination` y `memberNoKids`; mando `othersCheckIn`).
- Tests: `checkinLogic`, `checkinScreens`, `managedEventsFake`, `roomsLogic`, `monitorProfileRules`.

## 7. Relacionados

- [EVENTOS_Y_ACTIVIDADES.md](EVENTOS_Y_ACTIVIDADES.md)
- Contrato: [`../../contratos/COMUNICA_API.md`](../../contratos/COMUNICA_API.md) («Gestor de un evento»)
- Plan: [`18-gestor-de-evento.md`](../../planes/area-nativa/18-gestor-de-evento.md) (incluye dudas del contrato abiertas)
- Servidor y Comunica Tools: `comunicaMiddleware:docs/GESTOR-EVENTO.md`, `comunicaTools:docs/GESTORES-EVENTO.md` y `docs/CHECKIN.md`
