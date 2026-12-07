# Sesión del sábado para monitores

> Coordinación prepara la sesión del sábado en **Comunica** y les llega a los
> monitores de los grupos que elija: la actividad, hasta 4 documentos por parte
> y el horario de la tarde en la pantalla de bloqueo. Coordinación ve quién la
> ha leído y puede recordárselo a quien no.
>
> Hecho el 2026-12-04. App: solo JS (OTA a los binarios 2.7). Servidor:
> `comunicaMiddleware`, en `main` y desplegado en Vercel (tablas en
> `supabase/migrations/20261204_comunica_mw_sesiones.sql`).

## Lo que ve coordinación

**Sesión del sábado** (`/comunica/coordinacion/sesiones`): en la portada de
Comunica, justo debajo de «Tu equipo», con el estado de la próxima sesión
(«Mañana · 3 de 8 la han leído», «El sábado 12 · sale mañana a las 9:00»…;
`coordinationPlanLine`). También desde Tu equipo → Coordinación.

- **Preparar la sesión** (`nueva-sesion`): el día (los sábados con sesión en
  las listas salen primero; «Otro día» para lo demás), el título, el horario y
  una o varias **partes**. Cada parte es para unos grupos (un atajo — «Todo el
  MIC», «4º ESO»… — o grupos sueltos), con su actividad, una nota y hasta **4
  documentos** (nombre + enlace https). Un monitor recibe **la suma** de las
  partes de sus grupos: a todo el MIC un documento y a 4º de Primaria, además,
  otro.
- **Y también a**: «Mandármela a mí también» y «Añadir a alguien del equipo»
  (`ExtraPeopleSheet`: primero Apoyo, Sin grupo y De otros grupos, luego por
  etapa). Es para monitores de apoyo o de refuerzo que no llevan grupo. Les llega
  **la sesión entera**, con todas las partes. Como mucho 30
  (`PLAN_EXTRA_MAX`). En el contrato va como `extraPersonIds`; el servidor
  solo admite a quien la prepara o a monitores con relación vigente en la
  delegación (`403 person_out_of_scope`). En el detalle salen como «Añadido
  a mano» (`PlanReader.extra`).
- **El aviso**: _Ahora_, _El día antes_ o _Ese día_ (a las 9:00), y _Pantalla
  de bloqueo_ (Live Activity) o _Solo aviso_. El texto sale de los
  predefinidos (`NOTICE_TEXTS`, «Otro texto» los rota) y se puede tocar.
  «Recordatorio la mañana de la sesión»: a las 9:00 del día, a quien no la ha
  leído.
- **El detalle** (`sesion/[planId]`): _Sin leer_ / _Leída_ con la hora;
  «Recordárselo a N monitores» (textos `NUDGE_TEXTS`; una vez cada 10 min);
  **Corregir** (si ya salió, se puede avisar «Ha cambiado…») y **Retirar**.
- **Horarios de la tarde** (`horarios`): el de siempre y hasta 6 especiales;
  uno es el de por defecto. Al preparar una sesión se puede cambiar el
  horario **solo para ese día**.

El horario de siempre (`DEFAULT_SCHEDULE`): en directo desde las 15:45 · 16:00
llegada de monitores · 16:25 apertura de puertas · 16:30 llegan los participantes · 16:35 baile · 17:25 momento de grupos · 17:45 fin de la actividad · 18:00
Eucaristía.

## Lo que ve el monitor

- Un aviso (`session_plan`) que abre `/comunica/sesion/[planId]`: la
  actividad de cada parte, sus documentos, el horario con «Ahora» y el botón
  **«Ya la he leído»**. Abrirla marca _vista_; el botón, _leída_ (cola
  `plan-read`, funciona sin red).
- En la portada de Comunica, la tarjeta de la sesión que viene.
- **Pantalla de bloqueo** (`widgets/SesionHoyActivity.tsx`, superficie
  `sesion`):
  - _Sin leer_: «SIN LEER», el título y la cuenta atrás al primer momento.
    Al leerla, desaparece. Con _Solo aviso_ sale solo la mañana de la sesión
    desde las 9:00; con _Pantalla de bloqueo_, desde que llega.
  - _En directo_ (desde `liveFrom` hasta 45 min después del último momento):
    la fase en grande («AHORA · Momento de grupos»), «quedan» con la cuenta
    atrás grande a la derecha, «para Fin de la actividad · 17:45» y una
    barra por tramos que avanza sola. Antes del primer momento, «YA CASI» y
    el título.
  - **Nunca el horario entero** (propietario, 6/12: se lo saben; lo que
    quieren es ver cuánto queda). Lo vigila `__tests__/sesionActivityRender.test.ts`.
  - **Con la app cerrada** nadie la repinta: lleva la fase de ahora y la
    siguiente (`then*` en `sesionLiveUpdate`). A la hora de lo siguiente
    caduca y pasa sola a la siguiente, con el mismo aspecto y su cuenta
    atrás. Si nadie abre la app en dos fases seguidas, la segunda cuenta
    atrás pasa de cero: para que la tarde entera avance sola hacen falta
    pushes de ActivityKit desde el servidor (fase 2). Al acabar, «Sesión
    terminada».
  - El reloj es `Text` con `dateStyle: 'timer'` y **ancho fijo**: horas solo
    si quedan («27:57», nunca «0:27:57») y la isla no se estira.
  - No hay «aviso» que despliegue la isla al cambiar de momento: `expo-widgets`
    no expone la `alertConfiguration` de `Activity.update`, y sin la app
    abierta solo vale con push (fase 2).
  - Android: notificación fija con lo mismo.

### Con la app cerrada

Sin push-to-start una Live Activity no puede arrancar sola. Mientras tanto:

- **iOS**: aviso local a la hora del directo («La sesión empieza a las
  16:00»); al tocarlo se abre la app y sale la sesión en directo. El push de la mañana
  (9:00, servidor) hace lo mismo para «sin leer».
- **Android**: notificación fija programada que dice a qué hora empieza; al
  abrir la app la sustituye la de verdad, con la fase y lo que queda.

Todos con el prefijo `comunica-` (se cancelan al salir del área).

**Fase 2**: push-to-start (iOS 17.2+) desde el servidor hablando con APNs
directamente — ver `docs/planes/PLAN_LIVE_ACTIVITIES.md`.

## Piezas

| Qué                 | Dónde                                                                                                                                                                |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contrato            | `services/comunica/contract.ts` (`SessionPlan*`, `MySessionPlan`, `SessionSchedule*`)                                                                                |
| Lógica pura         | `utils/comunica/sessionPlans.ts` (horario, días, atajos, textos, fases) y `utils/comunica/sessionPlanDraft.ts` (el formulario)                                       |
| Pantalla de bloqueo | `utils/liveActivity/sesionLive.ts`, `services/liveActivity/sesionLive.ts`, `widgets/SesionHoyActivity.tsx`                                                           |
| Consultas           | `hooks/comunica/sessionPlans.ts`                                                                                                                                     |
| Pantallas           | `components/comunica/coordinacion/Session*.tsx`, `ExtraPeopleSheet.tsx`, `ScheduleEditor.tsx`, `components/comunica/sesion/`                                         |
| Tests               | `__tests__/comunica/sessionPlans.test.ts`                                                                                                                            |
| Servidor            | `comunicaMiddleware`: `/v1/coordination/session-plans`, `/v1/coordination/session-schedules`, `/v1/me/session-plans`, cron `/internal/cron/session-plans` (8:00 UTC) |
