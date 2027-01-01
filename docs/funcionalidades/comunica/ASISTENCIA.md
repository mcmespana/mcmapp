# Asistencia de un hijo (área nativa «Comunica»)

## 1. Qué es y quién lo ve

A cuántas sesiones ha venido un hijo este curso y a cuáles. Lo ve la familia **viendo a ese hijo** (`audience === 'child'`). Quien se ve a
sí mismo no lo tiene: un enlace suelto a la ruta le enseña el calendario.

## 2. Pantallas

| Dónde | Qué enseña | Componente |
| --- | --- | --- |
| Portada, bajo el saludo | Anillo con el %, «Ha venido a 9 de 11 sesiones» y «Vino el sábado 19 de diciembre». Sin sesiones marcadas no sale | `asistencia/AttendanceHomeEntry` |
| `asistencia` | El resumen y la cartilla: un sello por sesión con su día, mes a mes (lleno, vino; hueco, no vino). Un sello abre la sesión. Con varias actividades, chips | `asistencia/AttendanceScreen` |
| Ficha de una inscripción | «Asistencia: 9 de 11 sesiones»; viendo a un hijo, lleva a la pantalla | `inscripciones/RegistrationDetailScreen` |

## 3. Datos

Ningún endpoint nuevo: sale de `GET /v1/profiles/:pid/calendar` (`useFamilyAttendance`), así que también se ve sin red.

## 4. Reglas que no se rompen (`utils/comunica/familyAttendance.ts`)

- **Solo sesiones acabadas y con marca.** Una futura, una en curso o una sin lista no sale, no cuenta y **no se dice** («jamás debe poner ni que
  no se ha pasado», usuario, 1/1/2027).
- «Parcial» es que vino; «Justificada», que no (`calendario-marcas`).
- Por actividad, sin mezclar. Solo desde el 1 de septiembre: el calendario trae 14 meses y del curso anterior faltaría un trozo.
- El % sale desde 3 sesiones; antes, «1 de 2».
- «Ha venido a las 4 últimas», desde 3 y si no las hay todas; una falta o un hueco la corta. Las faltas seguidas no se le dicen a la familia.
- Nada en rojo: se informa, no se riñe.
- **No se usa `attendancePercent` del CRM**: no sale de las sesiones con lista y a mitad de curso queda muy por debajo de lo real.

## 5. Tests

`familyAttendance.test.ts`, y «Asistencia» en `docsCalendarScreens.test.tsx`.
