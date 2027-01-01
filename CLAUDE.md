# CLAUDE.md — MCM App Monorepo

> Archivo de orientación para agentes IA. El código de la app está en `mcm-app/`.

## Estructura del repositorio

```
/                           ← Raíz del monorepo
├── design.md               🎨 Guía de diseño PRESCRIPTIVA para agentes — léela antes de tocar UI
├── mcm-app/                ← App principal (Expo/React Native) — LEE mcm-app/CLAUDE.md
│   ├── CLAUDE.md           Referencia técnica completa (arquitectura, convenciones, Firebase)
│   ├── TODO.md             Tareas pendientes de mantenimiento y mejora
│   ├── CHANGELOG.md        Registro de cambios
│   └── firebase-seed/      JSONs de seed/plantilla para Firebase (perfiles, encuestas, eventos)
├── docs/                   ← Documentación del monorepo — ÍNDICE en docs/README.md
│   ├── funcionalidades/    Notificaciones push, eventos, encuestas, arreglos y etiquetas del cantoral
│   ├── contratos/          Contratos de datos App ↔ MCM Panel (notificaciones, encuestas, perfiles)
│   ├── planes/             BACKLOG.md (★ orden de ejecución) + README.md (★★ qué plan está VIVO y cuál HECHO)
│   │   └── archivo/        🗄️ Planes YA EJECUTADOS o anulados — NO se re-ejecutan
│   ├── desarrollo/         Sistema de diseño, tabs, OTA (preview → production, rollback), build de tienda y WARNINGS.md
│   └── SEGURIDAD.md        Reglas Firebase RTDB y gestión de credenciales
├── scraper-lecturas/       ← Scraper Python de lecturas litúrgicas (corre vía GitHub Action)
├── portadas-albumes/       ← Portadas de álbumes: las URLs de Firebase apuntan aquí — NO borrar
├── medallas-3d/            ← Modelos .glb de las medallas (y thumbs/ para el pañuelo); la app los descarga vía jsDelivr — NO borrar
├── piezas-3d/              ← Modelos .glb de chapas, pin y troncho reales (ficha en piezas.json, generador en _fuente/) — NO borrar
├── .claude/skills/         ← Skills de Emil Kowalski, invocables con /nombre (README.md dentro)
├── .agents/skills/         ← Otras skills de UI para agentes (lockfile: skills-lock.json)
├── _para-borrar/           ← Cuarentena de ficheros dudosos; su README dice qué es cada uno
└── README.md               ← Guía rápida para humanos (setup, builds, releases)
```

## Reglas para agentes

1. **Trabaja siempre desde `mcm-app/`** para cualquier cambio de código de la app
2. **Lee `mcm-app/CLAUDE.md`** antes de hacer cualquier cambio — contiene la arquitectura, convenciones y referencia técnica completa
3. **Consulta `docs/README.md`** para localizar la documentación de funcionalidades (notificaciones, eventos, encuestas), contratos con el panel y planes técnicos
4. **Documenta cambios importantes en `mcm-app/CHANGELOG.md`** — entrada nueva arriba del todo, con **fecha Y hora** (`## YYYY-MM-DD HH:MM — Título`). NO documentes cambios cosméticos (colores, padding, etc.), SÍ documenta: nuevas pantallas, cambios de navegación, cambios de lógica de datos, cambios en perfiles/visibilidad, nuevas dependencias, cambios en Firebase
5. **Consulta `mcm-app/TODO.md`** para ver la lista de tareas pendientes de mantenimiento y mejora
6. **No toques archivos `.env.local`** — contienen credenciales de Firebase
7. **Que algo NO sea OTA no es un motivo para no hacerlo, ni un riesgo a debatir.** El usuario decide cuándo le viene mal esperar al siguiente build nativo. Si un cambio lleva código nativo: añade `[skip-ota]` al commit y cierra la respuesta con UNA línea al final, sin dramatizar ni repetirlo en el cuerpo del texto:
   - `OTA: ❌ — requiere build nativo (paquetes: [lista]). Commit con [skip-ota].`
   - `OTA: ✅ — solo JS.`
     (detalles del workflow en OTA de `mcm-app/CLAUDE.md`; flujo preview → production y rollback en `docs/desarrollo/OTA.md`)
7b. **Ritmo de ramas (decisión del usuario, 2026-11-07):** se trabaja y se sube a `main`; lo que hay que probar va a `preview` y reposa; `production` se mueve **por tandas**, solo cuando el usuario lo pide (cada OTA de producción le enseña a todo el mundo la pantalla de actualizar). **Al cerrar cada tarea, di cuántos cambios hay en `preview` pendientes de `production` y recomienda «ya las puedes pasar» o «aguanta».** Detalle en `docs/desarrollo/OTA.md` («Norma de ritmo»).
8. **Sin acceso a Firebase, usa `mcm-app/firebase-seed/`** como referencia de la estructura real de los nodos (perfiles, encuestas, eventos como el Jubileo 2025) para construir JSONs nuevos
9. **Antes de retomar o priorizar cualquier plan/tarea de fondo, lee `docs/planes/BACKLOG.md` ENTERO** — es la fuente única de verdad del orden de ejecución, qué está bloqueado por una decisión pendiente del usuario, y el protocolo de trabajo (qué hacer cuando dicen "seguimos" o "me sobran tokens"). No priorices desde cero ni mires un solo `PLAN_*.md` suelto sin pasar antes por ahí.
10. **Un plan dentro de `docs/planes/archivo/` está HECHO o ANULADO: NO lo re-ejecutes.** El índice de qué sigue vivo es `docs/planes/README.md`. Al terminar un plan, muévelo a `archivo/` **en el mismo commit** que cierra el trabajo — dejarlo en su sitio con una cabecera de "✅ hecho" no basta, ya provocó que dos sesiones ejecutaran los mismos 15 planes en paralelo.
11. **Antes de "arreglar los warnings" del linter, lee `docs/desarrollo/WARNINGS.md`** — los que quedan están clasificados y justificados uno a uno (la cifra vigente y el techo están en ese documento); casi todos son falsos positivos de Reanimated o del patrón de "ref al último callback". Lo que sí se pide es no añadir warnings NUEVOS.
12. **Antes de tocar interfaz, lee [`design.md`](design.md)** (raíz del
    monorepo). Es la guía **prescriptiva** de diseño para agentes: criterio,
    orden de prioridad cuando dos requisitos chocan, los tres territorios
    visuales, antipatrones que no se envían y la API aprobada de componentes.
    `docs/desarrollo/DESIGN.md` sigue siendo el **inventario** de valores, y
    los tokens del código (`mcm-app/constants/*.ts`) mandan sobre ambos. Las
    incoherencias de diseño ya detectadas, con su destino decidido, están en
    `docs/planes/PLAN_DISENO.md` — no las arregles de paso: anótalas ahí.
    Las skills de diseño (`impeccable` y `make-interfaces-feel-better` en
    `.agents/skills/`; las de Emil Kowalski —`animate-expo`, `break-ui`,
    `improve-animations`, `find-me-a-prompt`…— en `.claude/skills/`, con su
    README; cómo se usan aquí, en `docs/planes/PLAN_PASADA_EMIL.md` §1-3) son
    **asesoras**: si una choca con `design.md` o con los tokens, mandan
    `design.md` y los tokens. Muchas piensan en web (CSS, Tailwind, hover):
    traduce la idea a React Native, no copies el código.
13. **Los archivos gigantes se quedan gigantes** (decisión del usuario, 2026-08-15). No trocees por tamaño; trocea solo por testabilidad. Razonamiento en `docs/planes/PLAN_CALIDAD.md` §0.

## Comandos rápidos (desde mcm-app/)

```bash
npm start              # Servidor de desarrollo
npm run web            # Versión web
npm run lint           # ESLint
npm run format         # oxfmt (.oxfmtrc.json; sustituye a Prettier)
npm test               # Jest
npx tsc --noEmit       # Typecheck
```

### Builds EAS

**NUNCA uses `npx eas-cli build` directamente** — usa los scripts npm que limpian symlinks de Claude Code:

```bash
npm run eas:build:ios -- --profile development      # iOS para dispositivo
npm run eas:build:ios -- --profile production       # iOS para App Store
npm run eas:build:android -- --profile development  # Android para dispositivo
npm run eas:build:android -- --profile production   # Android para Play Store
```

## Documentación por tema

| Tema                                                                     | Documento                                                                    |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| **🎨 Reglas de diseño para agentes (★ antes de tocar UI)**               | **`design.md`** (raíz) — inventario en `docs/desarrollo/DESIGN.md`           |
| Incoherencias de diseño pendientes de unificar                           | `docs/planes/PLAN_DISENO.md`                                                 |
| Diseño del área nativa de Comunica: piezas y reglas aprendidas           | `docs/desarrollo/AREA_NATIVA_DISENO.md`                                      |
| Notificaciones push (sistema completo)                                   | `docs/funcionalidades/NOTIFICACIONES.md`                                     |
| Inicio de sesión (Google/Apple) y huellas SHA-1 de Android               | `docs/funcionalidades/LOGIN.md`                                              |
| Modo tester: canal `preview` de EAS Update (Laboratorio Alpha)           | `docs/funcionalidades/CANAL_PREVIEW.md`                                      |
| Enlaces de una canción (Spotify, partituras, webs)                       | `docs/funcionalidades/ENLACES_CANCION.md`                                    |
| Reglas de Firebase RTDB: desplegarlas con un botón y volver atrás        | `docs/desarrollo/FIREBASE_REGLAS.md`                                         |
| **OTA: `main` → `preview` → `production`, cuándo no empujar y rollback** | `docs/desarrollo/OTA.md`                                                     |
| Contrato de notificaciones con el panel                                  | `docs/contratos/NOTIFICACIONES_CONTRATO.md`                                  |
| **Sentry**: qué llega (solo fallos reales), source maps de OTA, lentitud | `docs/desarrollo/SENTRY.md`                                                  |
| **Expo Observe**: arranque y crashes nativos en los móviles de la gente   | `docs/desarrollo/OBSERVE.md`                                                 |
| Eventos (Jubileo, encuentros, retiros…)                                  | `docs/funcionalidades/EVENTOS.md`                                            |
| **Compartiendo** (muro de reflexiones de un evento, historias)           | `docs/funcionalidades/COMPARTIENDO.md`                                       |
| Calendarios ICS y su precacheo (Cloud Function)                          | `docs/funcionalidades/CALENDARIOS.md`                                        |
| Modo Carismochito y la colección (escondida en el Laboratorio Alpha)     | `docs/funcionalidades/CARISMOCHITO.md`                                       |
| **Pañuelo virtual en 3D** (piezas, visor, intercambios; en el Laboratorio) | `docs/funcionalidades/PANUELO.md` + `docs/contratos/PANUELO_CONTRATO.md`     |
| Modelos 3D y caras de las chapas, pines y troncho de verdad             | `piezas-3d/README.md`                                                        |
| **Editor de canciones** (administradores; sustituye al panel secreto)     | `docs/funcionalidades/EDITOR_CANCIONES.md`                                   |
| Coros y playlists compartidas                                            | `docs/funcionalidades/COROS.md`                                              |
| Encuestas/evaluaciones                                                   | `docs/funcionalidades/ENCUESTAS.md` + `docs/contratos/ENCUESTAS_CONTRATO.md` |
| Sistema de perfiles (App ↔ Panel)                                        | `docs/contratos/PANEL_PERFILES.md`                                           |
| Seguridad y reglas Firebase                                              | `docs/SEGURIDAD.md`                                                          |
| Orden de ejecución de planes (★ leer primero)                            | `docs/planes/BACKLOG.md`                                                     |
| Qué plan está VIVO y cuál ya está HECHO (★★)                             | `docs/planes/README.md`                                                      |
| **"Me sobran créditos"** → subir cobertura de tests (receta paso a paso) | `docs/desarrollo/COBERTURA.md`                                               |
| Warnings del linter: cuáles quedan y por qué                             | `docs/desarrollo/WARNINGS.md`                                                |
| **Probar en iPhone/Android desde el Mac (y desde Claude)**               | `docs/desarrollo/PRUEBAS_EN_SIMULADOR.md`                                    |
| Cómo organizar código que solo edita una IA                              | `docs/planes/PLAN_CALIDAD.md` §0                                             |
| Plan de saneamiento de código                                            | `docs/planes/PLAN_CALIDAD.md`                                                |
| Etiquetas del cantoral (`{tags:}`)                                       | `docs/funcionalidades/ETIQUETAS.md`                                          |
| Sistema de diseño / tabs                                                 | `docs/desarrollo/DESIGN.md` + `docs/desarrollo/TABS_MAINTENANCE.md`          |
| Build de tienda de agosto 2026 (paso a paso)                             | `docs/desarrollo/BUILD_AGOSTO_2026.md`                                       |
| Capturas y creatividades de las tiendas (workflows iOS/Android, Maestro) | `docs/desarrollo/CAPTURAS_TIENDAS.md`                                        |
| Cómo se pinta una canción (hoja, cortes, vista compacta, admin igual)    | `docs/funcionalidades/HOJA_CANCION.md`                                       |
| Arreglos del cantoral (`{arr:}`)                                         | `docs/funcionalidades/ARREGLOS.md`                                           |
| Contigo: compartir como imagen, exportar y «Tu año»                     | `docs/funcionalidades/CONTIGO_COMPARTIR.md`                                  |
| Subrayado de lecturas (Contigo)                                          | `docs/funcionalidades/SUBRAYADO.md`                                          |
| Afinador de guitarra del cantoral                                        | `docs/funcionalidades/AFINADOR.md`                                           |
| «Cantos para el domingo» (misa propuesta según el día litúrgico)         | `docs/funcionalidades/CANTOS_DOMINGO.md`                                     |
| Recordatorios de Contigo (textos editables)                              | `docs/funcionalidades/RECORDATORIOS_CONTIGO.md`                              |
| **Comunica (área nativa): un documento por apartado** (★ antes de tocar `app/(tabs)/comunica/`) | `docs/funcionalidades/comunica/README.md` |
| **Sesión del sábado para monitores** (coordinación → monitores, Live Activity) | `docs/funcionalidades/SESION_MONITORES.md` |
| **Temporizador de oración** (gong sintetizado, Contigo)                 | `docs/funcionalidades/TEMPORIZADOR_ORACION.md`                               |
| Rueda de emociones después de rezar (Contigo)                           | `docs/funcionalidades/RUEDA_EMOCIONES.md`                                    |
| Frase del día de Contigo (evangelio / María Rosa Molas)                  | `docs/funcionalidades/FRASE_DEL_DIA.md`                                      |
| Lecturas para seguir creciendo (estantería de libros)                    | `docs/funcionalidades/LECTURAS.md`                                           |
