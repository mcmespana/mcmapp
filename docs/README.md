# Documentación — MCM App

> Índice de toda la documentación del monorepo. La documentación específica del
> código de la app vive junto a él, en [`mcm-app/`](../mcm-app/CLAUDE.md).

> 🎨 **¿Vas a tocar interfaz?** Empieza por [`design.md`](../design.md) (raíz
> del monorepo): es la guía **prescriptiva** de diseño para agentes — criterio,
> orden de prioridad, antipatrones y API aprobada de componentes.
> [`desarrollo/DESIGN.md`](desarrollo/DESIGN.md) es su complemento
> **descriptivo**: el inventario completo de valores.

## Funcionalidades

Cómo funciona cada sistema de la app, de principio a fin.

| Documento                                                            | Qué cubre                                                                                                                                                   |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [LOGIN.md](funcionalidades/LOGIN.md)                                 | Inicio de sesión con Google y Apple en iOS, Android y web: arquitectura, variables de entorno, **huellas SHA-1 de Android** y diagnóstico de errores        |
| [NOTIFICACIONES.md](funcionalidades/NOTIFICACIONES.md)               | Sistema de notificaciones push: cliente implementado, backend, plan de pruebas                                                                              |
| [comunica/](funcionalidades/comunica/README.md) | **Comunica (área privada nativa)**: un documento por apartado (acceso, pasar lista, grupos, coordinación y «Mis acompañados», eventos, inscripciones, pagos, documentos, gestor de evento…) |
| [EVENTOS.md](funcionalidades/EVENTOS.md)                             | Sistema de eventos (Jubileo, encuentros, retiros…): paths de Firebase y cómo añadir un evento nuevo                                                         |
| [COMPARTIENDO.md](funcionalidades/COMPARTIENDO.md) | El muro de reflexiones de un evento: tarjeta del hub, escenario, compositor a pantalla completa, historias, imagen para compartir y el fallo del «+» |
| [CALENDARIOS.md](funcionalidades/CALENDARIOS.md)                     | Calendarios ICS: por qué son lentos (medido), la Cloud Function que los precachea cada 2 h y el fallback                                                    |
| [ENCUESTAS.md](funcionalidades/ENCUESTAS.md)                         | Sistema de encuestas y evaluaciones (guía funcional)                                                                                                        |
| [COROS.md](funcionalidades/COROS.md)                                 | Coros, playlists compartidas y coro en vivo: `/choirs`, importar «la última», actualizar vs subir nueva, contraseña y caducidad de 24 h                     |
| [HOJA_CANCION.md](funcionalidades/HOJA_CANCION.md)                   | Cómo se pinta una canción: palabras, secciones, estribillos repetidos y `{chorus}`, cortes de línea por frase, vista compacta, columnas en iPad, onboarding |
| [ARREGLOS.md](funcionalidades/ARREGLOS.md)                           | Directiva `{arr:}` del cantoral (anotaciones de arreglos) + prompt del generador ChordPro                                                                   |
| [ETIQUETAS.md](funcionalidades/ETIQUETAS.md)                         | Etiquetas del cantoral: directiva `{tags:}`, catálogo `songs/tags`, botón del header, nube y pantalla `__TAG__:`                                            |
| [SUBRAYADO.md](funcionalidades/SUBRAYADO.md)                         | Subrayado de las lecturas de Contigo: rangos, componente de texto nativo y qué falta (build nativa) para el ítem "Subrayar" del menú del sistema            |
| [ENLACES_CANCION.md](funcionalidades/ENLACES_CANCION.md)             | Enlaces de una canción: `audioLinks` (suenan dentro de la app) frente a enlaces externos (Spotify, partituras, webs)                                        |
| [CANAL_PREVIEW.md](funcionalidades/CANAL_PREVIEW.md)                 | Modo tester ("Laboratorio Alpha"): cómo un dispositivo recibe los OTA de `preview` en vez de los de `production`, y cómo comprobarlo                        |
| [CARISMOCHITO.md](funcionalidades/CARISMOCHITO.md)                   | Modo Carismochito (agitar el móvil) y la caza de Carismochitos con su colección, escondida en el Laboratorio Alpha                                          |
| [PANUELO.md](funcionalidades/PANUELO.md) | El pañuelo virtual en 3D: piezas (chapas, pines, cintas, parches, medallas, pulseras), visor, canje por código, intercambios. En el Laboratorio Alpha |
| [AFINADOR.md](funcionalidades/AFINADOR.md)                           | Afinador de guitarra del cantoral: dónde está, cómo detecta la nota (pitchy + suavizado), permisos de micrófono y las dos trampas de web                    |
| [CANTOS_DOMINGO.md](funcionalidades/CANTOS_DOMINGO.md)               | «Cantos para el domingo»: día litúrgico (domingo N, ciclo, fiestas), motor de sugerencia con reglas duras, pantalla del cantoral y lo recordado por fecha |
| [RECORDATORIOS_CONTIGO.md](funcionalidades/RECORDATORIOS_CONTIGO.md) | Recordatorios de Contigo: qué se configura, dónde se editan los textos y cómo se programan los avisos locales                                               |
| [SESION_MONITORES.md](funcionalidades/SESION_MONITORES.md) | Sesión del sábado: coordinación la prepara (partes por grupos, documentos, horario) y les llega a los monitores con Live Activity; quién la ha leído |
| [TEMPORIZADOR_ORACION.md](funcionalidades/TEMPORIZADOR_ORACION.md) | Temporizador de oración de Contigo: duración, campanas sintetizadas (cuenco, gong, campana, cristal), fondos, apunte automático, aviso con el móvil bloqueado |
| [RUEDA_EMOCIONES.md](funcionalidades/RUEDA_EMOCIONES.md) | Rueda de emociones de Contigo («¿Qué te llevas de tu oración?»): vocabulario de Alma Serra en 3 niveles, buscador, hasta tres con principal, colores y compatibilidad con `prayerEmotion` |
| [FRASE_DEL_DIA.md](funcionalidades/FRASE_DEL_DIA.md) | Frase del día de Contigo: versículo del evangelio o frase de María Rosa Molas, el nodo `/frases` y el aviso de la mañana |
| [LECTURAS.md](funcionalidades/LECTURAS.md) | «Lecturas para seguir creciendo»: estantería del MCM y propuestas, quién puede qué, el nodo `/recursos` y cómo abrirlo a otros recursos |

## Contratos de datos (App ↔ MCM Panel)

Formatos acordados entre la app y el panel de administración (`mcmpanel`).
Si cambias uno de estos formatos, actualiza el contrato.

| Documento                                                          | Qué cubre                                                                                                            |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| [NOTIFICACIONES_CONTRATO.md](contratos/NOTIFICACIONES_CONTRATO.md) | Payload de notificaciones push: rutas, `actionButtons[]`, segmentación                                               |
| [ENCUESTAS_CONTRATO.md](contratos/ENCUESTAS_CONTRATO.md)           | Estructura de encuestas/evaluaciones en Firebase                                                                     |
| [PANEL_PERFILES.md](contratos/PANEL_PERFILES.md)                   | Sistema de perfiles: nodo `/profileConfig`, delegaciones, visibilidad                                                |
| [PANUELO_CONTRATO.md](contratos/PANUELO_CONTRATO.md) | Pañuelo virtual: catálogo de piezas (`/panuelo`), nodo de cada persona, hash de los códigos e intercambios |
| [COMUNICA_WEBVIEW.md](contratos/COMUNICA_WEBVIEW.md)               | Comunica embebido: `?app=1`, tema claro/oscuro (`?theme=` + cookie), zona segura, enlaces de acceso del correo       |
| [COMUNICA_API.md](contratos/COMUNICA_API.md)                       | Área privada nativa: contrato con `mcm-comunica-api` (rutas, errores, fechas, salud). Hoy lo sirve un servidor falso |

## Planes técnicos

> ★ **Empieza por [`BACKLOG.md`](planes/BACKLOG.md)** — es la fuente única de
> verdad del orden de ejecución de todos los planes, qué está bloqueado por
> una decisión pendiente,
> y el protocolo de trabajo ("seguimos", "me sobran tokens"). Consúltalo
> antes de priorizar nada.

> ★★ **Y para saber qué plan sigue VIVO y cuál está HECHO, mira
> [`planes/README.md`](planes/README.md).** Regla corta: **lo que está en
> `planes/archivo/` está hecho o anulado — no se re-ejecuta.**

**🟢 Vivos:**

| Documento                                                                 | Qué cubre                                                                                                                                                                            |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [BACKLOG.md](planes/BACKLOG.md)                                           | ★ Orden de ejecución, decisiones pendientes, protocolo de trabajo                                                                                                                    |
| [planes/README.md](planes/README.md)                                      | ★★ Índice de estado: qué plan está vivo, cuál archivado y cuál es futuro lejano                                                                                                      |
| [PLAN_UI_NATIVA.md](planes/PLAN_UI_NATIVA.md)                             | Unificación de UI y componentes nativos (headers, botones, inputs, color) — 🟡 ⏸️ En pausa (2026-09-24); Fase 1 ✅, Fase 2 ~80%                                                      |
| [fork-cantoral/](planes/fork-cantoral/README.md) | 📝 Plan del fork **MCM Cantoral** (app aparte solo con el cantoral; directo por wifi local y nube, offline, modo Navidad para Villancicos Solidarios). Decisiones contestadas; sin empezar |
| [PLAN_HOJA_CANCION.md](planes/PLAN_HOJA_CANCION.md)                       | Hoja de canción para músicos y cantantes — hecho y en `main` (hoja, modo atril, onboarding, admin fiel, PDF); queda el repaso de etiquetas, el mapa de la canción y el pedal en iPad |
| [PLAN_INTEGRACIONES.md](planes/PLAN_INTEGRACIONES.md)                     | Integraciones app ↔ panel ↔ cantoral — 🟡 solo queda la **Integración D** (reglas Firebase)                                                                                          |
| [PLAN_CALIDAD.md](planes/PLAN_CALIDAD.md)                                 | Saneamiento de código — 🟡 Fase 0 hecha; **Fase 1 descartada**. Su §0 explica cómo organizar código que solo edita una IA                                                            |
| [archivo/PLAN_CARISMOCHITO.md](planes/archivo/PLAN_CARISMOCHITO.md)       | ✅ Hecho (2026-09-26). Cómo funciona hoy: [funcionalidades/CARISMOCHITO.md](funcionalidades/CARISMOCHITO.md)                                                                         |
| [PLAN_PANEL_PANUELO.md](planes/PLAN_PANEL_PANUELO.md)                     | 🟡 Pañuelo virtual — la primera versión está hecha y en el Laboratorio Alpha (2026-11-13). Queda: probar en móvil, sacarlo del laboratorio, intercambios y el lado del Panel. Doc viva: [funcionalidades/PANUELO.md](funcionalidades/PANUELO.md) |
| [PLAN_DISENO.md](planes/PLAN_DISENO.md)                                   | ⏳ Unificación del diseño: incoherencias de tokens con evidencia + mejoras. Bolsa oportunista, tareas sueltas de un commit                                                           |
| [ANALISIS_AREA_PRIVADA_NATIVA.md](planes/ANALISIS_AREA_PRIVADA_NATIVA.md) | 🔬 Análisis: el área privada de Comunica en nativo con backend propio. Planes de la app en [planes/area-nativa/](planes/area-nativa/README.md)                                       |

**🔵 Futuro lejano** (no se tocan hasta que el usuario lo pida — decisión de 2026-08-15):

| Documento                                               | Qué cubre                                                                     |
| ------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [PLAN_WIDGET_CONTIGO.md](planes/PLAN_WIDGET_CONTIGO.md) | Widget nativo de hábitos diarios de Contigo                                   |

**🗄️ Archivados — HECHOS o ANULADOS, no re-ejecutar:**

| Documento                                                                         | Qué cubre                                                                                                      |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| [`planes/archivo/auditoria-2026-08/`](planes/archivo/auditoria-2026-08/README.md) | Los 15 planes de la auditoría `/improve` — **todos hechos** (#317 y #320)                                      |
| [`planes/archivo/tacticos/`](planes/archivo/tacticos/README.md)                   | Planes tácticos 001–008 — cerrados (el 007, anulado)                                                           |
| [archivo/PLAN_TAGS.md](planes/archivo/PLAN_TAGS.md)                               | Etiquetas del cantoral — ✅ completo (app + generador). Doc viva: [ETIQUETAS.md](funcionalidades/ETIQUETAS.md) |
| [archivo/PLAN_EVENTOS_RESTRINGIDOS.md](planes/archivo/PLAN_EVENTOS_RESTRINGIDOS.md) | Eventos solo para inscritos — ✅ hecho (2026-12-10). Doc viva: [EVENTOS.md](funcionalidades/EVENTOS.md) § «Eventos restringidos» |
| [archivo/MEJORAS.md](planes/archivo/MEJORAS.md)                                   | Análisis técnico de mayo 2026, ya repartido en otros documentos                                                |

Las tareas accionables derivadas de estos planes están en
[`mcm-app/TODO.md`](../mcm-app/TODO.md).

## Desarrollo

Referencia técnica sobre cómo está construida la app por dentro.

| Documento                                                     | Qué cubre                                                                                                                                                            |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [DESIGN.md](desarrollo/DESIGN.md)                             | Inventario del sistema de diseño (tokens, colores, tipografía, glass, componentes). Las **reglas** están en [`design.md`](../design.md)                              |
| [TABS_MAINTENANCE.md](desarrollo/TABS_MAINTENANCE.md)         | Tabs: tres implementaciones (iOS, Android, Web) y cómo mantenerlas                                                                                                   |
| [FIREBASE_REGLAS.md](desarrollo/FIREBASE_REGLAS.md)           | Reglas de la base de datos: desplegarlas con un botón, volver atrás y cómo se prueban                                                                                 |
| [BUILD_AGOSTO_2026.md](desarrollo/BUILD_AGOSTO_2026.md)       | ★ Paso a paso de la build de tienda: variables de Sentry, credenciales, pruebas                                                                                      |
| [COBERTURA.md](desarrollo/COBERTURA.md)                       | ★ Receta para subir la cobertura de tests. **Es LA tarea cuando el usuario dice "me sobran créditos"**                                                               |
| [SENTRY.md](desarrollo/SENTRY.md)                             | ★ Qué llega a Sentry y qué no (ruido), source maps de las OTA, lentitud del servidor en Logs y errores reales abiertos                                              |
| [OTA.md](desarrollo/OTA.md)                                   | ★ Flujo `main` → `preview` → `production`, cuándo NO empujar y cómo hacer rollback de una OTA mala                                                                   |
| [WARNINGS.md](desarrollo/WARNINGS.md)                         | Los warnings del linter que quedan (38 hoy): clasificados uno a uno y por qué cada grupo se queda. **Léelo antes de "arreglar warnings"**                            |
| [PRUEBAS_EN_SIMULADOR.md](desarrollo/PRUEBAS_EN_SIMULADOR.md) | Ver la app nativa en el simulador de iPhone y en el emulador de Android desde un Mac (y desde Claude): variables de marcador, builds, `adb`, trampas y limitaciones. |
| [AREA_NATIVA_DISENO.md](desarrollo/AREA_NATIVA_DISENO.md)     | Diseño del área nativa de Comunica: qué pieza usar y las reglas aprendidas mirando capturas                                                                          |
| [CAPTURAS_TIENDAS.md](desarrollo/CAPTURAS_TIENDAS.md)         | Capturas y creatividades de App Store y Google Play: workflows de iOS y Android, pasos de Maestro y estado (10/12/2026) |

## Seguridad

| Documento                    | Qué cubre                                                              |
| ---------------------------- | ---------------------------------------------------------------------- |
| [SEGURIDAD.md](SEGURIDAD.md) | Reglas de Firebase RTDB, despliegue de reglas, gestión de credenciales |

## Documentación dentro de `mcm-app/`

Documentos que viven junto al código por convención (las herramientas y los
agentes los buscan en el raíz del proyecto).

| Documento                                                     | Qué cubre                                                                                          |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [CLAUDE.md](../mcm-app/CLAUDE.md)                             | Referencia técnica completa de la app (arquitectura, convenciones, Firebase)                       |
| [AGENTS.md](../mcm-app/AGENTS.md)                             | Guía rápida de agentes IA (heroui-native, patrones)                                                |
| [CHANGELOG.md](../mcm-app/CHANGELOG.md)                       | Registro de cambios (desde mayo 2026; lo anterior en [CHANGELOG-ARCHIVO.md](CHANGELOG-ARCHIVO.md)) |
| [TODO.md](../mcm-app/TODO.md)                                 | Tareas pendientes de mantenimiento y mejora                                                        |
| [firebase-seed/README.md](../mcm-app/firebase-seed/README.md) | JSONs de ejemplo/seed para importar en Firebase RTDB                                               |

## Datos de referencia

- [`mcm-app/firebase-seed/`](../mcm-app/firebase-seed/) — JSONs que reflejan la estructura real de los nodos de Firebase (perfiles, encuestas, eventos como el Jubileo 2025 o la Visita del Papa). Útiles como plantilla para crear contenido nuevo sin acceso a Firebase.
