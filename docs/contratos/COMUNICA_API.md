# Contrato App ↔ `mcm-comunica-api` (área privada nativa)

> Para quien construya el servidor del área privada nativa. La fuente de la
> verdad son los esquemas zod de
> [`mcm-app/services/comunica/contract.ts`](../../mcm-app/services/comunica/contract.ts):
> este documento los explica en prosa. Si discrepan, manda el código y se
> arregla aquí.
>
> Plan: [`docs/planes/area-nativa/00-contrato-y-servidor-falso.md`](../planes/area-nativa/00-contrato-y-servidor-falso.md).
> Mientras no exista el servidor, la app habla con un **servidor falso** en
> memoria con datos inventados (`mcm-app/services/comunica/fake/`), que
> implementa exactamente esto, autorización y rechazos incluidos: es la mejor
> referencia de comportamiento.

## 1. Reglas generales

- Rutas bajo `/v1/`, JSON, `Authorization: Bearer <token de acceso>` (lo da el
  acceso del plan 02).
- **Errores**: `{ "error": { "code", "message", "reason"? } }`.

  | `code`            | HTTP | Cuándo                                                                                                           |
  | ----------------- | ---- | ---------------------------------------------------------------------------------------------------------------- |
  | `unauthenticated` | 401  | Sin sesión o caducada: la app vuelve a pedir el acceso                                                           |
  | `forbidden`       | 403  | Fuera de tu alcance — **también si no existe**: nunca un 404 que confirme que algo existe fuera de tu delegación |
  | `not_found`       | 404  | Solo para cosas de tu alcance                                                                                    |
  | `validation`      | 422  | La petición no vale; `reason` dice por qué (p. ej. `nothing_marked`)                                             |
  | `crm_unavailable` | 503  | El CRM no contesta. La app deja la escritura en su cola y reintenta                                              |
  | `conflict`        | 409  | —                                                                                                                |
  | `rate_limited`    | 429  | —                                                                                                                |

- **Fechas**: instantes en ISO 8601 **con zona** (`2026-10-25T10:00:00+02:00`);
  días como `YYYY-MM-DD` en hora de Madrid. La trampa del CRM (fechas en UTC
  sin zona) la resuelve el servidor; la app nunca adivina.
- **Ids**: los del CRM, como cadena opaca.
- **Escrituras idempotentes**: llevan `clientId` (UUID v4 del móvil). El mismo
  `clientId` dos veces devuelve el mismo resultado sin escribir otra vez.
- **Cola del servidor (6/11/2026)**: pasar lista (grupo, evento y monitores),
  avisos, pañuelo, poner grupo y «mis datos de monitor» van por la cola del
  middleware (`comunicaMiddleware:docs/COLA.md`). Si la app manda
  `X-Comunica-Queue: 1` (todas las escrituras de la app nueva lo llevan) y el
  CRM tarda más de 2,5 s, contesta **`202 { clientId, status: 'queued' }`**:
  ya la tiene y la sube él. Para saber cómo acabó, se manda **lo mismo otra
  vez** (mismo `clientId`): `202` mientras sigue, `200` con el resultado de
  siempre o el error que tuvo. Sin la cabecera (apps viejas) el servidor
  espera, como antes.
- Toda lectura lleva **`generatedAt`** (hora del servidor).
- **Nada de nombres del CRM** en el contrato (`ajmcm_…`, `stic_…`): el servidor
  traduce, con los nombres de `comunicaAreaPrivada/docs/comunica/CAMPOS.md`.
- **La salud nunca viaja en una lectura que el móvil guarda**: solo la marca
  (`badges.healthNote`, `badges.healthOther`). El texto, solo en
  `GET /v1/people/:id/health`, que la app pide con conexión y no guarda.
  - `healthNote` = hay texto en alergias, intolerancias o tratamientos.
  - `healthOther` = hay texto en enfermedades u otras patologías (TEA, TDAH…).
    Marca menor y aparte; pueden ir las dos. Con «No» al uso de los datos de
    salud, ninguna de las dos.
- Todo acotado por **delegación** (`assigned_user_id`, como en el plugin) y
  por los grupos de la persona. Sin paginación: más de 1.000 elementos en una
  respuesta es un fallo de alcance.
- `?fresh=1` en una lectura = «no me des tu caché» (el `?refrescar=1` del
  plugin; lo manda el deslizar para refrescar).

## 2. Vocabulario

El glosario completo está en el plan 00 §1. Lo mínimo:

| Contrato     | Es                                                                                                     | En el CRM                                     |
| ------------ | ------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| `Delegation` | delegación                                                                                             | usuario de la delegación (`assigned_user_id`) |
| `Person`     | persona                                                                                                | `Contacts`                                    |
| `Group`      | grupo                                                                                                  | `ajmcm_GRUPOS`                                |
| `stage`      | etapa: `mic`, `com`, `lc`, `apoyo`                                                                     | —                                             |
| `segment`    | `com_1`…`com_3`                                                                                        | `ajmcm_segmento_com_c`                        |
| `Session`    | un sábado, una reunión, un día de evento                                                               | `stic_Sessions`                               |
| `RollCall`   | lista                                                                                                  | `LIS_listas`                                  |
| `Mark`       | marca: `yes`, `partial`, `no_justified`, `no_unjustified`, o `null` = **sin marcar** (no es una falta) | `stic_Attendances`                            |

## 3. Rutas que hay hoy

### Acceso

- `GET /v1/me` → `{ generatedAt, me: Me }`. `Me` = persona, delegación,
  papeles (`monitor`, `coordination`, `accompaniment`, `member`, `guardian`),
  alcance (`'delegation'` o `{ stages?, segments? }`) y `canSeeHealth`.
  (El resto del acceso —código, verificación, refresco, salir— lo define el
  plan 02.)
- `POST /v1/auth/app-account` `{ idToken, personId? }` → como `verify` (también «¿Quién eres?»): entrar con la cuenta de
  Google o Apple de la app (pase de Firebase). `validation`: `bad_app_token` (pedir otro) o `no_match` (ofrecer código o DNI).
- `POST /v1/auth/exchange` `{ magic }` o `{ token }` → sesión nativa a partir de un enlace del plugin (plan 10).
- `POST /v1/auth/code` `{ email }` o `{ dni }` → `202 { sentTo }` (el correo tapado, **también por DNI**). **Se dice si
  no existe** (como la web, 31/10/2026): `422 validation` con `no_match` (correo o DNI sin ficha), `no_email` (DNI con
  ficha sin correo) o `bad_body`; `429 rate_limited` con `too_many_misses` (8 fallos en 30 min desde esa red, `retryAfter`
  1800: ni se mira el CRM) o sin motivo (tope de envíos: 5 por correo cada 20 min, 30 por IP y hora); `503
  crm_unavailable` NO es «no existe» (la app no manda al DNI por esto). Pantalla: `02-acceso.md`, «Si el correo no
  existe».

### Pasar Lista (plan 04)

- `GET /v1/groups` — la **estructura** del curso: grupos de la delegación con
  sus recuentos y monitores, `myGroupIds` (los de la persona; pueden ser
  varios), `stageEvents` (el evento semanal de cada etapa con sus sesiones),
  `hiddenGroups`, `participantsWithoutGroup`. Cambia poco: el móvil la guarda
  12 h.
- `GET /v1/today` — el **estado**: listas del curso de toda la delegación
  (`RollCallSummary`), eventos que empiezan o acaban hoy, cuántos eventos hay
  este curso y, solo a coordinación, la reunión pendiente. El móvil la guarda
  5 min.
- `GET /v1/sessions/:sid/groups/:gid/roll` — una lista: la sesión, el grupo,
  la lista si ya está pasada, sus monitores y una entrada por chaval con su
  marca, su nota y hasta **3 marcas anteriores** (sesiones del mismo evento
  celebradas antes, la última primero).
- `PUT /v1/sessions/:sid/groups/:gid/roll` — guardar (`action: 'save'`, con
  `marks` y `notes` por persona) o «Sin registro» (`action: 'skip'`).
  - Rechazos (`validation` + `reason`): `nothing_marked`, `session_in_future`,
    `already_taken` (un `skip` sobre una lista ya pasada o sin registro).
  - La app manda **personas y marcas, nunca ids de inscripción ni de lista**.
    Si alguien no está inscrito, el servidor lo inscribe; si no puede, vuelve
    en `notSaved` con `no_registration`. Quien ya no está en el grupo,
    `not_in_group`.
  - **No se reescribe lo que no cambia** (ni marca ni motivo iguales).
  - Responde la lista **releída** del CRM, su resumen y `notSaved`.

### Grupos y fichas (plan 05)

- `GET /v1/groups` (el del plan 04) sirve también aquí. `counts.participants`
  puede ser **`null`** = no se sabe (el mapa de relaciones vino a medias y no
  hay recuento fresco): la app no pinta número. **Nunca un cero inventado**
  (`MIS-GRUPOS.md` §8 del plugin).
- `GET /v1/people` → `{ generatedAt, season, seasonClosed, people:
  ParticipantRow[] }`: **todos** los participantes con relación vigente con la
  delegación, con grupo o sin él (`groupId: null` y su
  `unassignedMembershipId`). `ParticipantRow` = persona + `schoolLevel?`
  (`{ key, label }`: la clave de curso —`ep3`…`eso4`, `bach1`, `bach2`,
  `fp_gm`, `fp_gs`, `university`, `other`— o `null` si el texto no se
  reconoce; `label` la corta, «4 EP», «1 ESO»; el curso es el de la relación
  y, si no, el del grupo) + `age?`. Sin curso, el campo no viene.
  `seasonClosed: true` = el curso anterior se cerró y el nuevo no está
  abierto (la app lo explica con el texto del plugin).
- `GET /v1/groups/:id` → `{ generatedAt, group, monitors, participants }`.
  Monitores **sin marcas**. De otra delegación → 403.
- `GET /v1/groups/:id/people` → `{ generatedAt, people }` (`GroupPeople`,
  9/12/2026): las fichas de los participantes de UN grupo de la delegación de
  trabajo, de una vez (cada una igual que `GET /v1/people/:id`, sin su
  `generatedAt`; quien no se puede ver no sale; tope de 60). Es para la
  precarga de Grupos; con un servidor sin la ruta, la app las pide sueltas.
  Grupo de otra delegación, borrado o inexistente → 403.
- `GET /v1/people/:id` → la ficha (`ParticipantProfile`): persona, grupo
  (`null` = sin grupo), teléfonos en bruto (`own`, `emergency`), familia
  (`guardians`, **de los dos lados de la relación, sin repetidos y con el
  tutor 1 —el primero dado de alta— primero**; con o sin teléfono), las siete
  autorizaciones (`true`/`false`/`null` = sin contestar: **un vacío no es un
  «no»**), marcas, pañuelo (`none`, `red`, `green`, `blue`, `yellow`,
  `cross`, `unknown`), eventos del curso (`status`: su marca, `no_roll`,
  `registered` o `cancelled`), avisos **del curso** (sin número: lo pone la
  app ordenando por fecha e id), `noticeLimit` y la asistencia (`sessions`,
  `marks` con el «sin marcar» explícito como `null`, `reasons`) o `null` si
  no tiene sábados que contar. Solo si la persona tiene relación vigente de
  participante con la delegación; si no, **403 sin decir si existe**. El
  móvil la guarda: **sin datos personales ni salud**.
- **La matriz de privacidad** (`comunicaMiddleware:docs/PRIVACIDAD.md`): cada
  delegación decide qué ve cada papel. Lo oculto **no viaja** y su clave va en
  `hidden` (ficha, datos personales, salud y tarjeta o ficha de un monitor);
  una clave desconocida se ignora. `temporary: true` = se abre solo por hoy (un
  evento, un grupo cubierto): no se guarda. `Me.privacyTag` cambia con la
  matriz: la app tira las fichas guardadas. Un monitor/a no se abre como
  participante a otro monitor/a: 403 `monitor_profile`.
- `POST /v1/groups/:id/cover` → `{ day }`. «Hoy le estoy cubriendo»: abre los
  teléfonos y la salud de ese grupo hasta medianoche. Se ofrece solo si
  `GET /v1/groups/:id` trae `cover` (`available` o `today`).
- `GET /v1/people/:id/personal` → nacimiento, documento (`kindLabel`,
  `number`), dirección en una línea, ciudad, centro, correo, talla, etapa,
  nivel COM y nº de persona. **El móvil no lo guarda nunca** (decisión
  `offline`): solo con conexión.
- `GET /v1/people/:id/photo?v=` → la miniatura. La URL lleva la versión (con
  ella, `max-age` de un año); sin foto no hay `photoUrl` y no se pide. Fuera
  de alcance → **403, no 404**. La app la pide con el token en la cabecera.
- `POST /v1/people/:id/notices` `{ clientId, date, reason, familyNotified,
  sessionId? }` → `WriteResult` + `notice`. Fecha futura → **se recorta a
  hoy** (Madrid); motivo vacío → `validation` / `empty_reason`.
- `PUT /v1/people/:id/scarf` `{ clientId, scarf }` (sin `unknown`) →
  `WriteResult`. No se reescribe si no cambia.
- `PUT /v1/memberships/:id/group` `{ clientId, groupId }` → `WriteResult`.
  **Solo coordinación** (acompañamiento no); el grupo y la RELACIÓN tienen
  que ser de su delegación. Pone grupo a una relación que ya existe; **nunca
  crea una**. Fuera de eso, 403.
- Si el CRM no contesta: `crm_unavailable`, **nunca una lista vacía**.
  Una relación con fin vacío o `0000-00-00` está vigente.

### Coordinación (plan 06)

Esquemas en `services/comunica/contract.ts` (bloque «Coordinación»). Todo de
la delegación de quien llama; el alcance es **la suma** de sus relaciones de
coordinación y acompañamiento vigentes (`alcance-coord`).

- `GET /v1/coordination` → `{ generatedAt, weeklyMonitorsRoll, lastSession,
  team }`. Coordinación o acompañamiento (si no, 403). `weeklyMonitorsRoll`
  solo a coordinación. `team`: `TeamMember[]` ordenados por curso → grupo →
  apellido; los que no van por grupos de Pasar Lista llevan `unassigned`
  `{ membershipId, kind, outsideGroupName? }` (plugin, 24-25/10/2026):
  - `kind: 'none'`: sin grupo de verdad (vacío o el comodín «POR DEFINIR»).
    Se vincula. Solo para quien ve toda la delegación.
  - `kind: 'support'`: de un grupo de **Apoyo** (no pasa lista). Lo ven
    **todas** las coordinaciones, también las de una etapa.
  - `kind: 'outside'`: de otro grupo que no pasa lista (Najar, Ruah…). Solo
    para quien ve toda la delegación; la app lo pliega al final.
- `GET /v1/coordination/summary` → el Resumen de grupos: `{ season, scoped,
  stripLimit, mine, rest, review }`. Todo el equipo. «Sin grupo asignado» de
  `review` = solo **participantes MIC-COM** (no adultos de COM-LC).
- `GET /v1/coordination/monitors-roll?kind=weekly|meeting&stage=&session=` →
  la lista de monitores. Solo coordinación. Semanal: una por etapa del alcance,
  cada una sobre su evento (`stages`, `stage`). Cada fila lleva `optional`:
  en la semanal, `true` para quien no va por grupos (Apoyo, otros grupos, sin
  grupo), que van en la lista de la etapa por defecto, **de joven a mayor**
  (sin fecha de nacimiento, al final y por apellido). En una reunión, `true` para
  quien está fuera del alcance de quien pasa lista (puede que no le toque ir; plugin, 31/10/2026).
- `PUT /v1/sessions/:id/monitors-roll` `{ clientId, kind, marks }` →
  `WriteResult` + `rollCall`. **Una marca por fila, ninguna `null`**: el verde
  es un dato y se escribe `yes`. Las filas `optional` sin marcar **no van** y
  no se escriben ni cuentan. El servidor crea las inscripciones que falten, no
  reescribe lo que no cambia, recorta el motivo a 255 y no duplica con el mismo
  `clientId`. Sesión futura (salvo la próxima si no ha empezado ninguna, o una
  reunión) → `validation` / `session_in_future`.
- `GET /v1/coordination/meetings` → las reuniones de programación del curso,
  de la más reciente a la más antigua. Solo coordinación.
- `POST /v1/meetings` `{ clientId, name (1-120), date, startTime, durationHours
  (1 · 1,5 · 2 · 3 · 4) }` → `WriteResult` + `meeting`. Crea el evento del
  curso si no existe.
- `POST /v1/coordination/roll-reminders` `{ clientId, groupIds (1-60),
  message (1-120, una línea) }` → `WriteResult` + `{ monitors, reached,
  recent }`. Solo coordinación y solo grupos de su alcance (si no, 403).
  Manda un aviso `rollcall_due` al móvil de cada monitor vigente de esos
  grupos, con el texto tal cual (el único aviso del área con texto libre) y
  **sin mirar la preferencia `rollCallDue` del móvil**. `monitors` son los
  monitores de los grupos avisados y `reached` los que tienen algún móvil
  registrado; `recent`, los grupos saltados porque ya se les avisó hace menos
  de 10 minutos. Si Expo falla, 503 `push_failed` (se puede repetir con el
  mismo `clientId`).
- `GET /v1/monitors/:id` → la ficha del monitor (sin seguimientos, sin
  familia, sin salud). Coordinación (monitor de su alcance) o acompañamiento;
  si no, 403.
- `GET /v1/monitors/:id/card` → la tarjeta de un monitor/a de la delegación,
  para cualquiera del equipo: nombre, grupos y, si la matriz lo enseña,
  teléfono (con `doNotCall`), correo y alergias. No se guarda nunca.
- **Acompañamiento** (propietario, 23/12/2026). Todo pide el papel de
  acompañamiento; **coordinación sin él, 403** (también es acompañada).
  - `GET /v1/accompaniment` → `{ season, goal, canAppoint, companions:
    [{ person, monitorIds }] }`: quién acompaña y a quién, quien pide el
    primero. `goal` = 3 momentos por curso.
  - `GET /v1/accompaniment/moments` → `{ season, moments: [{ monitorId,
    dates }] }`: los días del curso con un seguimiento de acompañamiento, sin el
    texto. **Nunca los de quien pide**; quien no sale, no tiene ninguno. No se
    guarda en el móvil.
  - `GET /v1/accompaniment/candidates` → a quién se puede nombrar (monitores,
    coordinación y gente de los grupos, 18 años o más, que no acompañe ya). Solo
    con `canAppoint` (acompaña a toda la delegación); si no, 403.
  - `POST /v1/accompaniment/companions` `{ clientId, personId }` →
    `WriteResult` + `person`: crea en el CRM la relación
    `acompanamiento_mic_com` desde hoy. Si ya la tiene, `applied` sin tocar nada.
  - `PUT /v1/accompaniment/companions/:id/monitors` `{ clientId, add, remove }` →
    `WriteResult` + `monitorIds`. Por diferencias. 403 `not_companion` y
    `monitor_out_of_scope`; 422 `self`. Va a `comunica_mw.accompanied`, no al CRM.
  - `GET /v1/accompaniment/plans` → `{ plans: [{ id, companionId, monitorId,
    date, time, place?, note?, text?, calendar, invite }], email }`: los
    acompañamientos programados que siguen sin escribir. `note` y `text` (lo poco
    que ya hay escrito), solo en los propios; nunca los que son sobre quien pide.
    `email`, el de su ficha (`null`, no tiene). No se guarda en el móvil.
  - `PUT /v1/accompaniment/plans/:id` `{ clientId, monitorId, date, time, place?,
    note?, calendar, invite }` → `WriteResult` + `plan` + `mail: { me, monitor }`
    (`none` | `sent` | `no_email` | `failed`). `:id` es un UUID que pone el
    móvil: repetir no duplica. El plan se guarda **aunque el correo falle**. 403
    `monitor_out_of_scope` y `not_my_plan` (también si se cambia de persona);
    422 `past_day` y `too_far` (más de un año).
  - `DELETE /v1/accompaniment/plans/:id` → `{ status, mail }`: lo quita y anula la
    invitación. Si ya no está, `applied`.
  - En el CRM cada uno es un seguimiento «Programado» (`planned`); al escribir lo
    hablado pasa a «Realizado» (`done`) y al quitarlo, a «No realizado»
    (`not_done`). `planned` y `not_done` no salen en `follow-ups` ni en `moments`.
  - «Escrito» = ese seguimiento con 40 letras o más. Al día siguiente, si no lo
    está, aviso `accompaniment_due` (uno por plan y día).
- `GET` y `PUT /v1/me/accompanied` `{ monitorIds }`: la lista propia. **Solo
  para las apps anteriores al 23/12/2026**; escribe en el mismo sitio.
- `GET /v1/monitors/:id/follow-ups` → `{ readable, writable, items }`. **El
  móvil no lo guarda nunca.** Sobre uno mismo, `readable` y `writable`
  vacíos. Incidencias y valoraciones: las escribe coordinación y las leen
  coordinación y acompañamiento; las de acompañamiento, solo acompañamiento.
- `POST /v1/monitors/:id/follow-ups` `{ clientId, type, date, text, planId? }` →
  `WriteResult` + `item`. Un tipo que no está en `writable` → 403. Con `planId`
  (un acompañamiento programado propio) completa ese seguimiento en vez de crear
  otro; sin él, el propio de ese día con esa persona si no tiene nada escrito.
- `POST /v1/events/:id/sessions/today` `{ clientId }` → `WriteResult` +
  `session`; si ya existe, se reutiliza.
- `PUT /v1/memberships/:id/group` (el de Grupos y fichas) vincula también a
  un monitor `unassigned.kind = 'none'`.

### Pasar lista en un evento (plan 07)

Esquemas en `services/comunica/contract.ts` (bloque «Pasar lista en un
evento»). Dos ajustes al catálogo del plan 00: `GET /v1/events/today` pasa a
ser **`GET /v1/events`** (la app clasifica hoy/próximos/pasados), y los grupos
de actividad van **dentro** de `GET /v1/events/:id/roll` (lo que tiene que
funcionar sin cobertura es una sola consulta). Origen en el plugin:
`inc/stic-pasar-lista-eventos.php` (`sticpa_pl_ev_*`) e
`inc/stic-grupos-actividad.php` (`sticpa_gac_*`).

- **Quién**: `monitor`, `coordination` o `accompaniment`; el alcance de
  coordinación no recorta (los eventos son de toda la delegación).
- `GET /v1/events` → `{ generatedAt, season, events: EventSummary[] }`, con
  `EventSummary { id, name, startDate, endDate, startsAt, endsAt }` (días de
  Madrid). **Qué eventos** (`sticpa_pl_ev_clasificar`): de la delegación
  dueña, que tocan el curso (1 sep - 31 ago), con fecha de inicio, de **50
  días o menos**, sin el de sesiones semanales ni el de reuniones. Los
  nacionales no salen (`plans/043`: «para más adelante»).
- `GET /v1/events/:id/roll` → `EventRoll { generatedAt, event, sessions,
  marksBySession, people, notGoing, activity }`. Un evento fuera de la lista
  de arriba → `forbidden`, exista o no.
  - `sessions`: `kind: 'event'`; `[]` = el evento no tiene días en el CRM.
  - `marksBySession`: `sessionId → personId → { mark, reason? }` (nunca
    `null`: sin marcar = no está).
  - `people` (se marcan) y `notGoing` («No van»: cancelada, rechazada, sin
    invitación, no participa; llevan `registrationStatus`). **Una vez por
    persona** (con dos inscripciones, la activa). `EventPerson { person,
    schoolLevel, role, stage, homeGroup, otherDelegation, activityGroupIds }`.
    Curso: el de la inscripción o el de la relación de participante vigente
    más reciente. Etapa: del curso (primaria → `mic`; ESO, Bachillerato, FP →
    `com`), si no la del grupo, si no la de la ficha. `role: 'monitor'` =
    inscrito como organizador **o** con relación vigente de monitor o
    acompañamiento; `'team'` = inscrito como «equipo». Los monitores no
    llevan curso ni `homeGroup`. Sin texto de salud: solo `badges`.
  - `activity { tabs, groups, members }`: de la delegación dueña y de ese
    evento. Los grupos anulados no salen, **salvo** con el evento terminado y
    alguien dentro. Un miembro no inscrito lleva `personId: null` (o uno que
    no está en `people`): se enseña con su `name` y no se marca. Sin el
    módulo en el CRM, todo vacío. La pestaña es `tipo|tanda en minúsculas`
    (la misma clave que Comunica Tools).
- `PUT /v1/events/:id/roll` `{ clientId, sessionId | null, day, marks }` →
  `WriteResult` + `{ sessionId, counts { came, missed }, skipped }`.
  - Solo gente de `people`; el resto vuelve en `skipped`, sin error. Motivo
    hasta 255 (`validation`). **Lo no enviado no se toca** (una marca no se
    borra, como en el plugin).
  - Con `sessionId: null`, busca la sesión de `day` releyendo sin caché y, si
    no hay, **la crea**: la hora del evento si ese día empieza o acaba, si no
    las 9:00; una hora; del dueño del evento. Dos envíos del mismo día crean
    UNA sesión. La app solo manda `null` si hoy cae dentro de las fechas del
    evento.
  - No crea `RollCall` (no cuenta en el Resumen de coordinación).
  - `applied` solo si al releer está todo; si no, `crm_unavailable` y la cola
    reintenta (sin duplicar: misma sesión del día y mismo `clientId`).

### Avisos en el móvil (plan 08)

Registro del móvil y preferencias. Lo que manda el servidor va como
**requisitos** (abajo), no como rutas: no hay más endpoints que estos dos.

- `POST /v1/devices` `DeviceRegistration` → `WriteResult`. Alta o cambio,
  **idempotente por `deviceId`** (y por `clientId`). Lo manda la cola del
  móvil (`key: 'device'`: gana la última) y solo si algo cambió.

  ```
  DeviceRegistration { clientId, deviceId,        // UUID v4 del móvil; con otra persona, otro
    pushToken,                                    // ExponentPushToken[…], el mismo proyecto de Expo que el Panel
    platform: 'ios' | 'android', appVersion,
    channels: { rollCall: 'comunica-listas', groups: 'comunica-grupos' },  // los que crea ESTE bundle
    prefs: { rollCallDue: boolean, groupChanges: boolean } }
  ```

- `DELETE /v1/devices/:deviceId` → 204. Al salir, **directo (no por la
  cola)**, con la sesión aún viva y 3 s de tope, antes del `logout`. Solo el
  tuyo: el de otra sesión → `forbidden`; uno que ya no existe, 204.
- Las dos con sesión (401 sin ella). Ninguna se guarda en la caché del
  móvil (`persist: false`).
- **El `data` de cada aviso** (`ComunicaPushData`, zod en `contract.ts`):
  `{ source: 'comunica', v: 1, id: 'comunica:<uuid>', type:
  'rollcall_due' | 'group_changed' | 'outbox_pending' | 'session_plan' |
  'accompaniment_due', groupId?, sessionId?, planId?, monitorId? }`.
  **Sin texto libre** (lo vigila un test) y **sin rutas**: la app decide a
  dónde va (`utils/comunica/noticeRoutes.ts`). `groupId`/`sessionId` con
  forma `[A-Za-z0-9_-]{1,64}`; otra versión, otro tipo o ids raros → la app
  abre la portada.

**Requisitos para el plan del servidor** (no se diseñan aquí):

1. Guardar los dispositivos. **Un `pushToken`, un dispositivo y una
   persona**: si llega con otro `deviceId`, el anterior se borra. Al cerrar
   o revocar una sesión, borrar sus dispositivos. Borrar los que Expo
   devuelva como `DeviceNotRegistered`.
2. Mandar por la Expo Push API, como el Panel, con el `channelId` que
   declaró el móvil en `channels` (nunca uno escrito a mano: un canal que la
   app no declara, Android lo tira), `data` según `ComunicaPushData`, **sin
   `badge`** (pisaría el contador de la campana) y sin `categoryId`. Si el
   proyecto de Expo tiene la seguridad de push activada, su token de acceso
   va como secreto del servidor.
3. **Ni nombres completos ni salud** en el título, el cuerpo o `data`: la
   pantalla bloqueada la ve cualquiera y el texto pasa por Expo, Apple y
   Google. Solo nombre del grupo, fecha y recuentos; si hace falta un nombre,
   el de pila y la inicial («Lucía H.», decisión `avisos-nombres`, con
   `shortChildName()`; con dos, «Lucía H. y 1 más»).
4. «¿Has pasado lista?»: a los monitores vigentes del grupo, una vez por
   sesión y grupo, **después** del fin de la sesión y solo si no hay lista
   (ni pasada ni «sin registro»), en grupos que pasan lista; nada entre las
   22:00 y las 8:00 de Madrid. Texto: «¿Has pasado lista?» / «C1 · Los Peques,
   sábado 25 de octubre. Si ya la tienes en el móvil, ábrela y se sube
   sola.» Canal `channels.rollCall`; `data` con `groupId` y `sessionId`.
5. «Novedades en tu grupo»: altas y bajas de chavales en los grupos donde la
   persona es monitor, agrupadas (una al día por grupo como mucho). Texto:
   «Novedades en C1 · Los Peques» / «1 chaval nuevo y 1 baja». Canal
   `channels.groups`; `data` con `groupId`.
6. Respetar `prefs`. Con las dos en `false`, no se manda nada a ese móvil.

«Tienes N listas sin subir» (`outbox_pending`) no lo manda el servidor: lo
programa el propio móvil, que es el único que sabe qué hay en su cola.

**Al evento del plan 07** se le añaden, para «Compartir»: `share: { url,
kind: 'public' | 'area' } | null` (la URL la calcula el servidor: la página
pública `…/actividades/?e=<slug o id>` si `web_publicar_c`, y si no la ficha
del área `…/ap/?internalpage=single_stic_events&action=detail&id=…`; `null`
= no se comparte), `place?` y `registrationClosesOn?` (`YYYY-MM-DD`, el día
de fin cuenta entero) y, si se quiere el «aún no abierta», `registrationOpensOn?`.
Mientras no lleguen, la app calcula el enlace igual con `published` y `slug`
(`utils/comunica/eventShare.ts`).

### Mis datos de monitor (plan 09)

- `GET /v1/me/monitor` → `MonitorProfile` (`generatedAt`, los campos
  editables, `files` y `options`). Solo la propia persona y solo con papel
  `monitor` (el id sale del token); si no, 403. **Se guarda en el móvil** (son
  sus datos, sin salud) y se borra al salir. `null` = sin indicar (no es un
  «no»). Campos: `monitorSince` (año de 4 cifras; el CRM guarda `AAAA-01-01`),
  `monitorOf` (`mic`, `com`, `lc`, `apoyo`, `other`), `preMonitors1/2`
  (`no`, `in_progress`, `finished`), `preMonitorsYear` (texto, ≤ 255), `mat`,
  `dat`, `fa` (`no`, `in_progress`, `internship`, `pending_certificate`,
  `certified`), `matCourse` (una clave de `options.matCourses`),
  `datYearAndSchool`, `faYearAndSchool` (≤ 255), `foodHandling` (bool),
  `congresses` (claves de `options.congresses`), `academicBackground`,
  `volunteeringDescription`, `volunteeringPrograms` (≤ 4000),
  `sexOffenceCertificateMode` (`automatic` = `1`, `manual` = `0`, `null` =
  vacío). `files` (`sexOffenceCertificate`, `mat`, `dat`, `otherTraining`):
  los «archivo subido» del CRM, **solo lectura**. `options`: `{ value, label }`
  que da el servidor (crecen cada año). Traducción a nombres del CRM: tabla
  «Datos» de `docs/planes/area-nativa/09-mis-datos-de-monitor.md`.
- `PATCH /v1/me/monitor` `{ clientId, changes }` → `WriteResult`. **Estricto**:
  una clave de más (`files`, un nombre del CRM) → `validation` / `bad_body`;
  una opción que no existe → `validation` / `bad_option`. `changes` lleva SOLO
  lo que cambia, pero la app manda en cada entrada TODO lo que difiere de lo
  último confirmado (en la cola gana la última). El servidor no reescribe lo
  que no cambia y no duplica con el mismo `clientId`. Va por la cola
  (`me.monitor`).
- `POST /v1/me/documents` (multipart: `clientId`, `kind`, `file`) →
  `WriteResult`. `kind`: `sex_offence_certificate`, `mat`, `dat`,
  `other_training`. PDF, JPG o PNG de 1 byte a **4 MB** (lo que cabe en una función de Vercel; el plugin deja 6); si no, `validation` con
  `empty_file`, `file_too_big` o `bad_file_type`. Crea un Documento con su
  categoría (`legal_cert_delitos`, `formacion_titulo_mat`, la del DAT —ver las
  preguntas del plan— y `formacion_titulo_otros`), lo ata a la persona, sube la
  revisión, pone su «archivo subido» y lo asigna a la delegación. **Directo,
  con conexión: la app no lo pone en la cola** (el archivo no se guarda en el
  móvil); reintentar va con el mismo `clientId`.

### Familias: mis datos (plan 12)

Todo cuelga de `/v1/profiles/:pid/…`; el servidor comprueba en cada petición que `pid` es quien ha entrado o uno de sus hijos con relación vigente (si no, **403**, nunca 404). Son datos personales y de salud: **nada se guarda en el móvil** (`persist: false`), ni hay cola (se escribe directo y con conexión).

- `GET /v1/profiles/:pid/details` → `PersonDetails`: `sections` (las decide el servidor con la audiencia: `member`, las siete; el hijo y el familiar, sin `mcm`), `identity` (solo lectura), `gender`, `documentSupportNumber`, `documentIssueDate` (la app los enseña solo si llegan con valor), `emailNote` (`mcm_email_warning` | `mcm_email_soft` | `null`), `contact`, `address`, `photoUrl`, `mcm` (`null` si no es de su audiencia), `consents` (`true` | `false` | `null` = **sin contestar**, nunca «no») y `options` (`{ value, label }` de género, tipo de documento, etapa, nivel COM, talla, MCM local y comunidad). **La salud no va aquí.**
- `PATCH /v1/profiles/:pid/details` `{ clientId, changes }` → `WriteResult & { details }` (los datos **releídos**). **Estricto**: una clave de más o de una sección que la audiencia no tiene → `validation` (`bad_body`, `section_not_allowed`); formatos (`bad_email`, `bad_postal_code`, `bad_year`), opciones (`bad_option`) y documento (`bad_document`). `changes` lleva SOLO lo que cambia; lo escondido por la etapa (nivel COM, año de LC) no viaja. Las autorizaciones solo admiten `true`/`false` y solo se escribe la que llega. `identityFill` (nombre, apellidos, tipo y número de documento) solo escribe lo que en el CRM está vacío (`identity_already_set` si no) y el documento con su letra; lo usa quien viene a pagar (`completar=pago`). El mismo `clientId` no escribe dos veces.
- `GET` y `PUT /v1/profiles/:pid/health` → `{ health }` / `WriteResult`: cinco textos (`foodIntolerances`, `allergies`, `illnesses`, `treatments`, `other`), solo los que cambian. El resultado de escribirla no lleva la salud.
- `PUT /v1/profiles/:pid/photo` (multipart: `clientId` y `file`) → `WriteResult & { photoUrl }`. JPEG o PNG, **4 MB como mucho**, **ya recortada por la app** (el servidor no procesa la imagen: comprueba tamaño y los primeros bytes). `validation`: `bad_body`, `empty_file`, `file_too_big`, `bad_file_type`; `forbidden` (`profile_out_of_scope`); 503 `crm_unavailable` (`crm_timeout`, `crm_error`, `crm_not_confirmed`, `crm_not_configured`): se reintenta con el MISMO `clientId`. `photoUrl` es la URL versionada (`?v=`) nueva, la misma que sale en `details`. Directa y con conexión, sin cola. La app: `PhotoBlock`, `usePhotoUpload`, `photoUploads.ts`. `GET /v1/profiles/:pid/photo`: la miniatura (como la de las fichas).

La app: `ProfileDataScreen` (`/comunica/datos/[pid]`, o `/comunica/datos` para a quien se ve; `?yo=1` para uno mismo y `?completar=pago`), `usePersonDetails` (lectura 5 min en memoria, salud 1 min) y `utils/comunica/personDetails.ts` (qué se manda y qué formatos no dejan guardar).

### Familias: eventos y su ficha (plan 13)

Todo cuelga de `/v1/profiles/:pid/…` (403 con un `pid` ajeno, nunca 404). Días `YYYY-MM-DD` de Madrid. Ni un nombre del CRM ni una cadena de HTML.

- `GET /v1/profiles/:pid/events` → `ActivityList { toSignUp, signedUp }` de `EventCard`. `signedUp` = los que el perfil tiene con inscripción no cancelada, **sin audiencia y sin «ocultar en el área privada»**; `toSignUp` = el resto, sin los ocultos y sin los que no son para ese perfil. Los pasados los quita la app con la fecha de hoy. `myRegistrationStatus { label, tone }` lleva el estado de la inscripción (una rechazada sale en rojo, no «Con plaza»).
- `GET /v1/profiles/:pid/events/:eventId` y `…/by-slug/:slug` (slug o id) → `EventDetail`. Se sirve **aunque no sea para ti**, con el motivo en `signup.audience` (`delegation` | `profile` | `course` y su `message`); lo inexistente, `not_found`. `capacity` y `price` son `null` si son 0 (un 0 no es un dato). Con información de la web hay `body`, `cover`, `gallery`, `attachments` (PDF) y `tagline`, y **no** hay `description`; sin ella, al revés. `map`: `{ url }` propio (http/https) o `{ query }` con la dirección o el lugar. `share`: la página pública si la hay (`kind: 'public'`), si no la ficha del área.
- **El cuerpo viaja troceado en bloques** (`BodyBlock`): `heading` (1 | 2), `paragraph`, `notice`, `list` (con un segundo nivel en `children`), `button`, `image`, `gallery`, `video` (YouTube o Vimeo) y `divider`; el texto en línea (`BodyInline`): texto, negrita, cursiva, salto y enlace. Esos bloques SON el contrato: la app los pinta con componentes nativos y no interpreta HTML (un bloque con `html` o de un tipo desconocido no pasa el esquema; una imagen solo `https`). Los archivos `{ documentId }` se bajan con sesión por `GET /v1/profiles/:pid/events/:eventId/documents/:documentId` (binario, solo si el documento es del evento y el evento es para el perfil o tiene plaza en él).
- Se guardan en el móvil (`persist: true`: el estado de su inscripción y poco más); los archivos, nunca.
- `GET /v1/public/events/:slug` (la ficha pública sin sesión): **pendiente** en el servidor; la app, sin sesión, dice «Entra para apuntarte».

La app: `ActivitiesScreen` (`/comunica/actividades`), `EventDetailScreen` (`/comunica/actividades/[eventId]`) y el puente `…/publica/[slug]` del enlace `/actividades/?e=`; `utils/comunica/{eventWindow,activityList,eventSignup,recordDates,bodyLinks,eventMap}.ts` (el plazo, el listado, el orden de la acción, las fechas, los enlaces del cuerpo y el mapa).

### Familias: inscripciones (plan 14)

Todo cuelga de `/v1/profiles/:pid/…` (403 con un `pid` ajeno). Días `YYYY-MM-DD` de Madrid. **La persona inscrita es siempre `pid`**: paga quien ha entrado y ninguna de las dos personas viaja en el cuerpo.

- `GET /v1/profiles/:pid/registrations` → `{ items: RegistrationCard[] }`: todas (también canceladas y rechazadas, con su chip `status { label, tone }`); la app las ordena (lo abierto por fecha, lo cerrado al revés, los eventos ocultos en «Otros eventos»). **Se guarda en el móvil.**
- `GET /v1/profiles/:pid/registrations/:rid` → `RegistrationDetail`: importe, respuestas (texto), tutores (nombre, parentesco, teléfono, correo), `payment` (`pending` | `returned` | `paid` | `direct_debit` | `no_commitment` | `none`, con `paymentId`), `manage { canEdit, canCancel, reason, until }` y `edit` (las preguntas con `current` y las necesidades especiales). **No se guarda** (teléfonos, importes).
- `GET /v1/profiles/:pid/events/:eventId/signup` → `SignupForm`: `blocked` (`already_registered` + `registrationId` | `audience` | `window` con título y mensaje | `advanced_form`), `questions` (2 como mucho, número de opción desde 1), `price`, `paymentMethods` (solo los que el servidor tiene activados) y `specialNeeds`. Sin caché: el guard de duplicados se mira al abrir.
- `POST /v1/profiles/:pid/events/:eventId/decline` `{ clientId, … }`: «No podemos ir» a un evento de sí / no («No
  participa», sin cobro). Con precio y plaza, `conflict` `already_registered`. Lo usa `SignupScreen`.
- `POST /v1/profiles/:pid/registrations` `SignupWrite → SignupResult { registrationId, payment: 'none' | 'noted' | 'error', cardPaymentId }`. **El guard es el servidor**: formulario avanzado → `conflict`/`advanced_form`; duplicado sin caché → `conflict`/`already_registered`; audiencia → `forbidden`/`audience`; plazo → `conflict`/`window_closed`; respuestas o pago mal → `validation` con `reason` `answers` o `payment` (con precio y medios: medio obligatorio y de la lista; domiciliación con IBAN válido). El IBAN solo con domiciliación (el esquema lo rechaza en otro caso) y **nunca** llega a un log, una respuesta ni una caché. Mismo `clientId` = misma inscripción. Con `payment: 'error'` la inscripción se queda. `cardPaymentId` es el pago pendiente con tarjeta (`null` si el CRM no lo generó: se paga por la inscripción).
- `PATCH /v1/profiles/:pid/registrations/:rid` (solo respuestas y necesidades especiales) y `POST …/:rid/cancel` (estado «cancelada», no se borra): solo con derechos (no cancelada ni rechazada, evento sin pasar, plazo abierto; cancelar además no siendo un curso, de más de 31 días); si no, `conflict`/`window_closed` y no se toca nada.
- `POST /v1/profiles/:pid/events/:eventId/advanced-form` → `{ url }`: la URL del formulario del CRM con los datos de `pid` ya puestos (solo `http(s)`). Lleva datos personales: ni se guarda ni se registra.

**Apuntarse, modificar y cancelar NO van por la cola**: llamada directa con conexión y un `clientId` en memoria que se conserva mientras el fallo sea de red o del CRM. Al aplicarse se invalidan actividades, inscripciones, pagos y calendario del perfil.

La app: `SignupScreen` (`/comunica/actividades/[eventId]/inscribirme`), `RegistrationsScreen` (`/comunica/inscripciones`), `RegistrationDetailScreen` (`…/[registrationId]`) y `RegistrationEditScreen` (`…/modificar`); `utils/comunica/{iban,signupForm,registrationList,paymentLine,registrationNotes}.ts`.

### Familias: pagos y pagar con tarjeta (plan 15)

Todo cuelga de `/v1/profiles/:pid/…` (403 con un `pid` ajeno, nunca 404). **El dinero es de quien paga**: viéndose a sí mismo, todo lo que paga (con `forName`, «Para Lucía»); viendo a un hijo, solo lo de ese hijo. Importes en **céntimos**. **Nada de esto se guarda en el móvil** (`persist: false`).

- `GET /v1/profiles/:pid/payments` → `{ payments: Payment[] }` (`status`: `pending` | `scheduled` | `paid` | `failed` | `other`; `method`: `card` | `direct_debit` | `bizum` | `transfer` | `cash` | `other`; `statusLabel` y `methodLabel` salen del CRM, nunca la clave cruda; `canPayByCard`; `confirmingSince` si hay un intento con vuelta «ok» que el CRM aún no da por cobrado). Sin intentos sin cobrar, sin lo anulado.
- `GET /v1/profiles/:pid/payments/:id` → `PaymentDetail` (+ `typeLabel`, `accountMasked`, `bankingConcept`, `inKindDescription`, `transactionCode`, `rejection`, `registrationId`). **El IBAN entero nunca viaja**: `accountMasked`, con cuatro cifras visibles como mucho.
- `GET /v1/profiles/:pid/card-checkout?payment=<id> | ?registration=<id>` → `CardCheckout`: `payable: true` (concepto, `amountCents`, `payer`, `forName`, `returnTo`) o `payable: false` con `not_payable` | `missing_payer_data` | `nothing_to_pay`. **Solo lee**: no crea ningún intento.
- `POST /v1/profiles/:pid/card-attempts` `{ clientId, source: { payment } | { registration }, amountCents (≥ 100), channel: 'sheet' | 'browser' }` → `CardAttempt { attemptId, launchUrl, returnUrlPrefix, expiresAt }`. Nunca un donativo: sin origen, `validation`. `launchUrl` es una página del servidor de un solo uso (10 min) que manda al banco; `returnUrlPrefix`, pública y sin datos: la app corta la navegación cuando la URL empieza por él y lee `ok` o `ko`. **`simulated: true` solo lo devuelve el servidor falso**; con el de verdad es un fallo.
- `POST /v1/profiles/:pid/card-attempts/:id/check` `{ returned?: 'ok' | 'ko' | 'closed' }` → `{ state: 'started' | 'confirming' | 'paid' | 'failed' | 'abandoned', paidCents?, registrationId?, paymentId? }`. **El estado lo decide SIEMPRE el servidor**, con el cobro del CRM («KO pero el CRM dice pagado» es pagado; «OK pero sin cobrar» es `confirming`).

La app: `PaymentsScreen` (`/comunica/pagos`), `PaymentDetailScreen` (`…/[id]`), `PayScreen` (`…/pagar?pago=|inscripcion=`) con `CardGatewaySheet` (la hoja de la pasarela), `utils/comunica/{payments,cardAttempt}.ts` y `usePayments`. Reglas para tiendas: `docs/planes/area-nativa/PAGOS-TIENDAS.md`.

### Familias: documentos y calendario (plan 16)

Todo cuelga de `/v1/profiles/:pid/…` (403 con un `pid` ajeno). Un familiar que solo es familiar y se ve a sí mismo no tiene ninguna de las dos secciones (la entrada la quita la app, no el servidor).

- `GET /v1/profiles/:pid/documents` → `{ documents: DocumentSummary[] }` (`name`, `fileName`, `status { key, label }`, `activeOn`, `expiresOn`). Lo más reciente arriba y lo caducado al final. **Nunca se guarda en el móvil** (`persist: false`: un nombre como «Informe médico» ya es sensible).
- `GET /v1/profiles/:pid/documents/:id` → `{ document: DocumentDetail }` (+ `description`, `category`, `sharedLink`). Uno ajeno, borrado o inexistente es **403** (`document_out_of_scope`), nunca «no es tuyo».
- `GET /v1/profiles/:pid/documents/:id/file` → los bytes de la revisión actual, con la sesión (no es una ruta del catálogo: la app la pide por `documentFileSource`; ninguna pantalla construye URLs).
- `POST /v1/profiles/:pid/documents` (multipart: `clientId`, `name`, `description?`, `file`) y `PATCH …/:id` (multipart: `clientId` y solo lo que cambia; un archivo nuevo es una revisión nueva) → `WriteResult`. **El archivo se mira antes de escribir**: no vacío, **hasta 4 MB** (lo que cabe en Vercel; el plugin dejaba 6), extensión de `pdf, jpg, jpeg, png, gif, heic, webp, doc, docx, odt, xls, xlsx, ods, txt` (sin SVG ni HTML) y contenido de lo que dice la extensión: `validation` con `empty_file`, `file_too_big` o `bad_file_type`. Subir exige archivo. Mismo `clientId` = el mismo documento.
- `DELETE /v1/profiles/:pid/documents/:id?clientId=` → `WriteResult`. Borrado lógico; **solo por `DELETE` con el token en la cabecera**, nunca por `GET` ni por un enlace (ningún enlace del plugin que «borraba» llega a borrar: va a la ficha).
- **Sin cola**: subir, editar y borrar son llamadas directas, con conexión y con un `clientId` por acción (el mismo en los reintentos). La cola dejaría el cuerpo y el archivo en el disco.
- `GET /v1/profiles/:pid/calendar` → `{ sessions, registeredEvents, openEvents }` (ventana de 14 meses atrás a 12 adelante). `sessions`: las de los eventos con inscripción NO cancelada, con `attendance` (`yes` | `partial` | `no_justified` | `no_unjustified` | `null`); `openEvents`: con la audiencia del perfil, sin ocultos y sin los que ya tienen plaza. **Se guarda en el móvil** (actividades, fechas y marcas).
- `GET /v1/profiles/:pid/sessions/:id` → `{ session }` (+ `description`). Solo con inscripción activa a su evento; si no, 403.
- Los archivos de un evento van por la ruta del plan 13 (`…/events/:eventId/documents/:documentId`), nunca por la de documentos.

Color de una sesión (regla C4): si empieza después de ahora, «Próxima»; si no, `yes` «Asististe», `no_unjustified` «No asististe», sin marca no se dice nada (desde el 1/1/2027); **«parcial» y «justificada» se juntan con las otras dos** (constante `JOIN_PARTIAL_AND_JUSTIFIED`, decisión `calendario-marcas`).

La app: `DocumentsScreen` (`/comunica/documentos`), `DocumentDetailScreen` (`…/[id]`), `DocumentUploadScreen` (`…/subir`), `FileViewerScreen` (`/comunica/archivo`, compartido con el plan 13), `CalendarScreen` (`/comunica/calendario`) y `SessionScreen` (`…/sesion/[id]`); `utils/comunica/{files,documents,calendar}.ts`, `useDocuments` y `useCalendar`. Los archivos se bajan a `comunica/open/` con la sesión y se borran al cerrar el visor, al volver la app a primer plano, al abrir Documentos y al salir.

### Varias delegaciones (plan 17)

Quien colabora con otra delegación (coordina Burriana siendo de Castellón)
trabaja con la que elige en un selector. Origen: `sticpa_pl_delegation()`,
`sticpa_pl_team_delegations()` y «Varias delegaciones» de
`PASAR-LISTA-COORDINACION.md` del plugin (23/10/2026).

- `Me.teamDelegations: Delegation[]` (opcional): la de la ficha **la
  primera** y cada una donde tenga una relación **vigente** de monitor,
  coordinación o acompañamiento. Ser participante no cuenta. Sin el campo, la
  app entiende que solo hay la de la ficha. `Me.delegation` sigue siendo la de
  la ficha: manda en lo personal (planes 11-16).
- **Cabecera `X-Comunica-Delegation: <id>`** en toda petición de equipo
  (Pasar Lista, Grupos y fichas, Coordinación, eventos, y `GET /v1/me`). Sin
  cabecera, la de la ficha. Si no es una de `teamDelegations`, 403 con
  `reason: 'wrong_delegation'`. No la llevan: `/v1/auth/…`, `/v1/me/monitor`,
  `/v1/me/documents`, `/v1/devices`, `/v1/profiles/…` y `/v1/web-pass` (lo
  personal), y el servidor la ignora ahí.
- `GET /v1/me` con la cabecera devuelve `roles` y `scope` **de esa
  delegación**: la coordinación de Burriana no vale en Castellón. Una relación
  sin delegación cuenta solo en la de la ficha.
- `GET /v1/groups/:id` lleva `delegationId` y se sirve para **cualquier**
  grupo de las delegaciones del equipo (no solo la de trabajo): si no es la de
  trabajo, la app cambia el selector (un enlace o un aviso a un grupo de
  Burriana abre Burriana).
- **Las escrituras** llevan la cabecera de la delegación con la que se
  hicieron: la cola guarda la delegación en cada entrada y sube con esa,
  aunque luego se cambie el selector.

### Gestor de un evento (plan 18)

Original: `comunicaMiddleware:src/contract-managed-events.ts`; la app tiene la copia en el bloque «Gestor de un evento» de
`services/comunica/contract.ts`. Plan: [`18-gestor-de-evento.md`](../planes/area-nativa/18-gestor-de-evento.md).

- **Quién**: quien Comunica Tools ha nombrado gestor/a de ESE evento (`comunicatools.event_managers`) y mientras el evento
  siga siendo de la delegación con la que se le nombró. **Sin papel de equipo.** `Me.managesEvents: true` si gestiona
  alguno. Fuera de eso, 403 `event_out_of_scope` (exista o no); una ficha de alguien sin inscripción en ese evento,
  `person_out_of_scope`; marcar una inscripción de otro evento, `registration_out_of_scope`. Sin la cabecera de la
  delegación de trabajo.
- `GET /v1/managed-events` → `{ generatedAt, events: ManagedEventSummary[] }` (`id, name, startDate, endDate,
  delegation, registered, arrived`); los acabados hace más de 30 días no salen.
- `GET /v1/managed-events/:id` → `{ generatedAt, event, registrations, checkins, since, rooms, roomExtras }`. `registrations`: una
  por persona, de cualquier delegación, activas primero y canceladas al final (con `registrationStatus`), sin salud (solo
  `badges`). `checkins`: `CheckinState { registrationId, arrivedAt?, arrivedBy?, absent?, note?, noteBy?, roomId?,
  updatedAt }` (sin fila = falta). `rooms`: las habitaciones de los alojamientos del evento (`id, code, capacity, floor,
  venue`). `roomExtras` (27/11/2026): lo puesto a mano en Comunica Tools, `{ id, roomId, kind: 'person' | 'hold', label,
  seats }` (alguien no inscrito o plazas reservadas); **cuenta en la ocupación**. Se guarda en el móvil (en la app,
  `roomExtras` lleva `[]` por defecto: lo guardado antes no lo trae).
- `GET /v1/managed-events/:id/checkins?since=` → `{ generatedAt, checkins, since }`: lo cambiado desde `since` con 15 s
  de margen. Solo lee Supabase: para preguntar cada pocos segundos con la pantalla abierta.
- `POST /v1/managed-events/:id/checkin` `{ registrationIds (1-500), to: 'in' | 'absent' | 'pending', at? }` →
  `{ checkins }`. `at` (la hora en que se marcó, si sube luego) se acepta de las últimas 48 h. No toca la nota ni la
  habitación. La app lo manda por la cola, siempre con `at`.
- `POST /v1/managed-events/:id/note` `{ registrationId, note }` → `{ checkins }`. Vacía, la borra; se limpia a 300.
  Nada de salud. No toca la llegada.
- `POST /v1/managed-events/:id/room` `{ registrationIds (1-500), roomId | null }` → `{ checkins }` (27/11/2026). La
  habitación de una o varias (`null` = sin). Tiene que ser de un alojamiento del evento: si no, 422
  `room_not_in_event`. Pasarse de plazas se deja (lo avisa la app). No toca la llegada ni la nota. La app lo manda por la
  cola (`checkin-room`, por tandas, con «Deshacer»).
- `POST /v1/managed-events/:id/pay` `{ registrationId, pay: 'bizum' | 'cash' | 'card' | 'unpaid' | null, amount?, arrive?, at? }`
  → `{ checkins }` (13/12/2026). Cobro en la puerta (`null` lo quita); con `arrive: true`, además la llegada (con `at`
  de las últimas 48 h). Se guarda en Supabase junto al check-in (`door`: `{ pay, amount?, by?, at? }`); nada al CRM.
  La app lo manda por la cola (`checkin-pay`, una por inscripción).
- `POST /v1/managed-events/:id/door` `{ price: number | null }` → `{ doorPrice }`. Precio en la puerta del evento,
  compartido con Comunica Tools (`null` = no se cobra). En el detalle: `doorPrice`, y en cada inscripción `pay`
  (`{ due, paid }` del CRM, sin anulados) y `group` (`{ id, name, code }`, su grupo vigente).
- `GET /v1/managed-events/:id/people/:pid` → `ManagedPerson` (persona, `registrationId`, teléfonos, correo, familia,
  autorizaciones, marcas y `monitor`: sus datos de monitor —`MonitorProfile` sin `generatedAt`— o `null`; sin salud ni
  DNI). Se guarda como la de Grupos. `…/health` → `HealthNote`, nunca se guarda. `…/photo?v=` → la foto.
- `GET /v1/managed-events/:id/people/:pid/personal` → `PersonalData` (como `/v1/people/:id/personal`: nacimiento,
  documento, dirección, centro, talla…). Sensible: `persist: false`, nunca en el móvil.
- Errores además: 503 `crm_unavailable` con `reason: 'no_checkin_store'` (sin Supabase).

### Eventos restringidos de la app (PLAN_EVENTOS_RESTRINGIDOS, 2026-12)

- `GET /v1/me/event-access?events=<appEventId>,<appEventId>` (1–10 ids de
  eventos de la **MCM App**, p. ej. `congresomc27`; acceso `app` con Bearer,
  como `/v1/me/profiles`) → `EventAccess` = `{ generatedAt, events: { [appEventId]:
  { linked, self, child } } }`. Qué eventos del CRM son cada uno lo dice
  **Comunica Tools** («Evento de la MCM App» en el evento de cada delegación);
  no hay nada de eso en Firebase.
  - `linked: false`: ningún evento del CRM enlazado → nadie entra (salvo admin
    de la app).
  - `self`: quien ha entrado tiene una inscripción que da acceso; `child`: uno
    de sus hijos con relación vigente. Solo booleanos: ni qué hijo ni qué
    evento del CRM.
  - La app concede con `self || (family && child)` (`family` es de
    `activities/<id>/_meta.access`). Red caída, 404 o 503 (`switched_off`) =
    «no se puede comprobar».
  - Sensible: `persist: false` (no va a la caché de consultas). La app guarda
    su propia caché de booleanos (`@eventAccess/v1`, por `personId`; concedido
    21 días, no concedido 10 min, stale-if-error 60 días) y la borra al salir.
  - La app: `services/comunica/eventAccess.ts`, `contexts/EventAccessContext.tsx`
    y la puerta `components/events/EventGate.tsx`. Doc viva:
    [`EVENTOS.md`](../funcionalidades/EVENTOS.md) § «Eventos restringidos».

### Salud

- `GET /v1/people/:id/health` → `{ generatedAt, personId, items: [{ kind,
  text }] }`, con `kind` en `allergies`, `intolerances`, `treatments`,
  `illnesses` y `other`; solo los campos con texto. Solo con
  `canSeeHealth` (si no, 403) y de alguien de la delegación. La app la pide
  con conexión, la tiene un minuto en memoria y no la guarda nunca.
  Lo que la delegación no enseña va en `hidden`, no como un error.
  Mientras no se decida `salud-no`: con «datos de salud» a «No», `items`
  vacío (lo que hace el globo del plugin).

## 4. Lo que vendrá

Cada plan de pantallas añade su trozo al ejecutarse (catálogo en el plan 00
§3): familias (11-16) y el pase a la web del legado
(`POST /v1/web-pass`, plan 10).
