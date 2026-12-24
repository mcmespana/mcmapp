# Pasar lista (área nativa «Comunica»)

## 1. Qué es

Pasar lista de un grupo en una sesión: marcar quién ha venido, guardar (también sin cobertura) y consultar el
historial de un grupo. Lo usa el equipo cada sábado, con el móvil en una mano. La portada «Hoy» (`index.tsx`,
`ComunicaHome.tsx`) propone tu grupo y la sesión de hoy; desde ahí se llega a las pantallas de este documento.
Para el resto de la sesión (qué sesión se propone, qué falta) manda el código de `utils/comunica/pasarLista.ts`.

## 2. Quién lo ve

- Cualquier **papel de equipo** (`TEAM_ROLES`: `monitor`, `coordination`, `accompaniment`) y **cualquier grupo de su
  delegación de trabajo**, sin límite de antigüedad. Quien no es del equipo (familias, miembros) ve su portada de
  familia, no esto.
- Si el servidor contesta `forbidden` (grupo de otra delegación, o que no existe), la pantalla dice «No tienes acceso a
  esto». Fuera de alcance y «no existe» se tratan igual.
- Un grupo de otra de tus delegaciones cambia la delegación de trabajo al abrirlo (plan 17).

## 3. Pantallas y rutas (`app/(tabs)/comunica/`)

| Ruta | Qué enseña | Componente |
|---|---|---|
| `pasar-lista/grupos` (`?seccion=MIC`, `COM:com_1`, `?`) | Árbol de grupos: «Tu grupo», luego MIC, COM, LC, sin etapa; círculo de la última sesión celebrada; buscador desde 8 grupos | `pasar-lista/GroupsTreeScreen` |
| `pasar-lista/[groupId]` (`?sesion=`, `?desde=resumen`) | Marcar y guardar la lista de una sesión; selector de fecha en la cabecera | `pasar-lista/RollScreen` (+ `RollRow`, `MarkSheet`, `SessionPicker`, `SaveRollButton`) |
| `pasar-lista/[groupId]/historial` | Listas del grupo, la última arriba: «9 vinieron · 2 ausencias», «Sin registro» o «Sin pasar» | `pasar-lista/RollHistoryScreen` |

Cambiar de sesión es `router.setParams({ sesion })` (no apila pantallas). Tocar una fecha del historial vuelve a
marcar esa sesión (`dismissTo`). La flecha de cada fila y «Ficha y teléfonos» de la hoja abren la ficha del
participante (`/comunica/grupos/persona/[personId]`, ver [GRUPOS.md](GRUPOS.md)) con la sesión, para que un aviso
puesto desde allí quede atado a esta lista.

## 4. Datos

| Endpoint | Para qué | En el móvil |
|---|---|---|
| `GET /v1/groups` | Estructura: grupos con código y monitores, `stageEvents` con sus sesiones, `myGroupIds` | Se guarda (`persist`), caduca a la hora (desde el 24/12/2026) |
| `GET /v1/today` | Estado: `rollCalls` de toda la delegación, eventos de hoy, reunión pendiente | Se guarda, caduca a los 5 min |
| `GET /v1/sessions/:sid/groups/:gid/roll` | La lista: personas, marca, nota y hasta 3 marcas anteriores (para las rachas) | Se guarda, 5 min |
| `PUT /v1/sessions/:sid/groups/:gid/roll` | Guardar (`save`) o «sin registro» (`skip`) | **Por la cola de escrituras**, nunca directo |

- **Cola (outbox)**: clave `roll:<sesión>:<grupo>`, `kind: 'roll'`. Gana la última entrada de la misma clave. El
  `clientId` es nuevo en cada «Guardar» y el mismo en sus reintentos. Estados: `pending` (sin red o por subir),
  `sending`, `queued` (el servidor la tiene y falta que la suba al CRM), `applied`, `failed`, `stuck` (tras 5 fallos).
  Sin red no cuenta como fallo. `validation` y `forbidden` no se reintentan solos.
- **Borrador**: las marcas y notas se guardan en el móvil a cada toque (cajón `drafts`, clave `roll:<sid>:<gid>`,
  debounce 300 ms) y se borran al guardar o al salir del área.
- La app manda personas y marcas, **nunca ids de inscripción ni de lista**; la inscripción la crea el servidor. Quien
  ya no está en el grupo vuelve en `notSaved` (`not_in_group`, `no_registration`, `crm_error`).
- La salud no va por aquí: `health` es una lectura aparte, sin `persist`. `persist.ts` descarta en el almacén todo lo
  marcado `persist: false` aunque la consulta llegue mal marcada.
- El servidor pone quién la pasó y la delegación. El pull-to-refresh relee con `?fresh=1` cuando la pantalla lo pide.

## 5. Reglas que no se rompen

- **Marcas**: «Vino», «Parcial», «Justificada», «No vino» y **sin marcar** (un quinto estado, no una falta). Vino y
  Parcial cuentan como asistencia; Justificada y No vino, como ausencia (también para la racha).
- **Qué sesión se propone** (días de Madrid, `proposeSession`): la de hoy, aunque no haya empezado (se avisa, no se
  bloquea); si hoy no hay, la última empezada, sin límite («Es la sesión de hace N días»); si no ha empezado ninguna,
  la próxima. Con dos el mismo día, la primera. El aviso solo sale si la eligió la regla.
- **Sesiones futuras** (`canMarkSession`): se marca la de hoy y las anteriores; de un día posterior, solo la próxima
  si aún no ha empezado ninguna del curso. Las demás se ven apagadas, con «Aún no ha llegado»; el servidor las
  rechaza (`session_in_future`).
- **Tocar la fila**: sin marcar → Vino → No vino → sin marcar; desde Parcial o Justificada, a Vino. **Mantener
  pulsado** abre la hoja (los cuatro estados, motivo opcional de hasta 255, «Quitar la marca»). Cerrarla guarda lo
  escrito.
- **«Han venido todos»** solo rellena lo sin marcar; con alguna marca dice «El resto ha venido (N)».
- **Racha**: «3 ausencias seguidas» cuenta de la sesión anterior hacia atrás; un sin marcar o una asistencia la corta.
- **Sin ninguna marca no se escribe**: «No has marcado a nadie, así que no se ha guardado nada…». «Sin registro»
  (solo sin lista previa) pide siempre confirmación y descarta las marcas puestas. Con la lista ya pasada y nada
  distinto de lo del servidor, tampoco se encola.
- **Desmarcar**: quitar una marca ya guardada la borra en el CRM (va como `mark: null` en el PUT).
- **Nunca «guardada» sin comprobarlo**: al contestar la cola manda lo que el servidor releyó (`roll`, `rollCall`) y se
  compara con lo mandado (`checkSaved`). Todo está → «Lista guardada · N vinieron, N ausencias»; falta algo → «N
  marcas no han quedado guardadas (nombre: motivo)» y el borrador sigue con lo que no entró.
- **Optimista**: al encolar se parchean la lista y `/today`; si acaba en `failed` o `stuck`, se relee del servidor y
  las marcas siguen en el borrador. «Descartar» una entrada de la cola pide confirmación.
- Salir con cambios pregunta («Guardar» / «Salir sin guardar», y el borrador queda / «Descartar mis cambios»).
- **Un borrador nunca tapa lo que marca otra persona** (24/12/2026; grupo, monitores y reuniones, eventos). El borrador
  guarda de qué lista partió (`base`): lo que no has tocado sigue siempre al servidor y lo tuyo se queda encima, sin
  guardar. Si la lista ha cambiado por fuera, la barra lo dice. «Descartar mis cambios» quita lo tuyo y pide la última
  versión. Con la lista en la cola no se mueve nada; lo mandado pasa a ser la base. Al abrir se relee si tiene más de
  30 s (eventos, 1 min). La web hace lo mismo (`comunicaAreaPrivada:js/stic-pasar-lista.js`, `restoreDraft`).
- Los recuentos dicen «chavalines» (`participantsLabel`) y un grupo se nombra por su código; el nombre solo si añade
  algo (nunca «C1 · C1»).
- El árbol y el historial no enseñan sesiones futuras (el historial las filtra con `isFutureSession`).

## 6. Ficheros clave y tests

- Reglas puras: `utils/comunica/pasarLista.ts` (portada, sesión propuesta), `marks.ts`, `sessions.ts`,
  `rollDraft.ts` (`draftFrom`, `isDirty`, `isEmptyWrite`, `checkSaved`), `rollDraftState.ts` (borrador y cambios de otros), `attendance.ts`, `madrid.ts`, `dates.ts`.
- Hooks: `hooks/comunica/usePasarLista.ts` (`useGroups`, `useToday`, `useRoll`), `useRollDraft.ts`, `useRollSave.ts`.
- La barra de guardar de las tres pantallas: `components/comunica/pasar-lista/RollBarStatus.tsx`.
- Cola y contrato: `services/comunica/outbox.ts`, `services/comunica/contract.ts` (`RollDetail`, `RollWrite`,
  `RollWriteResult`), manejador `roll` en `components/comunica/comun/ComunicaAreaProvider.tsx`.
- Tests (`mcm-app/__tests__/comunica/`): `pasarListaRules.test.ts`, `pasarListaFlow.test.ts`, `rollSave.test.tsx`, `rollDraftState.test.tsx`,
  `outbox.test.ts`, `seccionCelda.test.tsx`, `isPastDay.test.ts`, `madrid.test.ts`, `fakeServer.test.ts`.

## 7. Documentos relacionados

- Plan de origen: [`../../planes/area-nativa/04-pasar-lista.md`](../../planes/area-nativa/04-pasar-lista.md)
- Estado del área: [`../../planes/area-nativa/ESTADO.md`](../../planes/area-nativa/ESTADO.md)
- Contrato con el servidor: [`../../contratos/COMUNICA_API.md`](../../contratos/COMUNICA_API.md)
- Grupos y fichas: [GRUPOS.md](GRUPOS.md) · Coordinación (lista de monitores): [COORDINACION.md](COORDINACION.md)
