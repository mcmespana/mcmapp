# Inscripciones (Comunica)

## 1. Qué es

El apartado donde la familia o el miembro ve a qué está apuntado y en qué estado, se apunta a una actividad con un alta corta, modifica sus respuestas o cancela. Es la versión nativa de las inscripciones del área privada web.

## 2. Quién lo ve

- `member` («Mis inscripciones») y `child` (un familiar viendo a un hijo: «Inscripciones de Lucía»).
- El familiar a secas (`guardian`) viéndose a sí mismo no tiene la sección.
- **La persona inscrita es siempre `pid`** (el perfil que se ve); paga quien ha entrado. Un `pid` ajeno da 403.
- Una inscripción es personal: cambiar de hijo lleva a la lista del otro.
- Todo exige conexión: apuntarse, modificar y cancelar no van por la cola.

## 3. Pantallas y rutas (`mcm-app/app/(tabs)/comunica/`)

| Ruta | Qué enseña | Componente |
|---|---|---|
| `inscripciones/` | Lista: lo abierto por fecha, luego lo cerrado del más reciente al más antiguo; «Otros eventos» (ocultos) plegado | `inscripciones/RegistrationsScreen` |
| `inscripciones/[registrationId]` (`note`, `msg=pagado`) | Ficha: importe, datos, respuesta, línea de pago, contactos, «Modificar» y «Cancelar» | `inscripciones/RegistrationDetailScreen` |
| `inscripciones/[registrationId]/modificar` | Solo respuestas y necesidades especiales | `inscripciones/RegistrationEditScreen` |
| `actividades/[eventId]/inscribirme` | Alta corta | `inscripciones/SignupScreen` (+ `parts.tsx`) |

El alta con «Sí, vamos» / «No podemos ir» aparece en eventos de sí o no (`form.yesNo`): el no se anota sin cobro y vuelve.

## 4. Datos

Todo cuelga de `/v1/profiles/:pid/…`.

| Método y ruta | Uso | En el móvil |
|---|---|---|
| `GET /registrations` | Lista (todas, también canceladas y rechazadas, con chip de estado) | **Se guarda** |
| `GET /registrations/:rid` | Ficha: importe, tutores y teléfonos, `payment`, `manage`, `edit` | No (`persist: false`) |
| `GET /events/:eventId/signup` | Formulario del alta y bloqueos | No; sin caché |
| `POST /registrations` | Apuntarse (`clientId`) → `SignupResult` | Directo, sin cola |
| `PATCH /registrations/:rid` | Modificar respuestas | Directo, sin cola |
| `POST /registrations/:rid/cancel` | Cancelar (estado «cancelada», no se borra) | Directo, sin cola |
| `POST /events/:eventId/decline` | «No podemos ir» (existe en `contract.ts`, ver nota de incoherencias) | Directo |
| `POST /events/:eventId/advanced-form` | URL del formulario avanzado del CRM con los datos ya puestos | Ni se guarda ni se registra |

- Al aplicarse una escritura se invalidan actividades, inscripciones, pagos y calendario del perfil.
- El `clientId` vive en memoria y se conserva mientras el fallo sea de red o del CRM (mismo `clientId` = misma inscripción, sin duplicar).

## 5. Reglas que no se rompen

- **El guard es el servidor**: formulario avanzado → `conflict`/`advanced_form`; duplicado → `already_registered`; audiencia → `forbidden`/`audience`; plazo → `window_closed`; respuestas o pago mal → `validation` (`answers` o `payment`). La app además muestra los bloqueos por este orden: plaza ya cogida → audiencia o plazo → formulario avanzado; con bloqueo no hay ni un campo.
- **El IBAN** solo viaja con domiciliación, el esquema lo rechaza en otro caso, y **nunca** llega a un log, una respuesta ni una caché. Con una cuenta ya guardada, la domiciliación sale elegida sin pedir el IBAN.
- Hasta 2 preguntas de opciones obligatorias; las abiertas, opcionales. Con precio, el medio de pago es obligatorio y de la lista que da el servidor.
- Modificar o cancelar solo con derechos (no cancelada ni rechazada, evento sin pasar, plazo abierto; cancelar además no siendo un curso y a más de 31 días). Si no, `conflict`/`window_closed` y no se toca nada.
- Con `payment: 'error'` la inscripción se queda. `cardPaymentId` es el pago pendiente con tarjeta, o `null` si el CRM no lo generó (se paga por la inscripción).
- Sin conexión: «Necesitas conexión para ver la inscripción». «Apuntarme» no se envía si falta algo.

## 6. Ficheros clave y tests

- `mcm-app/components/comunica/inscripciones/`, `hooks/comunica/useRegistrations.ts`, `usePayLink.ts`.
- `utils/comunica/{iban,signupForm,registrationList,paymentLine,registrationNotes}.ts`.
- Falso: `services/comunica/fake/profileRegistrations.ts`.
- Tests: `registrationLogic`, `registrationsScreen`, `profileRegistrationsFake`, `familyScreens` (en `__tests__/comunica/`).

## 7. Relacionados

- [EVENTOS_Y_ACTIVIDADES.md](EVENTOS_Y_ACTIVIDADES.md), [PAGOS.md](PAGOS.md)
- Contrato: [`../../contratos/COMUNICA_API.md`](../../contratos/COMUNICA_API.md) («Familias: inscripciones»)
- Plan: [`14-inscripciones.md`](../../planes/area-nativa/14-inscripciones.md)
