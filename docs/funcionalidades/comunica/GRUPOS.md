# Grupos y fichas (área nativa «Comunica»)

## 1. Qué es

**Leer sin pasar lista**: mirar los grupos y la gente de la delegación, abrir la ficha de un participante (contacto,
asistencia, avisos, salud, pañuelo) y, quien coordina, repartir a quien no tiene grupo. Son dos piezas: «Grupos y
fichas» (el índice, con tres vistas) y la ficha del participante, que también abre la pantalla de marcar de
[PASAR_LISTA.md](PASAR_LISTA.md).

## 2. Quién lo ve

- **Equipo** (`monitor`, `coordination`, `accompaniment`) de la delegación de trabajo. El servidor lo comprueba; un
  grupo de otra delegación o una ficha sin relación vigente de participante con tu delegación contestan 403 («No
  tienes acceso a esta ficha.»), sin decir si existe. Las fotos de fuera, 403 y no 404.
- **Qué dato ve cada papel lo decide su delegación** en Comunica Tools → Privacidad (No, su grupo, su etapa o toda la
  delegación) y lo aplica el servidor (`comunicaMiddleware:docs/PRIVACIDAD.md`). La app no calcula permisos: pinta lo que le
  llega y, de lo que falta, dice «No se muestran algunos datos por privacidad» y, entre paréntesis, tres cosas como mucho (`hidden`, `utils/comunica/privacy.ts`).
- **Salud**: solo con `Me.canSeeHealth`, solo con conexión y solo lo que deje la delegación.
- **Vincular a un grupo** («Asignar grupos»): solo `coordination` (acompañamiento no). Al resto se le dice «Vincularlos
  es cosa de coordinación.»
- Los monitores solo salen dentro de un grupo, sin marcas. Su nombre abre su ficha ([COORDINACION.md](COORDINACION.md)) a
  coordinación y acompañamiento (`coordinationAccess`) y, a los demás, una **tarjeta** (`MonitorCard`): sus grupos, cómo
  contactarle y sus alergias, si la delegación lo enseña. Un monitor/a que además está en un grupo de adultos tampoco se abre
  como participante: el servidor contesta 403 `monitor_profile` y sale la tarjeta.

## 3. Pantallas y rutas (`app/(tabs)/comunica/grupos/`)

| Ruta | Qué enseña | Componente (`components/comunica/grupos/`) |
|---|---|---|
| `grupos` (`?view=groups\|courses\|az`) | Tres vistas con control segmentado. **Grupos**: «Tus grupos» primero, luego MIC, COM, LC, sin etapa, y las notas de curso cerrado y de grupos ocultos. **Cursos** y **A-Z**: todos los participantes vigentes, con grupo o sin él; chips de curso y «Sin grupo»; buscador sin tildes ni mayúsculas | `GruposIndexScreen` |
| `grupos/[groupId]` | Un grupo: monitores arriba, participantes debajo, «Buscar por nombre…» y el chip «¿Quién no puede salir en fotos?» solo si hay alguno | `GroupScreen` |
| `grupos/sin-grupo` | «Sin grupo · N personas» con la explicación (distinta para coordinación y para el resto) y «Vincular» por fila; vacío: «Todo el mundo está en un grupo.» | `LooseScreen` |
| `grupos/persona/[personId]` (`?groupId=&sessionId=&from=`) | Ficha: identidad, «No puede irse solo/a a casa.», botones al tutor 1, lo imprescindible, Contacto, Asistencia, Avisos de comportamiento, Salud, Pañuelo, pliegues «Autorizaciones» y «Datos personales», anterior/siguiente | `ParticipantScreen` (+ `FichaParts`, `FichaAttendance`, `FichaNotices`) |

**«Hoy le estoy cubriendo»** (`CoverCard`, en el grupo y en la ficha de quien no es de los tuyos): si falta un monitor, otro
se queda con su grupo y ve sus teléfonos y su salud hasta medianoche. Sale solo si el servidor lo ofrece (`cover`), queda
apuntado y lo ve coordinación en Comunica Tools.

Hojas: `HealthSheet` (salud desde la marca «Alergia o tratamiento»), `MonitorCardSheet` (la tarjeta de un monitor/a), `AssignSheet` (grupos para vincular, los del curso
de la persona primero) y las de nuevo aviso y pañuelo. En «Sin grupo» las filas **no** abren la ficha (así lo hace el
código); en Cursos y A-Z sí.

## 4. Datos

| Endpoint | Para qué | En el móvil |
|---|---|---|
| `GET /v1/groups` | Vista Grupos (la de Pasar lista) | Se guarda |
| `GET /v1/people` | Cursos, A-Z y sin grupo (`seasonClosed`, `unassignedMembershipId`) | Se guarda, 12 h |
| `GET /v1/groups/:id` | Un grupo con sus monitores; mientras llega, salen los chavales de `people` | Se guarda |
| `GET /v1/people/:id` | Ficha (contacto, asistencia, avisos, pañuelo, marcas) | Se guarda, **sin datos personales ni salud** |
| `GET /v1/people/:id/personal` | Datos personales (documento, dirección, correo, centro, talla) | **Nunca** (`persist: false`, 1 min en memoria) |
| `GET /v1/people/:id/health` | Salud | **Nunca** (`persist: false`, 1 min en memoria, sin reintentos) |
| `GET /v1/monitors/:id/card` | La tarjeta de un monitor/a | **Nunca** |
| `POST /v1/groups/:id/cover` | «Hoy le estoy cubriendo». Va directa, no por la cola: sin conexión no abriría nada | — |
| Foto (`photoSource`) | Miniatura, con la cabecera del token solo hacia nuestro servidor | Caché de imagen, vaciada al salir (`services/comunica/photos.ts`) |

**Cola de escrituras (outbox)**, claves en `outboxKeys` (`hooks/comunica/useGrupos.ts`):

| Acción | Endpoint | Cola |
|---|---|---|
| Poner un aviso | `POST /v1/people/:id/notices` | `notice:<clientId>` (cada aviso, el suyo) |
| Cambiar el pañuelo | `PUT /v1/people/:id/scarf` | `scarf:<personId>` (gana la última) |
| Vincular a un grupo | `PUT /v1/memberships/:id/group` | `membership-group:<membershipId>` |

Al subirse, lo escrito entra en la caché al momento y luego se relee; la fila vinculada pasa a su grupo con su
`UploadStatus`. Con conexión, la app precarga fichas y fotos de **tus** grupos (de 4 en 4), para abrirlas sin cobertura
(`gruposFlow.test.ts`: como mucho cada 6 h).

## 5. Reglas que no se rompen

- **La salud nunca se guarda en el móvil**, ni va a un log, ni a un `accessibilityLabel`. La marca «Alergia o
  tratamiento» no dice cuál ni qué. Sin conexión o sin permiso, la ficha enseña solo la marca («Sin conexión. La
  salud solo se ve con conexión.»). Con `healthData` a «No» la ficha sí enseña el texto, pero la marca de las listas no.
- **Lo oculto no es lo que falta**: con un bloque en `hidden` no se pinta su sección ni «Avisa a coordinación». El
  candado (`PrivacyNote`) lo dice en una línea.
- **Lo guardado se vacía si cambia la matriz**: `Me.privacyTag` es su huella (`services/comunica/privacyTag.ts`). Y una
  ficha abierta solo por hoy (`temporary`: un evento o un grupo cubierto) no se guarda.
- Las **marcas** de las listas las decide el servidor («No se va solo/a», «Sin fotos», «Alergia o tratamiento»), con el
  «0» explícito: un vacío no es un «no». La app no las deriva.
- **WhatsApp al menor** solo si `consents.whatsapp === true`; llamar, siempre. «Emergencias» sin WhatsApp. Los
  botones grandes van al tutor 1, el primer familiar con teléfono.
- **Asistencia** (`utils/comunica/attendance.ts`): solo sesiones ya empezadas; el denominador son las marcadas, sin
  ninguna «Sin datos» (nunca 0 %); «Parcial» cuenta como asistencia; la racha va hacia atrás y un hueco sin marcar la
  corta; los eventos del curso salen en la misma fila pero fuera del porcentaje. La racha entra en «lo imprescindible»
  desde 3 (`STREAK_THRESHOLD`).
- **Un aviso que no ha entrado** (rechazado o atascado) se reintenta o se **descarta**, con confirmación: sale de la cola y
  de la ficha.
- **Avisos**: el número no se guarda, sale de ordenar por fecha e id (retirar uno renumera). «Cuándo» no puede ser
  posterior a hoy en Madrid (una fecha futura se recorta a hoy). El motivo es obligatorio y tiene tope de 1.000
  (`NOTICE_REASON_MAX`); el límite de avisos lo manda el servidor (`noticeLimit`). Desde marcar el aviso lleva
  `sessionId`. Registrar pide confirmación.
- **Vincular** solo pone grupo a una relación que ya existe, nunca la crea; confirma antes («¿Vincular a X con Y?»).
  La preferencia «Asignar grupos» es del móvil (`comunica.assignGroups`), no un dato. Un 403 queda en `failed`.
- **Curso cerrado** (`seasonClosed`): se explica con su texto propio, no con el vacío genérico.
- **Anterior/siguiente**: solo si se llegó desde un grupo o desde marcar, sin dar la vuelta; usa `router.replace`.
- Los recuentos dicen «chavalines»; un grupo se nombra por su código y el nombre solo si añade algo.

## 6. Ficheros clave y tests

- Pantallas: `components/comunica/grupos/*`, `components/comunica/comun/` (`PersonRow`, `PersonAvatar`,
  `PersonMarks`, `UploadStatus`).
- Reglas puras: `utils/comunica/people.ts`, `schoolLevels.ts`, `phone.ts`, `notices.ts`, `consents.ts`,
  `attendance.ts`, `health.ts`, `privacy.ts`.
- Hooks: `hooks/comunica/useGrupos.ts` (`usePeople`, `useGroupDetail`, `useParticipant`, `usePersonal`, `useHealth`,
  `useMonitorCard`, `useCoverGroup`, `useGruposWrites`, precarga).
- Para verlo sin servidor: Laboratorio → Comunica → «Privacidad estricta» (`strictPrivacy` del servidor falso).
- Tests (`mcm-app/__tests__/comunica/`): `gruposRules.test.ts`, `gruposFlow.test.ts`, `fichaSalud.test.tsx`,
  `adopcionFichas.test.tsx`, `photos.test.ts`, `guardrails.test.ts`, `persistence.test.ts`, `privacidad.test.ts`,
  `privacidadFicha.test.tsx`.

## 7. Documentos relacionados

- Plan: [`../../planes/area-nativa/05-grupos-y-fichas.md`](../../planes/area-nativa/05-grupos-y-fichas.md)
- Contrato: [`../../contratos/COMUNICA_API.md`](../../contratos/COMUNICA_API.md)
- [PASAR_LISTA.md](PASAR_LISTA.md) · [COORDINACION.md](COORDINACION.md) ·
  [`../../planes/area-nativa/ESTADO.md`](../../planes/area-nativa/ESTADO.md)
