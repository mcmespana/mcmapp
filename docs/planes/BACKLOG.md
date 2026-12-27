# BACKLOG.md — Fuente única de verdad del orden de ejecución

> **Qué es esto:** el único sitio donde se decide **qué se hace ahora, qué es
> lo siguiente, y qué está bloqueado por una decisión tuya**. Antes de este
> documento la información vivía repartida entre varios sitios y
> conversaciones sueltas — este archivo la sustituye
> como punto de entrada. Los documentos técnicos de detalle (`docs/planes/PLAN_*.md`) siguen siendo la referencia profunda de cada ítem;
> este documento solo dice **el orden y quién decide qué**.
>
> **Regla para cualquier agente/conversación que retome este trabajo:** lee
> este documento ENTERO antes de tocar nada. No re-derives prioridades desde
> cero ni mires un `docs/planes/PLAN_*.md` suelto.
>
> Última actualización: 2026-12-10 (eventos restringidos hechos en la app y plan archivado, §M). 2026-12-09 (pantalla «Acompañante» anotada para la semana del 14/12, sin empezar, §Q). 2026-11-30 (ideas de Ade para Contigo: temporizador con gong, frase del día y lecturas hechos por OTA; pantalla bloqueada y Live Activity del temporizador en la rama `native/2.7.0`; dos ideas aparcadas, §N). 2026-11-26 (plan de eventos restringidos a los inscritos escrito, sin empezar; **no antes del 1/12**, §M). 2026-11-21 noche (repo `mcmespana/mcmcantoral` creado con toda la historia de `main` @ `d4338986`; el plan sigue vivo allí, §L). 2026-11-21 (plan del fork MCM Cantoral escrito, sin empezar, §L). 2026-11-16 (cuatro planes nuevos escritos, ninguno empezado: intercambios y piezas por asistencia del pañuelo, cantos para el domingo y Live Activities, §2.K; Live Activities en rama aparte; tanda «batiburrillo» mergeada en `main`). 2026-10-28 noche (área privada nativa: planes 06 y 07 hechos, 08 y 09 en marcha, sale con la 2.1 en modo alpha, §2.I). 2026-10-28 (paquetes del área privada nativa adelantados a la 2.1, §C.1). 2026-10-21 (área privada nativa: análisis, decisiones tomadas y pasarela sin espejo, §2.I; paquetes nativos a la 2.2, §C-bis). 2026-10-10 (hoja de canción: decisiones confirmadas, pantalla completa y etiquetas, §2.H). 2026-10-09 (hoja de canción: Fase 1 en rama). 2026-10-08 (estado de la build 2.1: Sentry/Aptabase hechos, diseño verificado). 2026-09-26 (Carismochito hecho y archivado, escondido en el Laboratorio Alpha). 2026-09-24: UI Nativa Fase 2 en pausa. Antes, 2026-09-19 (pestaña de perfil descartada, §3; el plan
> de widget pasa a ser **tres** widgets — hábitos, racha y evangelio del día).
>
> **Índice de qué plan está vivo y cuál archivado:**
> [`docs/planes/README.md`](README.md). Si un plan está en `archivo/`, está
> HECHO — no se re-ejecuta.

---

## 🧭 Puntero rápido

> **Todo gira ahora mismo alrededor de la build de tienda de agosto.** Todo lo
> nativo (SDK 57, barra flotante, Reanimated 4, NSE de iOS, Sentry, analítica,
> icono de Carismochito, subrayado nativo) **ya está en `main`**: la rama
> `claude/compact-tabs-bar-uxxaoz` se mergeó en la
> [#313](https://github.com/mcmespana/mcmapp/pull/313) el 2026-08-04 y ya no
> existe — si un documento la menciona como viva, está desactualizado. Nada de
> eso puede salir por OTA.
>
> **Si el usuario dice "seguimos"**: lo que toca es sacar la build adelante —
> paso a paso completo en `docs/desarrollo/BUILD_AGOSTO_2026.md`. La Cola
> Principal (§1) se reanuda cuando la build esté publicada.

|                              |                                                                                                                                                                                                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Ahora mismo**              | **Build de tienda 2.1.** Sentry y Aptabase ✅, diseño verificado en dispositivo ✅, subrayado ✅ (2026-10-08). Falta: compilar y pasar el resto del §5 (canales en Android real), fichas de privacidad, publicar (§6). Estado al día en la tabla de arriba de `BUILD_AGOSTO_2026.md` |
| **Bloqueado por ti**         | Integración D2 (modelo de auth del panel) · desplegar las reglas de Firebase (listas y probadas; un botón, ver `docs/desarrollo/FIREBASE_REGLAS.md`) · **Área privada nativa**: ninguna (todas contestadas el 24/10, copia en `area-nativa/decisiones/`)                                                        |
| **Bloqueado fuera**          | Política de privacidad y fichas de las tiendas (obligatorio antes de publicar, ver §6 del doc de build) · probar los channels en un Android real                                                                                                                                     |
| **⚠️ Roto y sin dueño**      | 🚨 **Android no muestra las notificaciones con categoría** desde el 2026-08-03: el Panel manda `channelId` y la app de `production` no tiene esos canales. **Decidido (2026-09-26): no se toca `production`, se arregla con la build 2.1** (`mcm-app/TODO.md`, Notificaciones)       |
| **Después de la build**      | Integración D (UI Nativa Fase 2 **en pausa**; Carismochito ✅, ver §1)                                                                                                                                                                                                               |
| **Fork MCM Cantoral (21/11)** | 🆕 Plan cerrado, **todas las decisiones contestadas**, en `main`. Sale en modo Navidad para Villancicos Solidarios (**sáb 19/12, Cuatro Esquinas**), **con wifi local** (hay router). **Maqueta A/B hecha** (<https://claude.ai/artifact/TBGfc98GLHTma1vhY1wqHa>); **repo `mcmespana/mcmcantoral` creado (21/11)** con toda la historia de `main` @ `d4338986`; siguiente: **Fase 0 allí** (la ejecuta Izan) y elegir estilo con Izan. Bugs del cantoral de MCM App **arreglados en `main` (21/11)**; Fase 1 de Navidad sin hacer (`mcm-app/TODO.md`). Detalle §L |
| **Eventos restringidos (26/11)** | ✅ **Hecho en la app el 2026-12-10** (plan archivado). Falta la F8: probar con móviles en `preview` tras desplegar middleware y panel. Detalle §M |
| **Ideas de Ade (30/11)** | ✅ Temporizador con gong, frase del día y lecturas en `main` (OTA). 🔧 `main` ya es 2.7.0 (rama nativa mergeada el 3/12): pantalla bloqueada + Live Activities del rato de oración, del **horario del evento** y del **coro en vivo** (base nativa hecha; falta la build 2.7 y probar en iPhone). ⏳ Faltan las frases de María Rosa Molas (las pasa el usuario). Dos ideas aparcadas. Detalle §N |
| **Pantalla de acompañante (9/12)** | ✅ **Hecha el 10/12 y rehecha el 23/12**: portada propia de quien solo acompaña, quién acompaña a quién, 3 momentos por curso, nombrar y repartir desde la app, la ficha en el orden de quien acompaña y, desde el 23/12 por la noche, **acompañamientos programados** (en el CRM, como seguimientos «Programado»; aviso al día siguiente e invitación de calendario; servidor desplegado el 25/12, falta probarlo con el CRM y el correo reales). **Pendiente (propietario, 23/12): llevar al CRM quién acompaña a quién**, con la relación de acompañante; hoy está en `comunica_mw.accompanied` y, en los programados, en `companion_id`. Detalle §Q y `docs/funcionalidades/comunica/COORDINACION.md` §2-bis |
| **Planes nuevos (16/11)** | En `main`: intercambios del pañuelo (hecho, falta pegar reglas y probar), cantos para el domingo (fases 1-4 hechas) y piezas por asistencia (plan). Live Activities, en su rama aparte. Detalle §K |
| **Oportunista**              | Integraciones resto · **Diseño (§2.G)** · **Pasada Emil por sectores (§2.O, tandas 1-4 hechas; queda la 5, Laboratorio, opcional)**. **Ya NO**: Calidad Fase 1 (descartada, ver §2.A) ni Etiquetas (§2.C-ter, cerrado)                                                                                                                                                           |
| **Futuro lejano, sin prisa** | Widgets de Contigo (3: hábitos, racha, evangelio) · 👽 **Marcianada**: Live Activities movidas por el servidor (APNs)                                                                                                                                                                                                                                   |
| **Cerrado**                  | Pulido de octubre (12 paquetes, 2026-10-17) · Etiquetas del cantoral (app + cantoral) · los 8 planes tácticos · los 15 de la auditoría `/improve` · UI Nativa Fase 1 · PR #298                                                                                                       |

> **Ojo con el orden al publicar**: `production` dispara la OTA sola. No se
> mueve hasta que las tiendas tengan el binario nuevo, o la gente recibe un
> bundle que su app no puede ejecutar.

---

## 📜 Protocolo de trabajo (léelo antes de ejecutar nada)

1. **"Seguimos"** → coge el primer ítem **no completado** de la Cola
   Principal (§1). Si tiene 🔒 (bloqueado por decisión), **para y pregunta**
   usando la pregunta exacta de la tabla de §4 — no lo ejecutes a ciegas, no
   inventes la decisión. Si no tiene 🔒, ejecútalo siguiendo su documento
   técnico (`docs/planes/PLAN_*.md`).
2. **Al terminar un ítem**: actualiza (a) el puntero rápido de arriba, (b) la
   fila de la Cola Principal (§1), y (c) el estado en el documento de origen
   (la cabecera del `PLAN_*.md` correspondiente). Si hubo cambio de código real, entrada nueva en
   `mcm-app/CHANGELOG.md` (fecha+hora, arriba del todo — regla del CLAUDE.md
   raíz).
3. **"Me sobran tokens/créditos [esta semana]"** (o cualquier variante de
   "tengo hueco/capacidad de sobra") → **esto NO avanza la Cola Principal**.
   La tarea por defecto para ese hueco es **subir la cobertura de tests**:
   abre `docs/desarrollo/COBERTURA.md` y sigue la receta tal cual, sin
   preguntar. Es mecánica, segura (solo añade ficheros a `__tests__/`) y está
   escrita para Sonnet. Si el usuario prefiere otra cosa, enséñale la Bolsa
   Oportunista (§2) y que elija.
   **Si dice "diseño"** (o "unificar la UI", "los colores", "los tokens") →
   `docs/planes/PLAN_DISENO.md`, y empieza por su "Orden sugerido". Es la
   segunda tarea mecánica de esta casa: tareas sueltas, cada una en un commit,
   sin decisiones nuevas salvo las marcadas 🔒.
   **Si dice "pulido", "las skills de Emil" o "lo de unslop"** → §2.O: primero
   la siguiente tanda pendiente de `PLAN_PASADA_EMIL.md`; con las cinco tandas
   hechas (o si lo pide así), la pasada `unslop-ui` de su §7. Siempre con sus
   normas preferentes: `design.md`, tokens, territorios y su gusto (§2 del plan).
4. **Nunca ejecutes un ítem 🔒 sin preguntar primero**, aunque parezca
   evidente qué elegir. Son decisiones de producto/seguridad del usuario, no
   del ejecutor.
5. **Integración D es cross-repo**: la parte de este repo (`mcmapp`) es solo
   D3 (completar `database.rules.json`). D1/D2/D4/D5 viven en `mcmpanel`, que
   normalmente NO está en el scope de la sesión — hay que pedir al usuario
   que lo añada (`add_repo`) antes de tocar esa parte.

---

## 1. Cola Principal (orden secuencial — "seguimos" avanza aquí)

| #   | Ítem                                                                                                                                                                  | Modelo                                       | 🔒 Decisión                                                                                                  | Estado                                                                                                                                                                                                                                                                                  | Documento técnico                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 1   | **Plan 004** — Contigo: sync bidireccional de hábitos/revisiones + tests `authHelpers`                                                                                | Sonnet                                       | No                                                                                                           | ✅ **DONE** (2026-07-22)                                                                                                                                                                                                                                                                | `archivo/tacticos/004-…`                             |
| 2   | **Plan 005** — Scraper: vacío=error, fecha vetada, pytest en CI, workflow sin inyección                                                                               | Sonnet                                       | No                                                                                                           | ✅ **DONE** (2026-07-22)                                                                                                                                                                                                                                                                | `archivo/tacticos/005-…`                             |
| 3   | **Plan 008** — Caché compartida `useFirebaseData` + calendario stale-while-revalidate                                                                                 | **Opus**                                     | No                                                                                                           | ✅ **DONE** en `main` (2026-07-22). **NO cherry-pickeado a producción a propósito**: toca el hook central y cambia comportamiento visible del calendario; validar en dispositivo (vía `preview`, con la próxima build de tienda) antes de producción. No corre prisa (es perf, no bug). | `archivo/tacticos/008-…`                             |
| 4   | **UI Nativa** — headers nativos + componentes unificados                                                                                                              | Sonnet (Fable en la cola mecánica de Fase 2) | No — las 3 decisiones que bloqueaban partes ya están resueltas (ver §4)                                      | ⏸️ **EN PAUSA** (decisión del usuario, 2026-09-24): no se retoma hasta que lo diga. Fase 1 ✅, Fase 2 ~80% (`AppTextField`/`EmptyState` mayormente hechos, **`SegmentedControl` cerrado el 2026-09-10**, `AppPrimaryButton` parcial, chips sin empezar)                                 | `docs/planes/PLAN_UI_NATIVA.md`                      |
| 5   | **Integración D** — Seguridad Firebase (+ A2)                                                                                                                         | Opus                                         | **Sí** — D2 + repo `mcmpanel` (ver §4)                                                                       | ⏳ Pendiente, importante pero no urgente. **Es lo único que queda de PLAN_INTEGRACIONES**: el resto (A, B, C, E) se cerró el 2026-08-12                                                                                                                                                 | `docs/planes/PLAN_INTEGRACIONES.md` §"Integración D" |
| 6   | **Carismochito** (§1–4)                                                                                                                                               | —                                            | Solo para sacarlo del laboratorio (§4)                                                                       | ✅ **DONE** (2026-09-26). La caza y la colección van **escondidas en el Laboratorio Alpha** por decisión del usuario                                                                                                                                                                    | `docs/funcionalidades/CARISMOCHITO.md`               |
| 7   | **Editor de canciones en la app** (admin): editar una canción en el sitio y que llegue al repo del cantoral | Opus | Resuelta: el admin del cantoral en el NAS hace el commit, autenticado con el pase de Firebase del administrador | ✅ **HECHO y en `main`** en `mcmapp` y `mcmapp-cantoral` (2026-11-17). NAS configurado por el usuario (2026-11-17) | `docs/funcionalidades/EDITOR_CANCIONES.md` |

**Fuera de la cola — futuro lejano (decisión del usuario, 2026-08-15):**
**Widgets de Contigo** (los tres) salen de la Cola Principal. Es una
funcionalidad "muy futura": _ya se hará, no hay prisa_. No la propongas al
decir "seguimos", no la metas en la bolsa oportunista y **no preguntes por
ella** — la decisión de cuándo es del usuario y ya la ha tomado: todavía no.
Su plan sigue en `PLAN_WIDGET_CONTIGO.md` para cuando toque.

**👽 Marcianada para un futuro MUY lejano (usuario, 2026-12-07): Live
Activities movidas por el servidor.** Que la de la sesión del sábado cambie
de fase sola toda la tarde con la app cerrada (y el push-to-start, la fase
(b) de `PLAN_LIVE_ACTIVITIES.md`) exige pushes de ActivityKit por APNs: clave
`.p8`, build nativo con `enablePushNotifications` y un servidor que dispare a
la hora exacta de cada momento. El usuario lo ha visto y dice que es un
fumadón: **no lo propongas, no lo metas en la bolsa ni preguntes por ello**.
Lo que hay basta: la actividad lleva la fase de ahora y la siguiente, y la
barra avanza sola (`docs/funcionalidades/SESION_MONITORES.md`).

**El Pañuelo ya no está aquí** (2026-11-13): el usuario contó la idea y pidió
construirlo. La primera versión está hecha y escondida en el Laboratorio
Alpha; lo que queda (probar en móvil, sacarlo del laboratorio, intercambios,
el Panel) está en `PLAN_PANEL_PANUELO.md`. Tampoco entra solo en "seguimos":
se retoma cuando el usuario lo pida.

**Notas de orden:**

- El **4** (UI Nativa) está **en pausa desde el 2026-09-24** por decisión del
  usuario: "seguimos" lo salta. Cuando se reanude, puede avanzar en lo no bloqueado (Fase 2: migrar
  `TextInput`→`AppTextField`, `AppPrimaryButton`, `EmptyState`…) mientras se
  resuelven las 3 decisiones que sí bloquean partes concretas.
- El **5** (Integración D) ya NO es la urgencia máxima de antes: la app está
  en **beta privada**, no en gran producción, así que no hay riesgo de
  incidente inminente. Sigue siendo importante hacerlo bien antes de escalar
  a más usuarios — por eso se queda en la cola, pero sin prisa y bloqueado
  por D2.
- El **6** (Carismochito) está hecho (2026-09-26); era deliberadamente el cierre: no bloqueaba a nada y
  nada lo bloquea a él.

---

## 2. Bolsa oportunista (fuera de la Cola Principal — no la avanza "seguimos")

### A. ~~Calidad · Fase 1 — descuartizar los gigantes~~ ❌ DESCARTADO (2026-08-15)

**Decisión del usuario: los archivos grandes se quedan grandes.** No hay
suficiente necesidad como para pagar el troceo, y el argumento que lo motivaba
(un humano no se orienta en 1.800 líneas) ya no aplica: **quien edita este
código es siempre una IA**, que lee el archivo entero de una vez y para la que
la misma lógica repartida en seis ficheros es _más_ cara, no menos.

Concretamente:

- `app/onboarding.tsx` (1.756 líneas) — **se queda como está**, literal: _"es
  una chorrada"_. No lo trocees ni te ofrezcas a hacerlo.
- `app/(tabs)/index.tsx` (1.196 líneas) — se queda.
- `app/screens/SelectedSongsScreen.tsx` (~1.790 líneas) — **el único con
  permiso para tocarse**, y solo si hay una mejora real de por medio (no
  "trocear por trocear"). El 2026-08-15 ya se le movieron los dos efectos de
  auto-import detrás de sus dependencias, que era un problema de verdad.

Lo que SÍ sigue vivo de la calidad es lo que se paga solo: que `npm run lint`,
`npx tsc --noEmit` y `npm test` estén en verde, y no dejar warnings nuevos
(ver §2.F). El techo de `max-lines` del ESLint se queda en 1.000 **como aviso**,
no como deuda a saldar: los tres gigantes actuales están exentos por decisión.

El razonamiento largo sobre cómo organizar código que solo va a editar una IA
está en `docs/planes/PLAN_CALIDAD.md` §0.

### B. ~~Integraciones — resto (A2, C1–C4, E1)~~ ✅ CERRADO (2026-08-12)

Se ejecutaron **B1 completo** (archivar/renombrar eventos desde el panel ya
funciona para todos los eventos, no solo el activo), **C1**, **C3**, **C4** y
**E1**, más un bug de pérdida de datos en `/app` que no estaba en ningún plan (la
sección App del panel borraba `app/evaluations` y `app/evaluationConfig` en cada
guardado). **C2** queda fuera a propósito: los seeds los sincroniza el usuario a
mano. **B4** (smoke test) descartado por improbable.

Lo único que sobrevive de ese plan es **A2** (proteger los endpoints de envío),
que se absorbe en la Integración D de la Cola Principal — es el mismo problema.

Detalle en `docs/planes/PLAN_INTEGRACIONES.md`.

### C. Bolsa nativa — la build de tienda de agosto de 2026

> **Estado: todo lo nativo YA está en `main`.** La "súper rama"
> `claude/compact-tabs-bar-uxxaoz` se mergeó en la
> [#313](https://github.com/mcmespana/mcmapp/pull/313) el 2026-08-04 y ya no
> existe. Esto dejó de ser una lista de espera: es el **contenido de esta
> build**, pendiente solo de compilar y publicar. Revisión: 2026-08-15.

#### C.1 — Ya en `main` (se publica con esta build)

| Qué                                                                  | Dónde                                                                           | Nota                                                                                                                                                                                                                                |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ✅ **Expo SDK 55 → 57**, RN 0.83 → 0.86, React 19.2.3                | `package.json`                                                                  | El cambio nativo más grande de la build; es lo que obliga a compilar de todas formas                                                                                                                                                |
| ✅ **Barra de pestañas flotante** (`expo-native-compact-tabs` 0.2.0) | `components/tabs/`                                                              | Módulo nativo NUEVO + `patch-package` (`postinstall`)                                                                                                                                                                               |
| ✅ **Parche del módulo de tabs**                                     | `patches/expo-native-compact-tabs+0.2.0.patch`                                  | Dos arreglos: escala de los iconos (`normalisedToIconBox`) y relayout de safe area al volver del onboarding (`didMoveToWindow`/`safeAreaInsetsDidChange`)                                                                           |
| ✅ **Reanimated 4.5.1 + `react-native-worklets`**                    | toda la app                                                                     | Migración completa de `Animated`/`PanResponder`; nativo                                                                                                                                                                             |
| ✅ **iPad landscape** (`UISupportedInterfaceOrientations~ipad`)      | `app.json`                                                                      | Falta **probar en iPad físico** (ver `TODO.md` §1)                                                                                                                                                                                  |
| ✅ **Fix modo alpha** (`disableAntiBrickingMeasures`)                | [PR #298](https://github.com/mcmespana/mcmapp/pull/298)                         | Ya estaba en `main`; el toggle no surtía efecto hasta esta build                                                                                                                                                                    |
| ✅ **Reproductor multimedia** (YouTube con `Referer`, PiP de audio)  | `components/song-media/`                                                        | Recuperado de `production` el 2026-08-03                                                                                                                                                                                            |
| ✅ **Channels Android por categoría**                                | `constants/notificationChannels.ts`                                             | **No es nativo** (es runtime), pero se estrena aquí — ver C.3                                                                                                                                                                       |
| ✅ **NSE iOS** — imagen en la notificación del sistema               | `plugins/withNotificationServiceExtension.js` + `targets/notification-service/` | Target de Xcode nuevo, creado por config plugin propio. Bundle id `…​.MCMNotificationService`: EAS pide credenciales la primera vez                                                                                                 |
| ✅ **Sentry** (`@sentry/react-native`)                               | `utils/sentry.ts`                                                               | Sin `EXPO_PUBLIC_SENTRY_DSN` no reporta nada; el SDK nativo va en el binario para poder encenderlo luego por OTA                                                                                                                    |
| ✅ **Icono alternativo Carismochito**                                | `expo-alternate-app-icons` + `utils/appIcon.ts`                                 | Iconos generados con `npm run icons:alt`                                                                                                                                                                                            |
| ✅ **Analítica** (`@aptabase/react-native`)                          | `utils/analytics.ts` + `constants/analyticsEvents.ts`                           | Sin identificadores persistentes, servidores UE. Sin `EXPO_PUBLIC_APTABASE_KEY` no manda nada                                                                                                                                       |
| ✅ **"Subrayar" en el menú nativo**                                  | `modules/highlight-menu/`                                                       | Módulo local de Expo. El modo lápiz se mantiene como respaldo y para web                                                                                                                                                            |
| ✅ **Paquetes del área privada nativa** (sin usar)                   | `package.json` + `app.json`                                                     | `expo-secure-store`, `expo-sqlite` con SQLCipher, `expo-local-authentication`, `expo-intent-launcher`, `expo-image-picker`. Pasan de la 2.2 a la 2.1 (decisión del usuario, 2026-10-28) para que el área nativa salga luego por OTA |

#### C.3 — Cambios que exigen algo FUERA de la app

| Qué                                                | Quién     | Estado                                                                                                                                                                                                                                                                                            |
| -------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Política de privacidad + fichas de las tiendas** | Usuario   | La analítica obliga a actualizar la política de privacidad, la ficha de privacidad de App Store y el formulario de Data Safety de Play **antes** de publicar. Aptabase no manda identificadores persistentes, lo que simplifica la declaración, pero hay que hacerla                              |
| **Cuenta de Sentry y de Aptabase**                 | Usuario   | Crear proyecto, copiar claves y meterlas como secrets de EAS y de GitHub. §2 de `BUILD_AGOSTO_2026.md`                                                                                                                                                                                            |
| ~~**`channelId` en el push**~~                     | MCM Panel | ✅ **Hecho.** El Panel manda `channelId` top-level derivado de `data.category` (`general` → `default`) contra una lista cerrada (`api/_lib/push.ts`), verificada contra los 7 canales que declara la app. También manda `mutableContent`. Tabla en `docs/contratos/NOTIFICACIONES_CONTRATO.md` §8 |
| **Probar los channels en un Android real**         | Usuario   | Requisito que ya fijaba `TODO.md`: verificar heads-up/sonido por canal antes de mergear a `production`. Los canales aparecen en los ajustes del sistema de todos los Android y sus preferencias no se pueden revertir a mano                                                                      |

### C-bis. Build 2.2 — noviembre/diciembre de 2026

Decidido el 2026-08-03: estas dos son NATIVAS y **no entran en la 2.1**. Se
guardan para la siguiente build de tienda.

| Qué                                                                                                                                                                                      | Estado                                                                                           | Por qué se aplaza                                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Widgets de Contigo** — hábitos + racha + evangelio del día (WidgetKit iOS / App Widget Android + App Group)                                                                            | 0%                                                                                               | Es una feature entera, no un extra. Los tres comparten target, payload y deep links: se hacen juntos. `docs/planes/PLAN_WIDGET_CONTIGO.md`                                                                                      |
| **Firebase App Check** (DeviceCheck / Play Integrity)                                                                                                                                    | 0%                                                                                               | Arrastra `@react-native-firebase` entero junto al SDK JS que ya se usa, y un _enforcement_ mal configurado deja sin datos a toda la base instalada. Además la Integración D (reglas) sigue abierta, que es el agujero de verdad |
| **Enlaces de Comunica en Android**: `intentFilters` de `app.json` con los prefijos `/ap`, `/app`, `/area-privada`, `/actividades` y `/` del dominio de Comunica (hoy solo `/app/acceso`) | ✅ Hecho en la rama `nuevoComunicaChulo` (`743b514`, 24/10) — entra en la build cuando se mergee | Para que cualquier enlace de Comunica abra la app en la pantalla que toca. Es nativo: o entra en la 2.2 o espera otra build. En iOS no hace falta build (lo decide el fichero que sirve el plugin). `area-nativa/10` §3         |
| ~~**Paquetes nativos del área privada nativa, sin usar**~~ (`expo-secure-store`, `expo-sqlite` con SQLCipher, `expo-local-authentication`, `expo-intent-launcher`, `expo-image-picker`)  | ✅ **Adelantados a la 2.1** (2026-10-28, PR #349)                                                | Ya no esperan a la 2.2: ver §C.1. Siguen sin código que los use hasta que llegue el área nativa                                                                                                                                 |

#### C.4 — Sigue bloqueado por una decisión tuya

| Qué                                               | Qué falta decidir                                                                                |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **Widgets de Contigo** (`PLAN_WIDGET_CONTIGO.md`) | Es una build dedicada, no un extra de ésta: WidgetKit + App Group. ¿Se compromete y para cuándo? |

> **Paso a paso del día de la build**: `docs/desarrollo/BUILD_AGOSTO_2026.md`
> — variables de Sentry, credenciales de la extensión y checklist de pruebas.

> ⚠️ **Guardarraíles ≠ build de tienda.** Lo que se buscaba en `PLAN_CALIDAD.md`
> son los guardarraíles de la **Fase 0**, que es explícitamente OTA-safe (lint,
> tests, CI). Lo único de ese plan que pide build de tienda es Sentry (Fase 6).

> **Nada de esta rama puede salir por OTA.** Lleva SDK nuevo, módulos nativos
> nuevos y un parche nativo: una OTA con este bundle crashearía en los binarios
> instalados. Orden obligatorio: validar dev build → merge a `main` → build de
> producción iOS + Android → tiendas → mover `production`.

> PRs abiertas: solo #261 mencionaba explícitamente necesitar build de tienda.
> #306 (barra de tabs alternativa) se **cerró** el 2026-08-03: la sustituye el
> enfoque de esta rama con `expo-native-compact-tabs`, que mantiene el
> `UITabBarController` nativo y todos los iconos visibles al compactarse. El
> resto de PRs abiertas son de Bolt/Jules (`bolt-*`, `jules-*`) y se ignoran.

### C-ter. ~~Etiquetas del cantoral~~ ✅ CERRADO (2026-08-15)

Completo de punta a punta:

- **Fase 2 (app)** ✅ 2026-08-13 — diseño 1d de Claude Design: botón 🏷️ en el
  header, nube de etiquetas en una hoja, pantalla `__TAG__:<slug>` agrupada por
  categoría con barra de refinamiento. Las 3 decisiones de §7 se resolvieron:
  compartidas, emoji opcional, y el etiquetado desde la app no entra todavía.
- **Fase 1 (`mcmapp-cantoral`)** ✅ 2026-08-15 — el generador parsea `{tags:}` y
  publica `songs/tags`. Era lo único que faltaba para que la funcionalidad
  dejara de estar muerta.

Queda **opcional y sin fecha** la fase 4 (etiquetar desde la propia app con
long-press por la cola `songs/ediciones`, y `liturgicalTime` como etiqueta de
sistema derivada). No está planificada: si se quiere, se decide entonces.

Documentación viva: `docs/funcionalidades/ETIQUETAS.md`. El plan se archivó en
`docs/planes/archivo/PLAN_TAGS.md`.

### F. Warnings del compilador de React — lo que queda es irreducible

Repaso completo el 2026-08-15: **111 → 51 warnings**, sin silenciar ninguno.
Se arreglaron las asignaciones tiradas por render (`useRef(new Animated.Value())`
→ `useAnimatedValue`, los `PanResponder` de `BottomSheet`), varios
`exhaustive-deps` reales, un ajuste de estado que leía y escribía un ref en
render, y los dos efectos de auto-import que leían en zona muerta.

**Los 51 que quedan NO son deuda accionable.** Antes de "arreglarlos", lee
`docs/desarrollo/WARNINGS.md`: están clasificados uno a uno con el motivo por
el que cada grupo se queda. El grueso son falsos positivos estructurales —
Reanimated (`sharedValue.value = …` es su API, no una mutación indebida) y el
patrón oficial de "ref al último callback". Perseguirlos empeora el código.

**Lo que sí se pide:** no añadir warnings NUEVOS. Si un cambio tuyo sube la
cuenta por encima de 51, ese es tuyo y se arregla.

### G. Diseño — unificar tokens y quitar incoherencias

**Documento: [`PLAN_DISENO.md`](PLAN_DISENO.md).** Creado el 2026-09-02 al
escribir [`design.md`](../../design.md), que es ahora la guía prescriptiva de
diseño para agentes.

Es la **tarea por defecto cuando el usuario pide diseño** en un hueco
oportunista. Sus tareas son independientes y caben en un commit cada una.

**Dos pasadas ejecutadas el 2026-09-02/03.** Cerrado: tokens de marca,
sombras, radios, roles de color (de 1.363 hex literales a 865), escala y pesos
tipográficos (de 666 `fontSize` a 276), un solo hook responsive, espejo de
tokens en el panel, y **tres bugs de contraste que estaban en producción**: el
texto tenue del cantoral por debajo del mínimo legible, el azul de marca
invisible sobre fondo oscuro en cinco pantallas (Notificaciones entera, la de
error, encuestas, la hoja de notificaciones y el contenido en BBCode), y la
misma pregunta de "qué texto va sobre este fondo" resuelta cinco veces con
cinco umbrales distintos.

Hay **cinco trinquetes de test** (colores, tamaños de letra, radios, contraste
y marca-en-primer-plano) cuyos topes solo pueden bajar.

**Lo que queda, y lo que NO:**

- ✅ ~~Bloquea publicar: verificar en dispositivo las cinco pantallas que
  cambiaron de aspecto (`PLAN_DISENO` §H9)~~ — verificadas por el usuario
  (2026-10-08). Ya no bloquea nada.
- Otros dos ítems necesitan dispositivo: los tres dorados de Contigo (§A3) y si
  `textStrong` sobra (§H10/H12).
- El resto es abrir el fichero y decidir caso a caso: 865 hex, 276 `fontSize`,
  radios sueltos.
- ❌ **NO se tocan, decidido**: las anchuras máximas y el layout de iPad
  (decisión del usuario) y las capas de superficie en oscuro (el contraste lo
  desaconseja). No los propongas.

### H. Hoja de canción — músicos y cantantes

**Documento: [`PLAN_HOJA_CANCION.md`](PLAN_HOJA_CANCION.md).** Pedido por el
usuario el 2026-10-09 («la mejor experiencia para músicos y cantantes»).

- ✅ **Fase 1** en la rama `claude/mcm-chord-display-ux-aagafj` (`mcmapp` y
  `mcmapp-cantoral`), sin PR: hoja propia (palabras, secciones, cortes por
  frase, acordes que vuelan), vista compacta, numeración, columnas en iPad,
  letra del sistema por defecto, `scripts/revisar_cho.py` en el cantoral.
- ✅ Las seis decisiones de §3 del plan, **confirmadas** por el usuario el
  2026-10-10 («Tus decisiones ok»).
- ✅ Segunda vuelta (2026-10-09): interlineado con sentido, variantes de
  estribillo, iPad con plegado y aviso de girar, **modo atril** hecho.
- ✅ Tercera vuelta (2026-10-10): estribillo **raya + negrita** de serie
  (decidido por el usuario), **onboarding del cantoral** (con el «?» del
  header) y **las 258 canciones repasadas a mano** en el cantoral (solo
  queda «revisar acordes», que es de oído; dudas en
  `mcmapp-cantoral/docs/REVISION_OIDO.md`).
- ✅ **Admin del cantoral (script C) pintando como la app** (2026-10-10, §10
  del plan): `mcm-sheet.js` generado con `npm run build:sheet-bundle`.
- ✅ Cuarta vuelta (2026-10-10, §11 del plan): **pantalla completa** rehecha
  (tono, pasar de canción, coro, web) y **etiquetas**: esconder las
  canciones de otro carisma y ★ destacadas discretas en las filas.
- ✅ Editor visual del admin parecido a la app y PDF de la playlist con la
  hoja nueva (2026-10-10).
- 📝 Queda, en este orden (§11 del plan): aplicar las etiquetas que el
  usuario apruebe en el repaso → mapa de la canción → pedal en un iPad.

### I. Área privada nativa — ✅ la de TODOS desde el 14/11/2026 (sale con la OTA de `production`)

> **14/11/2026**: el enrutador da la nativa a todo el mundo (`all`/`alpha`/ausente) y la WebView del plugin queda
> deprecada (vuelta atrás: `global.comunicaNativa = "off"`). El plugin es solo para la web. Acceso rehecho («Entrar en
> Comunica» con la cuenta de la app). Lo de abajo es la historia; el estado vivo, en
> [`area-nativa/ESTADO.md`](area-nativa/ESTADO.md).

**Documento: [`ANALISIS_AREA_PRIVADA_NATIVA.md`](ANALISIS_AREA_PRIVADA_NATIVA.md).**
Pedido por el usuario el 2026-10-21: rehacer en nativo el área privada de
Comunica (hoy la WebView de la pestaña `comunica`), sobre todo lo de
monitores, con un backend nuevo que no sea el plugin.

- **No es bolsa oportunista ni entra en «seguimos».** Es una línea propia, en
  una rama aparte (`nuevoComunicaChulo`).
- **Cuándo sale (decisión del usuario, 28/10/2026):** con la 2.1. Si no está
  acabada, solo para el **modo alpha** (el enrutador ya lo hace: alpha →
  nativa, normal → la WebView de siempre); si está acabada, para todos. Los
  paquetes nativos ya van en la 2.1 (§C.1, PR #349), así que lo demás llega
  por OTA. La TestFlight la hace el usuario.
- **Plan del servidor (`mcm-comunica-api`): por ahora no** (usuario,
  28/10). La app va contra el servidor falso, que cumple el contrato
  (`docs/contratos/COMUNICA_API.md`).
- ✅ **Decidido el 2026-10-21** (página
  <https://claude.ai/artifact/B3ABkV5CYJLUTo2hnWW8t5>, colección
  `decisiones`; resumen en §10 del análisis): monitores primero, **pasarela
  sin espejo** (el servidor lee la BBDD del CRM y escribe por la API), Vercel +
  Neon gratis, repo nuevo, código por correo con el correo de la app ya puesto,
  lanzamiento para todos con vuelta atrás.
- ✅ **Todas las decisiones contestadas** (24/10/2026). Copia de la página,
  con cada respuesta, en
  [`area-nativa/decisiones/`](area-nativa/decisiones/README.md).
- **Rama: `nuevoComunicaChulo`** (en `mcmapp` y en `comunicaAreaPrivada`).
- 📝 **Planes de la app (front) escritos** el 21 y 22/10/2026 en
  [`area-nativa/`](area-nativa/README.md): **toda el área privada, 1:1**
  (monitores y familias), con el enrutador del modo alpha (alpha → nueva,
  normal → la WebView como legado), el salto a la web con sesión y los enlaces
  de Comunica abriendo la app donde toca. Se pueden ejecutar sin servidor (van
  contra el servidor falso), cuando el usuario lo diga. Los del servidor,
  aparte, en su repo.
- 🛠️ **En desarrollo desde el 23/10** en la rama. Al 28/10: hechos 00, 01,
  02, 04, 05, **06** (Coordinación) y **07** (eventos y grupos de actividad,
  el caso estrella sin cobertura) y 10; 03 casi (falta el catálogo); los
  fallos de la revisión del 24/10, arreglados (caché en SQLite cifrado, sesión
  en el llavero). **08** (avisos y compartir) y **09** (mis datos de monitor) hechos
  también el 28/10. Siguen **17** (varias delegaciones, escrito el 28/10) y
  11-16 (familias).
  Estado fila a fila en [`area-nativa/README.md`](area-nativa/README.md) y lo
  que toca, en orden, en [`area-nativa/ESTADO.md`](area-nativa/ESTADO.md).
- **Diseño del área:** el usuario pide «darle cariño» (28/10). Las piezas y
  las reglas aprendidas, en
  [`docs/desarrollo/AREA_NATIVA_DISENO.md`](../desarrollo/AREA_NATIVA_DISENO.md).
- **Merge a `main`:** con 04-10 dentro y la rama en verde, se propone ya
  (entra apagada para quien no tenga el modo alpha); 17 y 11-16 pueden ir en
  otro merge después.
- Lo único que se puede adelantar fuera de la app está en §13 del análisis
  (pedir a SinergiaTIC usuario de lectura y `/TEST`, protección de datos,
  equivalencias de delegaciones).

### J. Ideas anotadas para el futuro (usuario, 2026-11-16)

Apuntadas por el usuario junto a la tanda «batiburrillo» de noviembre de 2026.
**No están planificadas ni entran en «seguimos»**: se retoman cuando lo pida.
Las dos de Live Activities las llevará Ethan (usuario, 2026-11-16): aquí solo
queda la idea apuntada, no las empieces.

- **Modo evento sin conexión** — antes de salir de casa, precargar el
  horario, los materiales, los grupos y los contactos del evento para que
  todo se abra sin cobertura. (Hoy cada pantalla guarda en caché lo que se ha
  abierto alguna vez; faltaría un «descargar todo» explícito, con su estado.)
- ~~**Horario del evento en la pantalla de bloqueo**~~ — ✅ **hecho el
  30/11/2026 en `native/2.7.0`** a petición del usuario (con el coro en vivo y
  el rato de oración). Ver `PLAN_LIVE_ACTIVITIES.md` §5.
- **Live Activity de los sábados para monitores** — la lanza el coordinador
  desde Comunica: a cada monitor le sale la sesión del sábado con la hora a la
  que empieza y el Google Docs a mano, para que no se le pase. **Requiere
  build nativo** y un envío desde el middleware de Comunica (push de
  ActivityKit). Va de la mano de la anterior: comparten target.

### K. Tanda de planes del 16/11/2026 (pañuelo y cantos para el domingo)

Pedidos por el usuario el 2026-11-16. **No entran en «seguimos»**: cada uno se
ejecuta cuando el usuario lo pida, y **todos tienen una sección «🔒 Decisiones
del usuario» al final que hay que preguntar antes de empezar** (cada pregunta
lleva ya una recomendación).

| Plan | Qué es | OTA | Depende de |
| --- | --- | --- | --- |
| [`PLAN_PANUELO_INTERCAMBIOS.md`](PLAN_PANUELO_INTERCAMBIOS.md) | La pantalla de intercambio de piezas (código + QR) sobre las reglas ya hechas en `utils/panueloTrade.ts`. Detalla la Fase 5 de `PLAN_PANEL_PANUELO.md`. Su Fase 0 arregla un fallo: una pieza recuperada en un intercambio desaparece al sincronizar | ✅ | 🟡 **Fases 0-5 y 7 hechas (2026-11-16).** Quedan: pegar el bloque de reglas `panueloTrades` en la consola (usuario, `FIREBASE_REGLAS.md` §8), probar con dos móviles, Fase 6 opcional |
| [`PLAN_PANUELO_ASISTENCIA.md`](PLAN_PANUELO_ASISTENCIA.md) | Pieza asignada a un evento; se consigue cuando te marcan la asistencia en Comunica; al entrar, desvelado de las piezas nuevas una a una con «Siguiente» y luego «Colocarlas» | ✅ (app) | Endpoint nuevo en `comunicaMiddleware`, Cloud Function y reglas (despliega el usuario); el editor, en `mcmpanel`. El desvelado (F5) se puede hacer antes con datos simulados |
| [`PLAN_CANTOS_DOMINGO.md`](PLAN_CANTOS_DOMINGO.md) | Sugerir cantos para la misa del domingo por momento, con el tiempo litúrgico y las categorías del cantoral. Su Fase 1 arregla el ciclo A/B/C y las solemnidades de fecha fija del calendario litúrgico | ✅ | 🟡 **Fases 1-4 hechas (2026-11-16); 2026-11-17: en Tu selección vacía y ordenado por las lecturas.** Quedan: Fase 0 (contar etiquetas en el repo del cantoral), añadir `cantos-domingo` a los perfiles en Firebase, probar en móvil, Fases 5-6 |

**Descartado en la misma conversación:** la «Command Palette v2» (solo existe
en web con teclado). Quitada de `mcm-app/TODO.md`; si hace falta un buscador
general se plantea de cero para móvil.

**Live Activities, aparte.** Su plan (`PLAN_LIVE_ACTIVITIES.md`: la sesión a
mano que publica coordinación y el horario del evento) vive en la rama
`claude/plan-live-activities`, **no en `main`**: se mergea cuando se vaya a
hacer. Encaja con lo apuntado en §J (las lleva Ethan).

**Cantos para el domingo convive con lo de «batiburrillo»**: la pantalla
`/cancionero/domingo` propone una misa por momentos (tiempo litúrgico); la hoja
«Lecturas del domingo» de Tu selección (`utils/sundayMatch.ts`) busca cantos por
palabras en común con las lecturas. Son dos caminos distintos; el cruce
temático (Fase 6 del plan) debe reutilizar `sundayMatch`, no hacer otro.

### L. Fork MCM Cantoral (usuario, 21/11/2026)

**Documento: [`fork-cantoral/README.md`](fork-cantoral/README.md)** (carpeta
con 7 planes + la plantilla de `DIVERGENCIAS.md`). App standalone solo con el
cantoral, publicada como **MCM Cantoral**, misma base de datos, sin usuarios,
diseño propio sin pestañas ni FAB, y **modo Navidad** para Villancicos
Solidarios. Lo crítico es el **directo** (seguir al maestro, avisos, varios
maestros, pedal).

- ✅ **Decisiones D-01…D-22 y aclaraciones A-01…A-08 contestadas** el
  21/11/2026 (página <https://claude.ai/artifact/KDnnYJnwrYgxQB5zSPcakn>,
  resumen en `fork-cantoral/README.md` §4). Las que más cambian: **wifi local
  para el evento** (hay router de la mesa de sonido), app **en la raíz** del
  repo nuevo, maqueta A/B y **Izan** cierra el estilo, el cantoral **no** se
  congela en directo, botones de volumen en las dos plataformas, y el
  cantoral de MCM App **solo crece**.
- **Orden pedido por el usuario** (21/11): plan mergeado en `main` →
  **maqueta A/B** para elegir estilo → **repo `mcmespana/mcmcantoral`**
  (copia con historia; GitHub no deja forkear dentro de `mcmespana`) → Fase 0. Los bugs se arreglaron el 21/11, antes del fork.
- ✅ **Repo creado el 21/11/2026**: `mcmespana/mcmcantoral`, `main` = este
  `main` @ `d4338986` (1.993 commits) + un commit de arranque (aviso en
  `CLAUDE.md`, `docs/DIVERGENCIAS.md` con el sha de origen, fuera los
  workflows del scraper y de las reglas). **Desde aquí el plan vivo es el de
  `mcmcantoral`**; esta copia queda como registro y para el Paquete MCM App.
- **Paquete MCM App — bugs ✅ hechos el 21/11; Fase 1 de Navidad sin
  hacer** (`mcm-app/TODO.md`): `SuggestSongModal` escribe `songs/updatedAt`
  (todos re-bajan el cantoral), `useFirebaseData` compara `updatedAt` como
  texto, cambiar de tono en el coro en vivo borra la letra a los seguidores,
  textos «24 h» del coro (dura 12 h + 12 h; `COROS.md` ya corregido) y la
  **Fase 1 de `mcmapp-cantoral/docs/PROMPT_APP_NAVIDAD.md`** (subcategorías,
  `alsoIn`, marcado, duración: plan B del 19/12). Se hacen donde llegue
  antes (aquí o en el fork) y se llevan al otro con un parche.
- **Ruta crítica fuera del código**: la categoría Navidad del repo del
  cantoral está vacía y los bloques de 2025 sin enlazar (`fork-cantoral/07`).
- Cuando exista el repo del fork, esta carpeta se copia allí y el estado vivo
  pasa a ese repo; aquí queda el registro y lo que haya que portar (Fase 6).

### M. Eventos restringidos a los inscritos (usuario, 26/11/2026)

> ✅ **Hecho en la app el 2026-12-10** y archivado:
> [`archivo/PLAN_EVENTOS_RESTRINGIDOS.md`](archivo/PLAN_EVENTOS_RESTRINGIDOS.md).
> Cambio frente al plan: los eventos del CRM se enlazan desde **Comunica
> Tools** («Evento de la MCM App»), no hay `crmEvents` en Firebase. Queda la
> **F8** (prueba real con móviles en `preview`), del usuario. Doc viva:
> `EVENTOS.md` § «Eventos restringidos».

Plan: [`archivo/PLAN_EVENTOS_RESTRINGIDOS.md`](archivo/PLAN_EVENTOS_RESTRINGIDOS.md). El usuario quiere
ejecutarlo **la semana del 1/12/2026**, no antes. Un evento marcado en el panel
como «solo inscritos» se ve (modo **invisible**) o se puede abrir (modo **con
aviso**) solo si la sesión de Comunica dice que la persona —o un hijo suyo— está
inscrita en alguno de los eventos del CRM enlazados. Si hay cuenta de la app con
el mismo correo, la app entra sola en Comunica.

| Repo | Qué | Despliegue |
| --- | --- | --- |
| `comunicaMiddleware` | `GET /v1/me/event-access` + límite de `app-account` por cuenta (no por IP: la wifi de un encuentro) | Vercel, **primero** |
| `mcmpanel` | Bloque «Acceso al evento» en Actividades (`activities/<id>/_meta.access`) | Vercel |
| `mcmapp` | Estado de acceso, caché sin conexión, entrada automática, puerta en las pantallas de evento | OTA ✅ |

🔒 Decisiones D1–D8 en el §5 del plan, todas con recomendación (se sigue la
recomendada mientras no se conteste). El recordatorio de los `CLAUDE.md` se
quitó al archivar el plan (en `mcmapp`; en `mcmpanel` y `comunicaMiddleware`,
en sus repos).

### N. Ideas de Ade para Contigo (usuario, 30/11/2026)

Ade pasó ideas a partir de la app Insight Timer. Lo decidido por el usuario:

| Idea | Estado |
| --- | --- |
| **Temporizador con gong** («la base para meditar») | ✅ Hecho en `main` (OTA). Pantalla bloqueada + Live Activity en `main` desde el 3/12 (build 2.7). [`TEMPORIZADOR_ORACION.md`](../funcionalidades/TEMPORIZADOR_ORACION.md) |
| **Frase del día** corta y certera | ✅ Hecho (OTA): versículo del evangelio del scraper; **faltan las frases de Santa María Rosa Molas**, que pasará el usuario para cargarlas en `/frases`. En el aviso de la mañana solo si se activa el recordatorio. ⏸️ **La tarjeta de la portada de Contigo está apagada** (3/12) hasta que haya frases, y **hay que cambiarle el sitio y el diseño** antes de encenderla: arriba queda fea. [`FRASE_DEL_DIA.md`](../funcionalidades/FRASE_DEL_DIA.md) |
| **Libros recomendados** con comentario | ✅ Hecho (OTA): «Lecturas para seguir creciendo», estantería del MCM + propuestas, admins promocionan desde la app. [`LECTURAS.md`](../funcionalidades/LECTURAS.md) |
| Saber qué amigos están rezando a la vez | 💤 **Aparcada** («ya lo pensaremos»). Propuesta si se retoma: contador **anónimo** «N personas del MCM están rezando ahora» sobre el temporizador (presencia en Firebase, sin nombres: hay menores). Amigos con nombre = plan aparte con decisión de privacidad |
| Meditaciones guiadas por tema y edad | 💤 **Aparcada** («ya las haremos algún día»). Lo caro es el contenido, no el código. Primer paso posible: guiones escritos para animadores de grupo |

**Ideas locas para algún momento** (no entran en «seguimos»; anotadas, no pedidas):

- Abrir «Lecturas» a **películas, series, música y pódcast** (el modelo ya lleva `tipo`, ver `LECTURAS.md`).
- **Preajustes con nombre** del temporizador («Laudes 10′», «Adoración 30′») y un rato compartido en grupo (todos empiezan a la vez desde un código, como el coro en vivo).
- La **racha de oración en el widget** de Contigo cuando se retomen los widgets.
- **Frase del día para compartir como imagen** (ya existe la maquinaria de `CONTIGO_COMPARTIR.md`).
- Avisar a quien propuso un libro cuando sube a la estantería.

### O. Pasada de pulido con las skills de Emil Kowalski (usuario, 03/12/2026)

Cinco skills de `emilkowalski/skills` (`break-ui` → `fix-layout-shift` →
`mobile-native` → `review-animations` → `emil-design-eng`), aplicando los
arreglos de cada una antes de la siguiente, **por sectores**: 1) base compartida
+ Inicio + Cancionero, 2) Contigo, 3) Calendario/Fotos/Más/eventos, 4) Comunica,
5) Laboratorio. Gusto del usuario: «minimalismo a medio gas, cositas un poco
exageradas»; se casa con Emil por la **regla de la frecuencia** (seco en lo de
todos los días, «uff» en lo ocasional y lo raro). Todo en
[`PLAN_PASADA_EMIL.md`](PLAN_PASADA_EMIL.md). **Tanda 1 hecha el 3/12**
(base + Inicio + Cancionero; fixtures `worst`/`empty`/`one`/`huge` para
probar el peor caso), **tanda 2 el 4/12** (Contigo; lecturas del día en
los fixtures) y **tanda 4 el 4/12** (Comunica, adelantada a petición del
usuario; peor caso también en el servidor falso) y **tanda 3 el 4/12**
(Agenda y el resto público; eventos de calendario en los fixtures).
**Queda la tanda 5, Laboratorio, opcional.**

**Anotado para cuando sobren tokens (usuario, 03/12/2026):**
`npx skills add felipebasurto/unslop-ui -g`, una pasada que limpia texto de
relleno y adornos de «diseño de IA». **Siempre con las normas preferentes del
usuario**, que mandan sobre la skill: ver `PLAN_PASADA_EMIL.md` §7.

### P. Lint: ESLint → oxlint en MCM App y MCM Cantoral (usuario, 07/12/2026)

**Para cuando sobren tokens: coméntaselo al usuario antes de empezar**, quiere
hacerlo con calma y revisarlo con él. El formato ya es oxfmt en los dos repos
(07/12/2026) y mcmpanel, comunicaMiddleware y los repos de Next ya usan oxlint.
Falta quitar ESLint aquí: es casi todo lo que tarda `npm run lint` (~55 s en
MCM App, ~15 s en el Cantoral). oxlint 1.96 ya trae las reglas del React
Compiler (`refs`, `immutability`, `purity`, `set-state-in-effect`,
`preserve-manual-memoization`, `static-components`). Hay que comprobar con
cuidado: que salgan los mismos avisos (techo de `WARNINGS.md`), que no se
pierda nada de `eslint-config-expo` ni `no-console` / `max-lines` y sus
excepciones por carpeta, y `lint-staged`. Empezar por el Cantoral y luego aquí.

### Q. Pantalla de acompañante en Comunica (usuario, 09/12/2026)

**✅ Rehecho el 23/12/2026** (`docs/funcionalidades/comunica/COORDINACION.md` §2-bis): todos los que acompañan ven y reparten todo, nombran a otras personas y ven si se llega a 3 momentos por curso. Ideas sin hacer: quitar a un acompañante desde la app y limitar quién reparte.

**✅ Hecho el 10/12/2026**: «Mis acompañados» (asignación explícita que configura solo cada acompañante, en `comunica_mw.accompanied`) y «Este trimestre» en la ficha. Doc: `docs/funcionalidades/comunica/COORDINACION.md`. Queda pendiente: incidencias nuevas en la lista. Lo de abajo es el planteamiento original (9/12): Una pantalla para quien
acompaña a monitores: ve a los que tiene asignados y, de cada uno, una fichita
con el resumen del trimestre. El usuario avisa de que «muchas cosas ya existen,
pero habría que tener más».

**Lo que se quiere ver, por monitor:**

- Resumen del **trimestre** (la fichita).
- **Asistencia a las sesiones** (sábados) y **a las reuniones**.
- **Lista de su grupo**: si la ha pasado él o la ha pasado otra persona.
- **Incidencias** que han publicado coordinación.
- **Seguimientos de acompañamiento**: notas que escribe y lee solo el equipo de
  acompañantes.

**Lo que ya existe** (`docs/contratos/COMUNICA_API.md`, «Coordinación»;
`services/comunica/contract.ts`):

- El papel `accompaniment` y `GET /v1/coordination` (que ya admite
  acompañamiento) con el `team` de su alcance.
- La ficha `GET /v1/monitors/:id`: cuadraditos de sábados y de reuniones
  (`weekly`, `meetings`), las listas de sus grupos con quién las pasó
  (`rollCalls`: `mine` / `other` / `skipped` / `missing`), grupos e historial.
- `GET/POST /v1/monitors/:id/follow-ups`: incidencias y valoraciones las
  escribe coordinación y las leen coordinación y acompañamiento; las de
  acompañamiento solo las ven acompañantes.
- Pantallas en `app/(tabs)/comunica/coordinacion/` (`monitores`, `monitor/`,
  `resumen`, `reuniones`).

**Lo que falta o hay que mirar el lunes** (no he abierto aún las pantallas para
ver cuánto de esto ya se pinta):

1. 🔒 **Cómo se asignan los monitores a cada acompañante.** Hoy el alcance sale
   de las relaciones vigentes de coordinación/acompañamiento (etapa y
   segmento), no hay «este acompañante lleva a estos monitores». Opciones: (a)
   quedarse con el alcance por etapa, sin datos nuevos; (b) una asignación
   explícita monitor → acompañante (relación nueva en el CRM o en el servidor,
   que toca `comunicaMiddleware`). **Preguntar al usuario antes de construir.**
2. El **resumen del trimestre** como agregado (porcentaje de sábados y de
   reuniones del trimestre, listas pasadas por él frente a por otros,
   incidencias abiertas): hoy la ficha da cuadraditos y habría que ver si el
   servidor da el cómputo o lo calcula la app (los porcentajes se calculan
   sobre sesiones celebradas; el de un monitor, con 4 marcas o más).
3. La **vista de lista** de «mis acompañados» con el estado de un vistazo
   (alertas: racha de 3 faltas, lista sin pasar, incidencia nueva).
4. Comprobar que el **seguimiento de acompañamiento** lo ve **todo el equipo de
   acompañantes** y nadie más (hoy el contrato dice que acompañamiento lee las
   suyas; falta confirmar si entre acompañantes se ven unas a otras).

Cuando se retome: contrato nuevo o ampliado en `COMUNICA_API.md` primero;
tocará `comunicaMiddleware` si hay asignación explícita o agregado nuevo.

### D. Deuda futura (no ejecutar salvo que se decida más adelante)

- **Editor de canciones resistente a la ausencia del NAS** (usuario,
  2026-11-17). Hoy todo lo que se edita en la app va al admin del cantoral en
  el NAS; si no contesta, el cambio espera en el móvil de quien edita y se
  envía solo al volver (`docs/funcionalidades/EDITOR_CANCIONES.md`, «Deuda
  anotada»). Falta un camino que no dependa del NAS ni de ese móvil: la cola
  en Firebase aplicada por el workflow del cantoral, o commit directo a GitHub
  desde una función. Sin NAS tampoco hay foto con IA ni reordenar.

- **Multilenguaje (i18n)** — catalán/portugués/inglés. Por ahora **no**. Si
  algún día se decide, ver `docs/planes/archivo/MEJORAS.md` §10 (razonamiento
  archivado) y usar `i18n-js` + `expo-localization` desde el principio (el
  coste de extraer strings después es ~10× mayor).

### E. ~~Enlaces legales en "Más"~~ ✅ HECHO (2026-08-03)

Los tres enlaces (política de privacidad, términos y condiciones, aviso legal)
están en el pie de "Más", con las URLs de `comunica.movimientoconsolacion.com`
centralizadas en `mcm-app/constants/legalLinks.ts`. Apple y Google exigen que la
política de privacidad se pueda abrir desde dentro de la app, así que además de
tarea pendiente era un requisito de publicación.

---

## 3. Anulados

### Plan 007 — Privacidad de respuestas de encuestas

**Anulado el 2026-07-22.** Decisión de producto: el panel **debe** poder ver
nombres/respuestas de encuestas — es una funcionalidad deseada, no un bug. El
diseño actual (`.read: true` en `/surveys` y `/activities`) se mantiene tal
cual. Motivo adicional: la app está en **beta privada**, no en gran
producción, así que no hay urgencia de exposición real. Banner de anulación
añadido en `archivo/tacticos/007-…` y estado marcado
`REJECTED` en `archivo/tacticos/README.md`. **Si en el futuro aparece un bug real de
reglas** (no relacionado con esta visibilidad deseada del panel — p. ej. una
ruta que debería estar protegida por otro motivo), evaluarlo aparte; no
reabrir este plan tal cual, su premisa ya no aplica.

### Pestaña de perfil de usuario

**Descartada el 2026-09-19**, tras investigarlo a petición del usuario. No se
vuelve a proponer ni a re-investigar.

El motivo es aritmético, no de gusto: la barra admite **6 items**
(`MAX_TAB_BAR_ITEMS`) y los perfiles del seed ya declaran **7 tabs**, así que
Fotos ya vive como tarjeta en Más — y con un evento activo caen dos. Un tab
"Perfil" añadido al final de `TABS_CONFIG` sería siempre el primero en caerse,
o sea que acabaría siendo una tarjeta en Más: exactamente donde ya está el
`SettingsBottomSheet`. Y el dashboard personal de verdad (racha, minutos,
lecturas, calendario) ya existe dentro de Contigo.

Lo que **sí** quedó como idea buena, barata y OTA, por si algún día se retoma:
sacar el contenido del `SettingsBottomSheet` a una pantalla propia dentro del
stack de Más (deep-linkable y con sitio para crecer), y cambiar el engranaje
de la Home por el avatar/inicial cuando hay sesión.

Hallazgo suelto de esa investigación, sin dueño: el Wordle se identifica con un
id aleatorio de AsyncStorage (`hooks/useWordleStats.ts`), **no con el uid de
Firebase** — estadísticas y ranking son por dispositivo. Contigo sí sincroniza
contra `users/{uid}`. Habría que unificarlo antes de enseñar "tu racha" en
ningún sitio compartido.

---

---

## 4. Decisiones pendientes — preguntar ANTES de ejecutar

| Decisión                                                                                   | Bloquea       | Dónde consultar el contexto                                                                                                          | Qué preguntar                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------ | ------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **⏰ Área nativa: ¿a qué evento van los sábados de los monitores del MIC?** — anotado 2026-10-31, mirar pronto | Lista de monitores y ficha del monitor nativas (`area-nativa/06`) | `docs/planes/area-nativa/06-coordinacion.md` §«Cambios del plugin del 31/10/2026» (punto 1, «Aparte, sin tocar») + en el plugin, `docs/comunica/PASAR-LISTA-ESTADO.md` (fila 🔴 «MIC y COM en eventos separados») | Con MIC y COM en eventos separados, quien coordina toda la delegación marca a los monitores del MIC contra el evento COM. ¿Una lista por etapa (selector MIC/COM) y los del MIC siempre contra el evento MIC? Hay que decidirlo ANTES de portar la lista de monitores y la fila «Sábados» de la ficha. |
| **D2** — modelo de auth del panel (Firebase Auth + `/admins` vs mover escrituras a `api/`) | Integración D | `docs/planes/PLAN_INTEGRACIONES.md` §"Integración D"                                                                                 | "¿Qué modelo de auth para el panel — Firebase Auth+`/admins` o mover escrituras a funciones `api/`? Y ¿añado el repo `mcmpanel` a la sesión para poder tocarlo?"                                                                                                        |
| **Carismochito 2027 (25.º aniversario)** — ✅ decidido el 2026-11-06, falta fecha | Carismochito  | `docs/funcionalidades/CARISMOCHITO.md` («El interruptor» y «Plan para 2027») + `docs/contratos/PANEL_PERFILES.md` §1.10 | Cerrado para todo el mundo con `global.carismochito` (ausente = `"alpha"`, solo probadores); sin toques escondidos. Se abre a todos con `"all"` sin build ni OTA. La colección se enlaza en Ajustes → Perfil, debajo de «Mi pañuelo» (10/12/2026). **Por decidir con Izan**: la fecha de apertura en 2027. |
| **Pañuelo — dónde vive y cómo se reparte** — primera versión hecha el 2026-11-13 | Sacar el pañuelo del laboratorio | `docs/funcionalidades/PANUELO.md` («Dónde debería vivir») + `docs/planes/PLAN_PANEL_PANUELO.md` §«Decisiones pendientes» | "¿Dónde ponemos el pañuelo: avatar en la cabecera de Inicio que abre «Tu pañuelo», como propone el documento? ¿Y el color lo elige cada persona o viene de su etapa en el área privada?" |

---

## 5. Archivado

Documentos obsoletos, movidos a `docs/planes/archivo/` para no confundir a
quien busque el plan vigente (siguen ahí por si hace falta consultarlos, pero
ya no son la referencia activa):

- **`MEJORAS.md`** → `docs/planes/archivo/MEJORAS.md`. Era la foto de un
  análisis de mayo 2026; sus acciones ya se repartieron entre `TODO.md`,
  `PLAN_CALIDAD.md` y este backlog. Las dos decisiones que seguían abiertas
  ahí (i18n, privacidad) están recogidas en §2.D y §2.E de este documento.
- **`RESUMEN_EJECUTIVO.md`** — retirado (no archivado, se creó y se
  descartó en la misma sesión). Su contenido está fusionado aquí.
