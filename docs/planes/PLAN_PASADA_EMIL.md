# PLAN_PASADA_EMIL — Pasada de pulido con las skills de Emil Kowalski

> **Estado (2026-12-04):** 🟡 en marcha. **Tandas 1, 2, 3 y 4 hechas** (3-4/12,
> commits `polish(tanda N): …`, PR #407; la 4 se adelantó a la 3 a petición
> del usuario). Queda la 5 (Laboratorio), opcional.
> Pedido por el usuario el 2026-12-03. El orden de tandas lo manda la tabla de
> §4; este plan está en la Bolsa oportunista (`BACKLOG.md` §2.O).

## 0. Qué es

Pasar cinco skills de [`emilkowalski/skills`](https://github.com/emilkowalski/skills),
**en este orden** y **aplicando los arreglos de cada una antes de empezar la
siguiente**:

1. `break-ui` — datos del peor caso realista (nombres larguísimos, 0 y 1
   elementos, 1.284 elementos, campos vacíos, tildes, emoji…).
2. `fix-layout-shift` — contenido que salta al cargar o tras tocar algo.
3. `mobile-native` — que la web/PWA se sienta instalada y que el toque nativo
   responda al apoyar el dedo.
4. `improve-animations review` — revisión dura del movimiento existente.
5. `emil-design-eng` — pulido final: pulsaciones, orígenes, muelles, detalles.

Las skills están en `.claude/skills/` (copias de verdad, no enlaces: EAS en
Windows ya falló por enlaces de skills, ver commit `c3576c5`) y se llaman con
`/break-ui`, `/improve-animations review`… Lista y cómo se actualizan:
[`.claude/skills/README.md`](../../.claude/skills/README.md); versión fijada en
`skills-lock.json`. Desde la 2.0 (25/12/2026), `review-animations` es
`improve-animations review`.

**Lo que NO es:** rediseño, cambio de territorio, colores nuevos, ni
trocear ficheros grandes (regla 13 del `CLAUDE.md` raíz).

## 1. Jerarquía: quién manda

1. `design.md` (raíz) y los tokens de `mcm-app/constants/*.ts`.
2. Los trinquetes: `__tests__/noLooseMotion.test.ts`,
   `noNewMagicNumbers.test.ts`, `designTokens.test.ts`, `noEdgeStripes.test.ts`,
   `comunica/territorio.test.ts`. **Su tope solo baja.**
3. El gusto del usuario (§2).
4. Las skills. Son **asesoras**, piensan en web (CSS, hover, Tailwind):
   se traduce la idea a React Native (§3), no se copia el código.

Si una recomendación de una skill choca con 1 o 2, no se aplica: va a la
lista «Choca con design.md» del informe (§6) para que el usuario decida.

## 2. El gusto del usuario (literal, 2026-12-03)

> «Me gusta el minimalismo a medio gas, me gustan las cositas un poco
> exageradas y las animaciones, así que digas uuffff qué guapo.»

Cómo se casa con Emil y con `design.md` — **la regla de la frecuencia**:

| Frecuencia del momento | Ejemplos en MCM | Trato |
| --- | --- | --- |
| **100+/día** | scroll, cambiar de pestaña, abrir una canción, teclear en el buscador, transportar acordes | Seco y rápido (`quick 150`). Sin adornos. Aquí sí se borra lo que sobre |
| **Decenas/día** | abrir hojas (sheets), marcar favorito, filtros, menús | `base 250`, curva `out`, pulsación con escala 0.97 |
| **Ocasional** | guardar, apuntarse, completar un hábito, enviar una encuesta, refrescar | **Aquí va el «uff»**: muelle con algo de rebote, respuesta háptica, un detalle con intención |
| **Rara / primera vez** | racha nueva, logro, primer uso, celebraciones, pieza del pañuelo, fin de un evento | **Exagerado a medio gas permitido**: `CelebrationBurst`, muelles `bouncy`, coreografía con escalonado (`choreograph`) |

Consecuencias prácticas:

- `improve-animations review` tiende a decir «bórrala». **Solo se borra en momentos
  100+/día o lanzados por teclado.** En el resto se arregla (curva, duración,
  origen, interrumpible) en vez de quitar. Cada borrado se lista en el informe.
- `emil-design-eng` es la fase donde se **añade** el «uff», y solo en filas
  «Ocasional» y «Rara» de la tabla. Máximo un momento de lucimiento por
  pantalla: medio gas, no feria.
- `design.md` §8 rechaza «animaciones de entrada encadenadas en listas». Se
  respeta: el escalonado va en celebraciones y en entradas de **un** bloque
  (hero, tarjeta destacada), no en filas de listas.

## 3. Traducción web → React Native

| La skill dice (web) | En esta app |
| --- | --- |
| `min-width: 0` / `flex-shrink: 0` | `minWidth: 0` / `flexShrink: 0` en el `style` (Yoga lo entiende igual) |
| `text-overflow: ellipsis` / `line-clamp` | `numberOfLines` + `ellipsizeMode` (`middle` para correos y ficheros) |
| `overflow-wrap: anywhere` | En RN no existe: `numberOfLines` o partir con `​` tras `@` y `.` en correos |
| `tabular-nums` | `fontVariant: ['tabular-nums']` |
| `Intl.PluralRules` / `Intl.NumberFormat` | Igual (Hermes lo trae); `es-ES` |
| `:active { scale(.97) }` | `PressableFeedback` de heroui (design.md §6). `Pressable`/`TouchableOpacity` sueltos nuevos, prohibidos |
| `transition` / `@starting-style` | Reanimated `withTiming`/`withSpring` o `entering`; duraciones y curvas **solo** de `constants/animations.ts` |
| `prefers-reduced-motion` | `useReducedMotion()` de Reanimated / `AccessibilityInfo` — más suave, no cero |
| `(hover: hover)`, tap highlight, `100dvh`, `theme-color`, `overscroll-behavior`, `viewport-fit` | Solo **web** (`app/+html.tsx`, `global.css`): la app se publica también como web/PWA (`AddToHomeBanner`) |
| Retraso de 300 ms al tocar | En nativo: respuesta en `onPressIn`, `hitSlop` para áreas < 44 pt |
| `user-select: none` en botones | Texto de botones sin `selectable`; en web, `userSelect: 'none'` |
| Toggle «Demo / Worst case» | Solo desarrollo: `EXPO_PUBLIC_FIREBASE_FIXTURES=worst` (variante del modo fixtures, §5.1). Nunca en producción |

## 4. Sectores (tandas)

La app es enorme (Comunica sola tiene ~31.000 líneas). Una tanda = un sector,
las cinco skills seguidas sobre él. Una tanda por noche.

| # | Tanda | Alcance | Estado |
| --- | --- | --- | --- |
| **1** | **Lo de todos los días** | **Base compartida** (`components/ui/`, `components/tabs/` barra de pestañas, `app/_layout.tsx`, `app/+html.tsx`, `global.css`) + **Inicio** (`app/(tabs)/(inicio)`, `components/home`) + **Cancionero** (`app/(tabs)/cancionero`, `app/screens/` del cantoral, `SongListItem`, `SongDisplay`, `SongControls`, `components/song-sheet`, `song-sunday`, `song-tags`, sheets de transporte y letra) | ✅ 3/12/2026 (5 commits `polish(tanda 1)`) |
| 2 | Contigo | `app/(tabs)/contigo`, `components/contigo` (territorio cálido; la tanda con más «uff» posible: racha, hábitos, temporizador, celebraciones) | ✅ 4/12/2026 (5 commits `polish(tanda 2)`) |
| 3 | Agenda y el resto público | Calendario (`components/calendar`), Fotos, Más (`components/mas`), Notificaciones, eventos (`visitapapa`, Jubileo), encuestas | ✅ 4/12/2026 (3 commits `polish(tanda 3)`: `break-ui`, `mobile-native` y una segunda vuelta; CLS 0 en las 8 pantallas medidas, `fix-layout-shift`, `review-animations` y `emil-design-eng` sin cambios). Fixtures nuevos: eventos de calendario (`calendarEvents`) y las secciones del Jubileo y la Visita del Papa (de `firebase-seed/eventos`) |
| 4 | Comunica | `app/(tabs)/comunica`, `components/comunica` (servidor falso `EXPO_PUBLIC_COMUNICA_API=fake`). Es donde `break-ui` rinde más: familias con tres hijos, nombres compuestos, correos largos, importes. Si no cabe en una noche, se parte en 4a (Yo, Actividades, Inscripciones, Pagos) y 4b (Coordinación, Grupos, Pasar lista, Gestión) | ✅ 4/12/2026 (4 commits `polish(tanda 4)`; `review-animations` sin cambios). Peor caso del falso con `EXPO_PUBLIC_FIREBASE_FIXTURES=worst` (`services/comunica/fake/worst.ts`) |
| 5 | Laboratorio | Pañuelo 3D, Carismochito, Wordle, afinador. Opcional | — |

`mobile-native` es casi todo **global**: se hace entero en la tanda 1 y en las
demás solo se revisa lo propio del sector (teclados, áreas táctiles).

## 5. Procedimiento de una tanda

### 5.0 Preparación (una vez por tanda)

```bash
cd mcm-app
npm ci                       # si no hay node_modules
```

Variables de marcador (de `docs/desarrollo/PRUEBAS_EN_SIMULADOR.md` §1; **nunca**
`.env.local`). Web con fixtures:

```bash
EXPO_PUBLIC_FIREBASE_FIXTURES=1 EXPO_PUBLIC_COMUNICA_API=fake \
EXPO_PUBLIC_FIREBASE_API_KEY=demo EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=demo-mcm.firebaseapp.com \
EXPO_PUBLIC_FIREBASE_DATABASE_URL=https://demo-mcm-default-rtdb.firebaseio.com \
EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-mcm EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=demo-mcm.appspot.com \
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=0 EXPO_PUBLIC_FIREBASE_APP_ID=demo \
CI=1 npx expo start --web --port 8081
```

**Probado el 3/12 por la tarde:** arranca, sin errores de página. La primera
visita a cada ruta compila (~30 s): calentar cada ruta una vez antes de medir
o `fix-layout-shift` medirá el «Bundling…». El Cancionero abre primero su
onboarding («Personaliza tu cantoral»): pasarlo con «Saltar» en el flujo, o
medirlo también (es una pantalla real de primer uso). `ffmpeg` está en
`/usr/bin/ffmpeg`.

Capturas con el Chromium preinstalado (`require('playwright')`, sin
`playwright install`), a 390×844 y 1440×900, claro y oscuro. Lo que no se
pueda ver en web (gestos, hápticos, Liquid Glass) se razona desde el código y
el informe dice qué se vio y qué se dedujo.

### 5.1 `break-ui`

- Superficie: cada valor que pinta el sector (título, autor, categoría,
  contadores, fechas relativas, chips de etiquetas, nombres de álbum, saludos
  con nombre…).
- Peor caso **en la frontera de datos**, nunca tocando el componente: una
  variante de `utils/devFirebaseFixtures.ts` que se activa con
  `EXPO_PUBLIC_FIREBASE_FIXTURES=worst` (y estados `empty`, `one`, `huge`).
  Valores plausibles en MCM: títulos con paréntesis y versión («Id y anunciad
  a todas las naciones (versión Taizé, a cuatro voces)»), autores
  compuestos, catalán/gallego/euskera con diacríticos, una categoría con 1
  canción («1 canciones»), 0 resultados, 1.284 canciones, `fontScale` 2.
- Arreglos: todos. Las «Decisiones para ti» (truncar o envolver, qué pinta un
  campo vacío) se resuelven **con la recomendación de la skill** y se listan
  en el informe para que el usuario las pueda revertir.
- El fixture del peor caso **se queda** (es la prueba de regresión).

### 5.2 `fix-layout-shift`

- `scripts/shifts.cjs` de la skill, copiado al scratchpad (no al repo), con
  `CHROME_PATH=/opt/pw-browsers/chromium…` y config con las rutas web del
  sector. Salida y vídeos **fuera del repo**.
- Si falta `ffmpeg` para `compare`, se informa con el `report.md` antes/después
  y capturas, sin vídeo.
- Arreglo en la causa (alto reservado, skeleton del mismo tamaño,
  `tabular-nums`, imagen con dimensiones). **Nunca** fundidos para tapar.
- Medir **con `EXPO_PUBLIC_FIREBASE_FIXTURES_DELAY`**: la primera pasada dio CLS 0
  porque los datos de prueba llegaban al instante. Y no fiarse solo del número:
  cambiar un esqueleto por contenido no cuenta como salto para el navegador, así
  que se comparan además las capturas «cargando» y «final».

### 5.3 `mobile-native`

- Web/PWA: `app/+html.tsx` y `global.css` — `theme-color` por modo,
  `-webkit-tap-highlight-color`, `overscroll-behavior`, `viewport-fit=cover` +
  `env(safe-area-inset-*)`, hover detrás de `(hover: hover) and (pointer: fine)`,
  inputs a 16 px mínimo, `touch-action: manipulation`. **Nunca** desactivar el
  zoom.
- Nativo: respuesta en `onPressIn`, áreas ≥ 44 pt (`hitSlop`), texto de botón
  no seleccionable, teclado que no tapa el campo.
- Lo que solo se prueba con móvil real se lista como «pendiente de probar en
  dispositivo».

### 5.4 `improve-animations review`

- Inventario del movimiento del sector (`withTiming`, `withSpring`,
  `Animated.`, `entering/exiting`, `LayoutAnimation`).
- Tabla Antes/Después/Por qué + veredicto (formato de la skill).
- Se aplica todo lo que no sea «borrar» en momentos no-100+/día (§2). Valores
  **de `constants/animations.ts`**; si falta un token, se añade allí (no un
  número suelto: `noLooseMotion` lo pone en rojo).

### 5.5 `emil-design-eng`

- Pulido final con la tabla Antes/Después/Por qué.
- Aquí entra el «uff» de §2, **solo** en momentos «Ocasional» y «Rara», con
  piezas que ya existen (`CelebrationBurst`, `ProgressRing`, `springs`,
  hápticos de `expo-haptics`), y como mucho uno por pantalla.

### 5.6 Entre skill y skill

```bash
npx tsc --noEmit && npm run lint && npm test -- --silent
```

Verde → **un commit por skill** (`polish(tanda N): break-ui — …`), push a la
rama de trabajo. Si una prueba se pone roja y no se arregla en el sitio, se
revierte ese cambio y se apunta en el informe. Nada de warnings nuevos
(`docs/desarrollo/WARNINGS.md`).

## 6. Informe al usuario (al acabar la tanda)

1. Una línea de resumen y la lista de commits.
2. Por skill, la tabla que pide (máx. ~10 filas; el resto en el commit).
3. **Decisiones tomadas por ti** (de `break-ui` y de borrados de animaciones),
   para revertir si no gustan.
4. **Choca con design.md**: propuestas no aplicadas, para que decida.
5. **Pendiente de probar en móvil**.
6. Capturas antes/después de lo más vistoso (`SendUserFile`).
7. Cierre del `CLAUDE.md` raíz: línea de OTA, cuántos cambios hay en
   `preview` pendientes de `production` con «ya las puedes pasar» o «aguanta»,
   y la frase del recordatorio de eventos (regla 14).

Y en el repo: fila de §4 actualizada, entrada en `mcm-app/CHANGELOG.md` (fecha
y hora) si hubo cambios de lógica o nuevos estados de fixture, y `BACKLOG.md`
§2.O al día. Cuando las cinco tandas estén hechas, este plan se mueve a
`archivo/` en el mismo commit que cierra la última.

## 7. Después, si sobran tokens: `unslop-ui` (anotado por el usuario, 03/12/2026)

> «Si nos sobran tokens podemos ir haciendo esto:
> `npx skills add felipebasurto/unslop-ui -g`, pero siempre con mis normas
> preferentes.»

**Qué es:** una skill (`felipebasurto/unslop-ui`) que quita el texto de relleno
con tono de IA, los adornos (etiquetas encima del título, numeración 01/02/03,
insignias, puntos, flechas, rayitas de color en el borde), el desorden de las
gráficas, los rayas largas (—) de más y degradados o movimiento sin motivo.
Es una pasada de **última mano**, no de construcción.

**Cuándo:** no avanza la Cola Principal ni sustituye a la cobertura de tests
por defecto (`BACKLOG.md`, protocolo 3). Se hace cuando el usuario diga que
sobran tokens y pida pulido, y **detrás** de la tanda Emil del mismo sector:
sector a sector, con las tandas de §4.

**Instalación:** el comando del usuario tal cual. `-g` la instala en el
usuario, no en el repo: en una sesión en la nube **no sobrevive** al
contenedor, así que se ejecuta al principio de cada sesión que la use. No se
añade a `skills-lock.json` salvo que el usuario lo pida.

**Normas preferentes del usuario: mandan sobre la skill.**

1. `design.md` y los tokens, y la jerarquía de §1 (trinquetes incluidos).
2. **Territorios** (`design.md` §2): el degradado `BrandGradient` de Comunica,
   sus chips en mayúsculas pequeñas, la paleta cálida y los degradados de
   Contigo y el acento de cada evento **no son relleno**. Se quedan.
3. **El gusto de §2**: las animaciones y los momentos «uff» de lo ocasional y
   lo raro **no se quitan** aunque la skill los vea decorativos. Lo de
   diario sí puede quedar más seco.
4. **El tono de la casa** (`design.md` §8): frases cortas, verbo directo, sin
   marketing. Se recorta relleno; no se cambia el vocabulario compartido con
   el panel (perfil, delegación, evento, arreglo) ni textos que vienen de
   Firebase o del panel (eso es contenido, no copia de la app).
5. Lo que la skill quiera quitar y choque con 1-4 va a «Choca con design.md /
   con tus normas» del informe (§6) para que decida el usuario.

Mismo procedimiento de §5.6 (tsc, lint y tests entre medias, un commit por
sector) y mismo informe de §6.
