# Coordinación y acompañamiento (área nativa «Comunica»)

## 1. Qué es

Lo que hace quien **coordina** o **acompaña** a los monitores: saber si se pasó lista el sábado, pasar la lista de los
monitores (de un sábado o de una reunión de programación), crear reuniones, encontrar a un monitor y leer su ficha con
sus seguimientos y preparar la sesión del sábado. Quien **acompaña** tiene además su propia pantalla,
**«Acompañamiento»**: a quién lleva, a quién llevan los demás, y si se llega a los **3 momentos por curso** con cada
monitor (§2-bis).

## 2. Quién lo ve

| Papel | Qué ve |
|---|---|
| `coordination` | Todo, dentro de su **alcance** (`Me.scope`: toda la delegación, una etapa o un segmento; con varias relaciones, la suma) |
| `accompaniment` | «Acompañamiento» (el suyo y el de todos), los monitores de su alcance (etapa o grupo de su relación; sin ninguno, toda la delegación), resumen y fichas. **No** la lista de monitores, las reuniones ni la sesión del sábado. Si es su único papel, el área se abre en la portada de acompañamiento, sin pasar lista ni grupos |
| `monitor` | Solo el **Resumen de grupos**; nunca una ficha de monitor |

- Quien tiene los dos papeles ve la unión. Un 403 de portada dice «Esta pantalla es de coordinación y acompañamiento…»;
  los de coordinación, «Esta pantalla es de coordinación.»; una ficha fuera de alcance, «Este monitor no está en los
  grupos de tu alcance.»
- **Contacto, papeleo, valoraciones y notas de acompañamiento** de un monitor salen según la matriz de privacidad de su
  delegación (Comunica Tools → Privacidad, `comunicaMiddleware:docs/PRIVACIDAD.md`). Lo que no, en una línea con candado:
  «No se muestran algunos datos por privacidad», sin detallar qué en la ficha del monitor.
- La coordinación de una delegación no vale en otra: con varias delegaciones se elige la de trabajo (plan 17).
- Quien solo tiene relaciones de monitor en grupos que no pasan lista (casilla `ajmcm_pasar_lista_c`) **no es monitor**:
  lo decide el middleware al calcular los papeles. En «Tu equipo» esos salen plegados al final («Monitores de grupos que
  no pasan lista»).

## 2-bis. El acompañamiento (propietario, 23/12/2026)

- **Coordinación sin acompañamiento no entra** en nada de esto (403): quienes coordinan también son acompañados.
- **Todos los que acompañan ven y reparten todo**: a quién lleva cada cual y cómo va. Cambia la decisión del 10/12 (cada
  uno solo los suyos). A futuro se podría limitar; sería en el servidor.
- **Un momento = un día con un seguimiento de tipo «acompañamiento»**. Objetivo `ACCOMPANIMENT_GOAL` = 3 por curso, uno
  por trimestre. En ámbar («va con retraso») solo quien ha **cerrado** un trimestre sin el suyo; durante el trimestre,
  «falta el de este trimestre», sin alarma. Reglas en `utils/comunica/accompaniment.ts`.
- **Nadie ve sus propios momentos**, ni cuántos: el servidor no los manda y la app no los pinta como cero.
- **Nombrar** crea en el CRM la relación de acompañamiento de la delegación desde hoy. Solo quien acompaña a **toda** la
  delegación (`canAppoint`), con confirmación (abre las notas de acompañamiento). Se ofrecen monitores, coordinación y
  gente de los grupos con 18 años o más; sin fecha de nacimiento en el CRM no salen. **Quitar** a alguien no se hace en la
  app: se pone fecha de fin a su relación en el CRM, y a quien llevaba vuelve a salir «Sin acompañante».
- **A quién lleva cada uno** se manda por diferencias (`add`/`remove`): dos personas repartiendo a la vez no se pisan. Un
  monitor puede tener más de un acompañante; nadie se acompaña a sí mismo. No va al CRM (`comunica_mw.accompanied`).
- **La ficha cambia de orden para quien acompaña**: contacto (WhatsApp), «Acompañamiento este curso» (momentos, quién le
  acompaña, lo programado, «Nuevo acompañamiento» y las notas), este trimestre, el curso, sus grupos, incidencias y valoraciones, por
  dónde ha pasado y, **lo último, el papeleo** (sin el aviso de lo que falta arriba). Quien solo coordina conserva el
  orden de siempre.
- **Programar** (propietario, 23/12/2026; `utils/comunica/accompanimentPlans.ts`). «Nuevo acompañamiento», arriba en la
  portada de quien acompaña, en «Mis acompañados» y en la ficha, abre **una sola hoja** (`MomentSheet`) con «Ya hemos
  hablado» y «Programar». El día manda: elegir uno futuro pasa sola a programar y uno pasado, a apuntar. Desde el botón
  general primero se elige persona y, al programar, se vuelve a la lista para seguir con los demás.
  - **Más de uno** (27/12/2026): desde el botón general, «Programar» crea siempre otro aunque ya haya uno con esa persona
    (la hoja lo dice). Para cambiar uno, se toca ese en «Programados» o en la ficha.
  - **Programar con lo hablado ya escrito** no lo borra: la hoja se queda abierta en «Ya hemos hablado» con el texto, para
    guardarlo.
  - **La cita está en el CRM**: un seguimiento de acompañamiento en estado «Programado», con su día y hora y lo que se
    quiere hablar en «Acciones pendientes». **No es un momento** ni sale en los seguimientos hasta que se escribe lo
    hablado, y entonces **ese mismo** pasa a «Realizado». Si se quita, queda «No realizado»; nunca se borra. Fuera del CRM
    (`comunica_mw.accompaniment_plans`) van solo quién lo programó, el lugar y las invitaciones mandadas.
  - Con menos de `ACC_PLAN_WRITTEN_MIN` = 40 letras sigue «Por apuntar», la hoja lo dice y al volver salen las que hay
    para completarlas (o «Dejarlo así»). Si se escribe antes del día puesto, pregunta si era ese acompañamiento.
  - Con un servidor que aún no lo tiene (404), la hoja solo ofrece apuntar.
  - **En las filas de acompañados y en la ficha no hay etiqueta** (propietario, 27/12/2026): la barrita del siguiente
    momento va en azul si hay día puesto y en ámbar si falta apuntarlo. El lector de pantalla sí lo dice.
  - **Colores** en «Programados» y en la hoja, siempre con su palabra: azul «Programado», violeta «Hoy», ámbar «Por apuntar».
  - **Al día siguiente**, un aviso (`accompaniment_due`, sin nombres) abre la ficha con la hoja puesta
    (`?apuntar=<planId>`). Uno por programado, y ninguno si ya está escrito.
  - **Calendario**: «En mi calendario» (encendido) e «Invitar a…» (apagado) mandan por correo una invitación `.ics`,
    con o sin app. Cambiar la hora la actualiza y quitarlo la anula. Sin correo en la ficha, el interruptor sale apagado
    y lo dice. La nota («De qué quieres hablar») en la app solo la ve quien la pone y nunca va en la invitación; en el CRM
    la ve quien tenga acceso.
  - Lo ven todos los que acompañan (sin la nota); **nadie ve los que son sobre sí mismo**, salvo por la invitación.
    Necesita conexión: no va por la cola ni se guarda en el móvil.
- Personas de prueba del servidor falso: `acompanante@ejemplo.org` (solo acompaña, toda la delegación), `ambas@`,
  `acompanamiento@` (solo COM 1).

## 3. Pantallas y rutas (`app/(tabs)/comunica/coordinacion/`, componentes en `components/comunica/coordinacion/`)

| Ruta | Qué enseña | Componente |
|---|---|---|
| `index` | Portada: «Falta 1 lista» (reunión sin pasar), filas «Acompañamiento» (quien tiene los dos papeles), «Lista de monitores», «Reuniones de programación», «Sesión del sábado» (coord.) y «Resumen de grupos»; «Tu equipo»: Sin grupo (con «Vincular», solo coord.), Apoyo, por etapa y los de otros grupos plegados; buscador «Buscar monitor o grupo…» | `CoordinationScreen` |
| `monitores` (`?tipo=semanal\|reunion&sesion=&etapa=`) | Lista de monitores. Con alcance de varias etapas, un selector de etapa (cada una sobre su evento) | `MonitorsRollScreen` (reutiliza `RollRow`, `MarkSheet`, `SessionPicker` de pasar lista) |
| `reuniones` | Reuniones del curso (la más reciente arriba), estado y «Nueva reunión»; tocar una abre su lista | `MeetingsScreen`, `NewMeetingSheet` |
| `resumen` | Por etapa: recuento, última sesión, qué listas faltan, tira por grupo; «Datos por revisar»; campana de recordatorio (coord.) | `SummaryScreen`, `RollStrip`, `RollReminderSheet` |
| `sesiones` | Sesiones del sábado mandadas, cuántos monitores las han leído, «Preparar la sesión» y horarios | `SessionPlansScreen` |
| `nueva-sesion` (`?planId=`) | Preparar o corregir una sesión (partes, documentos, aviso, «Y también a») | `SessionPlanComposer`, `ExtraPeopleSheet` |
| `sesion/[planId]` | Quién la ha leído, recordar, corregir, retirar | `SessionPlanDetailScreen` |
| `horarios` | Horario de la tarde de siempre y hasta 6 especiales | `SessionSchedulesScreen`, `ScheduleEditor` |
| `monitor/[id]` (`?desde=grupo:<gid>`, `acompanados` o `acompanante:<id>`; `&apuntar=<planId>` abre ese programado) | Ficha del monitor (orden de quien coordina; el de quien acompaña, en §2-bis): identidad, contacto, **«Este trimestre»**, «Cómo va este curso», «Sus grupos», **Seguimientos**, «Por dónde ha pasado», «Papeleo» (En regla, Datos MCM, Formación, Datos personales) y anterior/siguiente (desde una lista de acompañamiento, solo entre los de esa lista y en bucle) | `MonitorScreen`, `FollowUps`, `MomentSheet`, `PlanRow` |
| `acompanados` (`?ver=todos`) | «Acompañamiento», dos pestañas. «Mis acompañados»: «Nuevo acompañamiento», «Programados», momentos y aviso de cada uno, «Cambiar a quién acompañas». «Todos»: quién acompaña y cómo va, «Nombrar acompañante» y «Sin acompañante» | `AccompaniedScreen`, `NewAccompaniment`, `AccompaniedRow`, `Moments`, `AssignSheets` |
| `acompanante/[id]` | A quién acompaña una persona, cómo van y «Cambiar a quién acompaña» | `CompanionScreen` |
| (portada del área) | La de quien solo acompaña, y el bloque «Acompañamiento» de los demás | `AccompanimentHome` |

La sesión del sábado (sesiones, nueva-sesion, sesion, horarios) está explicada en
[`../SESION_MONITORES.md`](../SESION_MONITORES.md); lo que recibe el monitor, en
[CALENDARIO_Y_SESION.md](CALENDARIO_Y_SESION.md).

## 4. Datos

| Endpoint | Para qué | En el móvil |
|---|---|---|
| `GET /v1/coordination` | Portada: tiras de la última sesión, `weeklyMonitorsRoll` (solo coord.), `team` | Se guarda |
| `GET /v1/coordination/summary` | Resumen de grupos (`mine`, `rest`, `review`) | Se guarda |
| `GET /v1/coordination/monitors-roll?kind=&stage=&session=` y `PUT /v1/sessions/:id/monitors-roll` | Lista de monitores | Se guarda; el PUT va por la **cola** `monitors-roll` |
| `GET /v1/coordination/meetings` y `POST /v1/meetings` | Reuniones y crear una | Se guarda; el POST por la cola `meeting` |
| `POST /v1/events/:id/sessions/today` | «Crear la sesión de hoy» si el evento no tiene | Cola `session-today` |
| `POST /v1/coordination/roll-reminders` | Aviso al móvil de los monitores de los grupos elegidos | Sin cola: necesita conexión |
| `GET /v1/monitors/:id` | Ficha (sin familia, sin salud, sin seguimientos) | Se guarda |
| `GET /v1/monitors/:id/follow-ups` | Seguimientos | **Nunca** (`persist: false`, 1 min en memoria, solo con conexión) |
| `POST /v1/monitors/:id/follow-ups` | Escribir un seguimiento | Cola `follow-up`; el texto solo vive en el móvil hasta que sube |
| `GET /v1/accompaniment` | Quién acompaña y a quién (quien mira, el primero) | Se guarda |
| `GET /v1/accompaniment/moments` | Los días con un momento, por monitor y sin el texto | **Nunca** |
| `GET /v1/accompaniment/candidates` | A quién se puede nombrar | **Nunca** |
| `POST /v1/accompaniment/companions` | Nombrar (crea la relación en el CRM; repetir no duplica) | Sin cola: necesita conexión |
| `PUT /v1/accompaniment/companions/:id/monitors` | A quién acompaña esa persona (`add`, `remove`) | Sin cola: necesita conexión |
| `GET /v1/accompaniment/plans` | Los programados sin escribir, y el correo de quien mira | **Nunca** |
| `PUT` / `DELETE /v1/accompaniment/plans/:id` | Programar, cambiar y quitar (mandan la invitación) | Sin cola: necesita conexión |
| `GET` / `PUT /v1/me/accompanied` | La lista propia: solo para apps anteriores al 23/12/2026 | — |
| `PUT /v1/memberships/:id/group` | «Vincular» a un monitor sin grupo | Cola `membership-group` |
| `/v1/coordination/session-plans…`, `/v1/coordination/session-schedules` | Sesión del sábado y horarios | Ver SESION_MONITORES.md |

Cuando una escritura de la cola
sube, se relee del servidor: lo que diga el servidor es la verdad.

## 5. Reglas que no se rompen

- **Alcance**: sin etapa ni segmento = toda la delegación; un grupo sin segmento no entra en un alcance por segmento.
  Acompañar no da alcance: ve los monitores de toda la delegación. En una reunión, quien coordina una etapa marca a
  **todos** los monitores de la delegación, pero los de fuera de su alcance salen sin ficha, sin % y sin aviso
  (`outOfScope`).
- **Lista de monitores**: arranca **todo en verde** (`mark: null` se pinta «vino»); el toque pone y quita faltas;
  mantener pulsado abre la hoja con el motivo. Al guardar va **una marca por fila**, ninguna `null`: el verde es un
  dato. Sin «Han venido todos» ni «Sin registro». Excepción: las filas `optional` (Apoyo, otros grupos, sin grupo y, en
  una reunión, quien quizá no toca venir) arrancan en «-», no se mandan ni cuentan si no se tocan y no llevan % ni
  aviso; van al final (Apoyo desplegado, «Otros monitores» plegado).
- **La app no verifica comparando con lo de antes** (el fallo del 26/09): al `applied` se relee y manda el servidor.
- **Aviso de asistencia** (`monitorAlert`, umbrales de `MONITOR_THRESHOLDS`): nada con menos de 4 sesiones marcadas;
  desde 3 faltas seguidas al final (saltando huecos) «N seguidas sin venir»; si no, «N % de asistencia» por debajo del
  60 %. Una sesión sin marcar no cuenta en el porcentaje. La lista semanal nunca avisa en ámbar.
- **Sesiones futuras**: en la semanal solo hoy, lo pasado y la próxima si aún no ha empezado ninguna; una **reunión**
  futura sí se puede abrir y guardar.
- **Reunión sin pasar**: solo la última celebrada, sin lista y durante 30 días («Falta 1 lista» / «Recuperar»).
- **Resumen**: con alcance acotado, solo lo tuyo se cuenta y «El resto de la delegación» va aparte. Recuento por
  etapa: **suma entera o nada** (todos los grupos con recuento de 3 días o menos). «Sin registro» cuenta como hecha. La
  tira entera es un solo toque (abre el historial del grupo). La campana avisa solo a monitores de grupos de tu
  alcance (tope `ROLL_REMINDER_MESSAGE_MAX` = 120 caracteres; no se repite a un grupo en 10 min).
- **Seguimientos**: incidencias y valoraciones las escribe coordinación y las leen coordinación y acompañamiento; los de
  **acompañamiento los lee y escribe solo acompañamiento** (ni coordinación ni la persona). **Nadie ve ni escribe los
  suyos**: sobre uno mismo la sección no existe. Segundo cierre en la app (`visibleFollowUps`); un tipo desconocido no se
  enseña; por defecto solo este curso. Máximo `FOLLOW_UP_TEXT_MAX` = 4000 caracteres; nunca en el almacén del móvil.
- **«Este trimestre»** (`utils/comunica/trimester.ts`): trimestres sep-dic, ene-mar y abr-ago, calculados en la app con
  los cuadraditos de `GET /v1/monitors/:id` (sin endpoint nuevo): sábados %, reuniones «N de M» (nunca %), listas de su
  grupo «N de M» con «suyas / de otra persona». La línea de «Mis acompañados» da prioridad al aviso, luego «Lista del
  último sábado sin pasar» y, si no, el resumen del trimestre.
- **A quién se puede acompañar**: monitores del alcance; en la hoja de elegir no salen los «sin grupo» ni los de otros
  grupos, sí Apoyo.
- **Vincular** solo toca una relación que existe y solo lo hace coordinación.
- Un monitor de dos etapas sale una sola vez, en la de su curso más bajo, y la otra sección lo nombra.

## 6. Ficheros clave y tests

- Reglas: `utils/comunica/scope.ts`, `monitorsRoll.ts`, `monitorAlert.ts`, `summary.ts`, `meetings.ts`,
  `monitorDetail.ts`, `followUps.ts`, `team.ts`, `trimester.ts`, `accompaniment.ts`, `accompanimentPlans.ts`, `rollReminders.ts`, `sessionPlans.ts`.
- Hooks: `hooks/comunica/coordination.ts` (`COORDINATION_KEYS`, `useCoordination`, `useMonitorsRoll`,
  `useAccompaniment`, `useAccompanimentMoments`, `useAccompanimentWrites`, `useAccompanimentPlans`, `useAccompanimentPlanWrites`, `useFollowUps`), `sessionPlans.ts`. Contrato: `services/comunica/contract.ts`.
- Tests (`mcm-app/__tests__/comunica/`): `coordinationRules.test.ts`, `coordinationScreens.test.ts`,
  `coordinationFake.test.ts`, `trimester.test.ts`, `rollReminders.test.ts`, `sessionPlans.test.ts`,
  `sessionPlansPace.test.ts`, `accompaniment.test.ts`, `accompanimentPlans.test.ts`, `accompanied.test.ts`, `fakeServer.test.ts`.

## 7. Documentos relacionados

- Plan: [`../../planes/area-nativa/06-coordinacion.md`](../../planes/area-nativa/06-coordinacion.md) y
  [`../../planes/BACKLOG.md`](../../planes/BACKLOG.md) §Q (acompañante)
- Contrato: [`../../contratos/COMUNICA_API.md`](../../contratos/COMUNICA_API.md) («Coordinación»)
- [`../SESION_MONITORES.md`](../SESION_MONITORES.md) · [PASAR_LISTA.md](PASAR_LISTA.md) · [GRUPOS.md](GRUPOS.md) ·
  [CALENDARIO_Y_SESION.md](CALENDARIO_Y_SESION.md)
