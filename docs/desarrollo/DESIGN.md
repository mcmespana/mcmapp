# MCM App — Design System

> **Este documento es el INVENTARIO** (qué valores existen y cuánto valen).
> Las **reglas** —qué usar, en qué orden decidir, qué no enviar nunca— están en
> [`design.md`](../../design.md), en la raíz del monorepo. Si vas a construir
> interfaz, lee ese primero y vuelve aquí a por los números.
>
> Si el código y este documento discrepan, **manda el código**
> (`mcm-app/constants/*.ts`) y hay que arreglar este documento.

## North Star: "Institucional Cálido"

Serio pero cercano. Colores institucionales claros sobre fondos blancos, tipografía del sistema legible, esquinas redondeadas suaves y efectos glass en iOS. Diseñado para una comunidad religiosa: transmitir confianza y orden sin perder calidez.

## Territorios visuales

La app convive en dos territorios visuales con tokens compartidos:

| Territorio           | Dónde                                       | Paleta                            | Formas                                        | Tipografía                    |
| -------------------- | ------------------------------------------- | --------------------------------- | --------------------------------------------- | ----------------------------- |
| **Institucional**    | Todo excepto Contigo                        | `brand` + `TabHeaderColors`       | Radios 8–18, sombras sutiles                  | Sistema                       |
| **Contigo (cálido)** | `(tabs)/contigo/*` + `components/contigo/*` | `WARM_LIGHT/DARK` (dorado, beige) | Radios 20–22, sombras prominentes, gradientes | Sistema + Palatino (lecturas) |

**Compartido entre ambos**: la escala de spacing, los radios base, el sistema de Glass (iOS/Android/Web), los componentes UI extraídos (`components/ui/`), los hooks de tema/responsive, las animaciones canónicas.

Regla: el resto de la app NO adopta la paleta cálida de Contigo — sí adopta sus patrones estructurales (radii, sombras, componentes, microinteracciones).

## Colores

### Paleta de marca

Es una paleta **cromática** (los colores del logo), no semántica. El estado
(éxito, error, aviso) vive en `ToastColors` y `SwipeColors`; un token de marca
que se llame como un estado se acaba usando por su nombre y pintando lo que no
es. `__tests__/designTokens.test.ts` lo impide.

- **Primary (`#253883`):** Azul oscuro — identidad MCM, fondos de cabecera, botones principales.
- **Secondary (`#95d2f2`):** Azul claro — acentos secundarios, decoraciones.
- **Accent (`#E15C62`):** Rojo MIC — llamadas a la acción, badges, notificaciones.
- **Info (`#31AADF`):** Celeste — enlaces, elementos informativos.
- **Green (`#A3BD31`):** Verde COM — Reflexiones, Conso+, duraciones.
- **Yellow (`#FCD200`):** Amarillo COM — estrellas de valoración, categorías,
  tab de la Visita del Papa. ⚠️ **No confundir con `UIColors.accentYellow`
  (`#f4c11e`)**, que es el del cantoral (su tab, su FAB y el destacado ámbar).
  Están a cuatro puntos y hacen cosas distintas: si pintas algo del cantoral, el
  segundo; si no, este.
- **Purple (`#9D1E74`):** Morado LC — Comunica.
- **Text (`#002B81`):** Azul COM — texto de marca.

> Renombrados en agosto de 2026: `success`→`green`, `warning`→`yellow`,
> `danger`→`purple`. `accent` se quedó porque sí se usa como acento.

### Colores de tabs (cabecera)

Cada tab tiene un color propio que se muestra en la barra superior (iOS) y el header:

```
cancionero:  #f4c11e   (Amarillo Cantoral)
calendario:  #31AADF   (Celeste)
fotos:       #E15C62   (Rojo MIC)
comunica:    #9D1E74dd (Morado LC, 87% opacidad)
```

### Colores de UI (`UIColors` en `constants/colors.ts`)

```
activePrimary:      #007bff   (Azul — elementos activos, FABs)
activePrimaryDark:  #0056b3   (Azul oscuro — bordes FAB activos)
accentYellow:       #f4c11e   (Amarillo — FAB principal)
secondaryText:      #6c757d   (Gris — texto secundario)
modalOverlay:       rgba(0,0,0,0.5)
border:             #E0E0E0   (Gris claro — bordes generales)
```

### Modo claro / oscuro (`Colors` en `constants/colors.ts`)

Es la **única** capa de roles. Se resuelve con `themeColors(isDark)`, igual que
`warm(isDark)` en Contigo.

```
                   Claro          Oscuro
text:              #11181C        #FFFFFF
textSecondary:     #636366        #AEAEB2
textMuted:         #6E6E73        #8E8E93
link:              #253883        #7AB3FF
background:        #ffffff        #2C2C2E
backgroundSunken:  #F2F2F7        #1C1C1E
card:              #FFFFFF        #3A3A3C
separator:         #E5E5EA        #3A3A3C
headerTint:        #1a1a1a        #FFFFFF   ← botones/título de cabeceras nativas transparentes
tint:              #0a7ea4        #ffffff
icon:              #687076        #C5C5C7
shadow:            #000000        #000000
```

`textStrong` (claro `#1C1C1E`, oscuro `#F5F5F7`) **se borró el 2026-09-09**:
era "el texto fuerte" pero contrastaba MENOS que `text` en los dos modos. Sus
43 usos pasaron a `text`. Detalle en `docs/planes/PLAN_DISENO.md` §H10/H12.

Los cinco roles de `textSecondary` a `separator` se añadieron en agosto de 2026:
no existían, y por eso se escribían a mano — había ~110 ternarios
`isDark ? '#F5F5F7' : '#1C1C1E'` repartidos por la app, ya con deriva entre
copias.

### Grises del sistema (`SystemGray`)

Los seis grises de Apple, en sus dos modos. Es la paleta **cruda**: para roles
de texto y superficie usa `Colors`/`themeColors`.

```
            Claro     Oscuro
gray:       #8E8E93   #8E8E93
gray2:      #AEAEB2   #636366
gray3:      #C7C7CC   #48484A
gray4:      #D1D1D6   #3A3A3C
gray5:      #E5E5EA   #2C2C2E
gray6:      #F2F2F7   #1C1C1E
```

### Colores litúrgicos (`LiturgicalColors`)

Los fija la Iglesia, no nosotros.

```
green  #3A7D44   Tiempo Ordinario
purple #6B3FA0   Adviento y Cuaresma
gold   #D4A070   Navidad y Pascua
red    #C41E3A   Semana Santa
rose   #D4A0A7   Gaudete y Laetare
```

### Colores de toast (`ToastColors` en `constants/colors.ts`)

```
success:  #4CAF50   (Material Green)
error:    #F44336   (Material Red)
warning:  #FF9800   (Material Orange)
info:     #2196F3   (Material Blue)
```

Texto siempre blanco sobre fondo de color. Son distintos de los colores de marca a propósito: siguen Material Design para feedback visual estándar. **El estado vive aquí**, no en `brand`.

### Colores semánticos (`constants/colors.ts`)

Tokens centralizados para evitar magic numbers en componentes:

```
StateColors             selectedBgLight/Dark, hoverOverlay(Dark), pressedOverlay(Dark)
SwipeColors             add / remove — verde y rojo de sistema del swipe
TunerColors             inTuneInk/Fill (Light/Dark), nearInk (Light/Dark) — afinador; resuelto con tunerColors(isDark)
KeyPillColors           bgLight / bgDark — pill de tono en SongListItem
HighlightColors         light/dark { bg, fg, border } — canción o playlist destacada
CarismoColors           light / dark / glow / deep / deepEdge / abyss / inactive* / onDeep* / leaf
                        — la familia de verdes de Carismochito (todo el modo sale de aquí)
FeedbackCategoryColors  bug / idea / praise (AppFeedbackModal)
```

**Quién pinta qué en el header del cantoral** (`utils/cantoralHeader.ts`,
`cantoralHeaderTint(isDark)`): iOS lleva cabecera transparente → amarillo
(`accentYellow`) en oscuro y `cantoralHeaderTintLight` en claro; Android y web
llevan barra amarilla sólida → siempre el `headerTint` claro. (Seleccionadas en
iOS usa `headerTint` y no este par: divergencia anotada en `PLAN_DISENO.md`.)

**Tinta sobre un tinte** (el color no es nuestro o es el de una pestaña):

```
utils/tintColors.ts  tintedGlyph(tint, surface, alphaHex) → { fill, glyph }
                     pastilla teñida + glifo del mismo color llevado a 3:1
                     (accesos rápidos de la Home, tarjetas de «Más»)
utils/tintInk.ts     eventHeroColors(tint) → tinta del hero de un evento
                     fillForWhiteText(accent) → relleno de un CTA con texto blanco
                     (EventHome, SurveyBanner); decide por contraste real
```

### Paleta cálida de Contigo

Definida en `components/contigo/theme.ts` (NO en `constants/colors.ts` — es específica de la sección Contigo):

```
WARM_LIGHT
  bg #FAF6F0, bgDeep #F2EAD9, bgCard #FFFFFF
  bgGradient [#FAF6F0, #F0E8D8]   (fondo en degradado de las pantallas de Contigo)
  accent #C4922A (dorado), accentLight rgba(196,146,42,0.10), accentMid 0.22
  blue #2563EB, green #3A7D44, purple #7C3AED, fire #EA580C
  text #1C1610, textSec #7A6550, textMuted #B5A08A
  border rgba(196,146,42,0.13), shadow rgba(100,70,20,0.08)

WARM_DARK: paralelo, fondos #1A1712/#100F0C/#26221C, accent #DAA520
           bgGradient [#1A1712, #100F0C]

PRAYER_NIGHT  (el rato de oración en marcha: SIEMPRE de noche, también en claro)
  bg #14110D, bgGradient [#211C15, #14110D, #0B0907]
  text #F5EFE3 · textSec #B7AD9C · textFaint (decorativo) · accent #E8B44A · onAccent #1C1610
  glow / glowCore (halo que respira) · ringTrack · surface / surfaceActive · border

PRAYER_EMOTIONS  las siete familias de la rueda de emociones (en su orden):
                 color (relleno pastel) · tone (gajo) · iconColor (tinta ≥4,5:1
                 sobre color) · icon. Ver docs/funcionalidades/RUEDA_EMOCIONES.md

BOOK_COVERS   portadas de tela para libros sin imagen (granate, verde botella,
              azul tinta, ocre, ciruela) · BOOK_COVER_INK #F6EBD6 · BOOK_SPINE (lomo)
```

## Tipografía

- **Fuente:** Sistema nativo (San Francisco en iOS, Roboto en Android). No se usa fuente custom para UI.
- **Fuente monoespaciada:** la del sistema (`monospace` / `Courier`), solo para acordes y código. No hay fuente custom empaquetada.
- **Iconos:** MaterialIcons (`@expo/vector-icons`), SF Symbols en iOS.

| Token      | Tamaño | Peso   | Uso                                                        |
| ---------- | ------ | ------ | ---------------------------------------------------------- |
| `display`  | 88px   | 700    | Una nota o cifra sola gigante (afinador) · letterSpacing -3 |
| `h0`       | 34px   | 800    | Títulos hero (Contigo, ScreenHero) · letterSpacing -1.4    |
| `h1`       | 28px   | 700    | Títulos de pantalla                                        |
| `h2`       | 22px   | 700    | Subtítulos, secciones                                      |
| `h3`       | 18px   | 700    | Subsección, título de card grande                          |
| `title`    | 17px   | 600    | Título de card, cabecera de fila                           |
| `body`     | 16px   | normal | Texto general                                              |
| `button`   | 15px   | 600    | Botones, labels de acción                                  |
| `subhead`  | 14px   | normal | Subtítulo de fila, descripción                             |
| `caption`  | 13px   | normal | Texto auxiliar, metadatos                                  |
| `footnote` | 12px   | normal | Pie, nota al margen                                        |
| `micro`    | 11px   | normal | Etiqueta mínima, contador                                  |
| `overline` | 10px   | 600    | Kicker uppercase con tracking 0.5                          |
| `serif`    | —      | —      | `Palatino` (iOS) / `serif` (Android) — lecturas litúrgicas |

> Ampliada en agosto de 2026. Declaraba siete tamaños y los más usados del repo
> (12, 14, 11, 17, 18) no estaban, así que casi nadie la importaba: había 666
> `fontSize` a mano y 6 ficheros usando el token. Ahora son 321 y 96.
> Un token solo trae `fontWeight` cuando el rol lo implica, para que se pueda
> sobrescribir sin sorpresas.

- El sistema soporta escala de fuente (`fontScale`) que multiplica los tamaños base.
- Escala de pesos: **800** en `h0` · **700** en `h1`/`h2`/`h3` · **600** en
  `title`, `button` y `overline` · normal en el resto. Baja al bajar de tamaño
  y nunca sube por encima del nivel de arriba.
  Los pesos se ajustaron en agosto de 2026 a lo que la app usa de verdad: el
  `500` que declaraba `button` aparecía en 3 sitios, mientras que 600 y 700
  sumaban 53.
- `letterSpacing` negativo (`-0.4`) en el logo text; positivo (`0.3`–`1.0`) en labels uppercase.
- `typography.serif` solo se usa en `components/contigo/ReadingCard.tsx` y donde haya texto contemplativo largo — no en UI general.

## Espaciado

Escala fija de 5 niveles:

```
xs:  4px
sm:  8px
md:  16px   (padding horizontal por defecto)
lg:  24px   (separación entre secciones)
xl:  32px   (padding inferior de scroll)
```

Padding horizontal de página: `16px` (spacing.md).
Gaps entre elementos: generalmente `7px`–`8px` (sm), `3px`–`5px` para contenido denso.

## Formas y bordes

### Border radius (`radii` en `constants/uiStyles.ts`)

Escala alineada a la rejilla de 4 px, igual que `spacing`. Cada escalón está a
4 px o más del vecino: si dudas entre dos, da igual — coge el de la tabla.

| Token            | Valor | Uso                                        |
| ---------------- | ----- | ------------------------------------------ |
| `radii.xs`       | 4px   | Badges pequeños                            |
| `radii.sm`       | 8px   | Botones, inputs, controles                 |
| `radii.md`       | 12px  | Modales, toasts, bottom sheets, date boxes |
| `radii.lg`       | 16px  | Cards de contenido                         |
| `radii.xl`       | 20px  | Cards destacadas, chips y cards hero       |
| `radii.full`     | 28px  | FABs e icon circles (56×56)                |
| `radii.pillFull` | 999   | Badges y dots circulares, citation pills   |

> Colapsado en agosto de 2026 desde nueve escalones: `lg 14 / xl 18 / pill 20 /
xxl 22` eran cuatro valores en 8 px de rango. Nadie los distingue a ojo, pero
> todo el mundo dudaba al elegir, y esa duda acababa en un `borderRadius: 16`
> hardcodeado.

### Bordes

```
Separador estándar:    1px solid #E0E0E0
Card border:           1px solid rgba(0,0,0,0.06–0.07)
Card border (dark):    1px solid rgba(255,255,255,0.08–0.09)
Accent border left:    4px solid [calColor]  (event cards)
Outlined button:       1.5px solid [accentColor + 30]
Dashed border:         1.5px dashed [iconColor + 40]
```

## Sombras y elevación

### Presets de sombra (`shadows` en `constants/uiStyles.ts`)

Se llaman por su **función**, no por su tamaño.

| Token             | iOS (opacity/radius) | Android     | Uso                          |
| ----------------- | -------------------- | ----------- | ---------------------------- |
| `shadows.card`    | 0.06 / radius 3      | elevation 1 | Cards de contenido, eventos  |
| `shadows.raised`  | 0.12 / radius 6      | elevation 3 | Cards elevadas, paneles      |
| `shadows.hero`    | 0.18 / radius 12     | elevation 6 | Hero cards, teaser destacado |
| `shadows.overlay` | 0.22 / radius 8      | elevation 8 | Toasts, FABs, overlays       |
| `shadows.warm`    | 0.18 / radius 10     | elevation 4 | Tintada cálida (Contigo)     |
| `shadows.cool`    | 0.18 / radius 10     | elevation 4 | Tintada fría (institucional) |

> Renombradas en agosto de 2026. Con nombres de talla el orden mentía: `lg`
> (0.3) era más marcada que `xl` (0.18), así que quien pedía "la más fuerte"
> cogía la que no era. `overlay` bajó de 0.30 a 0.22, que era lo que chocaba
> con el "sombras sutiles" del norte de diseño.
> `__tests__/designTokens.test.ts` comprueba que la escalera sigue siendo
> monótona.

Todas tienen variante `web` con `boxShadow` equivalente. `warm`/`cool` aportan
color: cálida `#64461E` (marrón), fría `#253883` (primary).

## Glass Morphism (cross-platform)

La decisión LiquidGlass-vs-BlurView-vs-fallback está centralizada en
`components/ui/GlassSurface(.ios).tsx`. Los componentes glass de alto nivel
(`GlassHeader`, `GlassActionGroup`, `GlassBackButton`) delegan en él.

### `GlassSurface` — abstracción canónica

| Plataforma | Implementación                                                                          |
| ---------- | --------------------------------------------------------------------------------------- |
| iOS 18+    | `GlassView` de `expo-glass-effect` (`glassEffectStyle: "clear" \| "regular"`)           |
| iOS <18    | `BlurView` de `expo-blur` con `tint` y `intensity` dinámicos por brillo                 |
| Web        | Fondo translúcido + CSS `backdrop-filter: blur(...)` (cross-browser con `-webkit-`)     |
| Android    | Fondo sólido tintado con borde sutil (sin emular blur — RN Android no lo soporta cheap) |

Props clave:

- `tintColor` — color de fondo (auto-decide alpha+blurTint según brillo)
- `variant` — `clear` (más translúcido, tab bar), `regular` (default), `material`
- `blurTint` — override del tint de `BlurView` (ej. `systemChromeMaterial` para tab bar iOS <18)
- `bottomBorder` — añade hairline inferior (separador de header)

Brillo de color: `(r*299 + g*587 + b*114) / 1000` → si > 180, tint claro y alpha `F0` (94%); si no, tint oscuro y alpha `D0` (82%).

## Animaciones

Tokens en `constants/animations.ts`:

```
durations  quick: 150 · base: 250 · slow: 300 · hero: 800 · breath: 5000 (halo del temporizador de oración)
easings    standard (RN default) · cubic (contemplativo) · bouncy (celebración) · exit · sheet
           (sheet = bezier(0.32, 0.72, 0, 1), la de los sheets de iOS, para `Animated` de core;
           `reaEasings` / `motionEasings` son las mismas curvas para Reanimated)
springs    settle (sin rebote, el de casi todo) · snap (tras un gesto) · sheet
```

**Trinquete**: `__tests__/noLooseMotion.test.ts` cuenta los `withSpring` sin
token, los `Animated.spring` y los `duration: <número>` sueltos; su tope solo
baja (Carismochito y `components/preview-channel/` quedan fuera a propósito).

| Patrón              | Duración (token) | Driver | Notas                               |
| ------------------- | ---------------- | ------ | ----------------------------------- |
| Toast show/hide     | slow (300ms)     | native | translateY + opacity                |
| Selection highlight | base (250ms)     | native | Fade de fondo (SongListItem)        |
| Notification ping   | hero (800ms)     | native | Loop: scale 1→1.8 + opacity         |
| Splash (HelloWave)  | 600ms            | —      | 2 repeticiones de 300ms             |
| Contigo breathing   | 2100ms (custom)  | native | Cubic in-out, 3 ciclos, auto-skip   |
| CelebrationBurst    | hero + 100       | native | 12 partículas, stagger 18ms, bouncy |

- Siempre `useNativeDriver: true` para rendimiento.
- Para curvas custom usar `easings.*` antes de improvisar (cubic para contemplativo, bouncy para confirmaciones).
- UI general: durations.base/slow. Microinteracciones web/hover: durations.quick.

## Componentes clave

### Cards

- Fondo blanco (claro) / `#3A3A3C` (oscuro)
- Borde 1px semitransparente
- Sombra sutil (opacity 0.04–0.07)
- Border radius 14–18px
- Padding `md` (16px) + extras

### Botones

- **Primarios:** Sin estilo pill; radius 8px, texto medium (500)
- **Outlined:** Border 1.5px con color accent + 30% opacidad, radius 12px
- **Chips/Pills:** Radius 20px, fondo tintado (color + 10–15% opacidad)
- **FABs:** 56x56, circular (radius 28px), sombra prominente

### Toast

- Barra inferior, radius 12px, sombra fuerte (elevation 8)
- Colores Material Design estándar
- Icono + mensaje + botón cerrar
- Auto-dismiss a 4s con animación slide-up

### Badges

- "NUEVO": radius 6px, fondo accent al 15%, texto 9px weight 800, uppercase
- Calendar badge: radius 4px, fondo calColor al 18%, texto 8px

### Inputs

- Border radius 12px (`radii.md`)
- **Foco**: `focusRing` en `constants/uiStyles.ts` (2px, `brand.info`). El foco
  no puede distinguirse solo por color — con teclado (web, iPad) hace falta que
  se vea el grosor. Aplicado en `AppTextField`; pendiente en botones y
  segmentados (`PLAN_DISENO` §H1).

## Componentes UI compartidos (`components/ui/`)

Catálogo de componentes agnósticos de paleta, listos para usar en cualquier pantalla. La mayoría se extrajeron de `components/contigo/` para que el resto de la app aproveche sus patrones sin heredar la paleta cálida.

| Componente         | Para qué                                                               |
| ------------------ | ---------------------------------------------------------------------- |
| `GlassSurface`     | Capa glass (iOS) / fallback cross-platform — base de los demás Glass\* |
| `GlassHeader`      | Header con glass — iOS                                                 |
| `GlassActionGroup` | Grupo de acciones en barra (glass)                                     |
| `GlassBackButton`  | Botón de volver con glass                                              |
| `ProgressRing`     | Anillo de puntos (sin SVG) — recibe `done/total/size/color`            |
| `EmptyState`       | Placeholder canónico (icono/emoji + título + subtítulo + CTA opcional) |
| `ScreenHero`       | Hero de pantalla (h0 + subtítulo + kicker + slot derecho)              |
| `SectionHeader`    | Label uppercase + acción opcional (`textStyle` para ajustar la tinta)  |
| `PageContainer`    | Wrap con max-width centrado (no-op por debajo del límite)              |
| `CelebrationBurst` | Burst de 12 partículas + emoji escalando — feedback positivo           |
| `IconSymbol`       | Icono cross-platform (SF Symbols iOS / Material Android)               |

Otros compartidos fuera de `components/ui/`:

| Pieza                         | Para qué                                                                                                                                           |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/ListSkeleton.tsx` | Carga de una lista con la forma de la lista (filas `Skeleton` sobre su mismo fondo); `maxWidth` en pantalla ancha                                  |
| `utils/confirmDialog.ts`      | `confirmAsync({ title, message, confirmLabel, destructive })`: `Alert` en nativo, `window.confirm` en web                                          |
| `hooks/useRepeatPress.ts`     | Botón «+/−» con pulsación mantenida (un toque = un paso; mantenido repite hasta el tope)                                                           |
| `hooks/useTabBarClearance.ts` | `useTabBarClearance(extra)` y `useTabBarPaddingBottom(webPadding)`: hueco al final de un scroll bajo la barra flotante (0 / padding normal en web) |

Hook `useResponsiveLayout()` en `hooks/useResponsiveLayout.ts` complementa los componentes anteriores cuando se necesita lógica de layout responsive.

## Responsive

Tokens en `constants/breakpoints.ts` — **fuente única** de los cortes:

```
breakpoints           sm 480 · md 720 · lg 1024
maxContentWidth       960  (PageContainer, pantallas internas)
maxContentWidthWide   1200 (PageContainer con `wide`)
sheetMaxWidth         560  (BottomSheet en pantalla ancha ≥ md: se centra con este ancho)
```

Hook **único**: `useResponsiveLayout()` en `hooks/useResponsiveLayout.ts`.

```ts
const {
  width,
  height,
  size,
  isWide,
  isExtraWide,
  isLandscape,
  isPortrait,
  gridColumns,
  readableMaxWidth,
  contentMaxWidth,
} = useResponsiveLayout();
```

`size` es `'xs' | 'sm' | 'md' | 'lg'`. `isWide` = tablet vertical o más
(`>= md`), `isExtraWide` = `>= lg`.

> Hasta agosto de 2026 había **dos** hooks con umbrales distintos. El que este
> documento describía (`useResponsive`, 640/768/1024/1280) tenía cero usos y
> solo seguía vivo porque tenía un test; se borró.

⚠️ **Pendiente**: hay dos escaleras de anchura máxima conviviendo —
`readableMaxWidth`/`contentMaxWidth` del hook (640/760 y 760/980) y
`maxContentWidth`/`maxContentWidthWide` de `PageContainer` (960/1200)—, así que
la app limita el contenido a cuatro anchos distintos según la pantalla.
Unificarlas cambia el layout en tablet y web: `docs/planes/PLAN_DISENO.md` §F.

Patrones recomendados:

- **Pantallas internas con scroll** → envolver con `<PageContainer>`.
- **Layouts de dos columnas** → activar con `isWide` del hook.
- **Hover/cursor** → `PressableFeedback` de HeroUI ya gestiona cursor en web.

## Plataforma

| Aspecto    | iOS                                   | Android/Web                                          |
| ---------- | ------------------------------------- | ---------------------------------------------------- |
| Tab bar    | `CompactTabBar` flotante (NativeTabs) | Android: `CompactTabBar`; Web: `Tabs` de expo-router |
| Header     | GlassHeader → GlassSurface (glass)    | Solid header con TabHeaderColors                     |
| Iconos     | SF Symbols (via IconSymbol)           | MaterialIcons (via IconSymbol)                       |
| Safe area  | edges: ['top']                        | Gestionado por sistema                               |
| Responsive | Mobile portrait + iPad                | Breakpoints sm/md/lg activos en tablet y web         |

## Reglas

- Los colores de marca son institucionales — no saturar ni usar gradientes **fuera de Contigo**. Contigo es el único territorio donde se permiten gradientes cálidos (dorado, beige) y tipografía serif.
- El contraste debe ser alto: texto oscuro en fondos claros. Verificar en modo oscuro.
- Las sombras son sutiles en cards (`shadows.card`, opacity < 0.1) y prominentes en toasts/FABs (`shadows.overlay`) y hero (`shadows.hero`). Para cards destacadas con identidad usar `shadows.warm` o `shadows.cool` (tintadas).
- Glass morphism prefiere iOS (`GlassSurface.ios` con LiquidGlass/BlurView); Android tiene fondo sólido tintado, web usa `backdrop-filter`. Centralizado en `GlassSurface` — no replicar `isLiquidGlassAvailable()` en cada sitio.
- Los radios salen de `radii`, que está alineado a la rejilla de 4 px: `lg 16` para cards estándar, `xl 20` para destacadas, chips y heroes, `pillFull 999` solo para badges circulares y citation pills, `full 28` para FABs.
- Las animaciones usan native driver y son discretas (250–300ms) en UI general. Bouncy reservado para `CelebrationBurst` y confirmaciones. Cubic para meditación/contemplativo. Usar tokens de `constants/animations.ts`.
- Fuente del sistema siempre para UI general. `typography.serif` (Palatino) solo en textos contemplativos largos dentro de Contigo.
- Respetar la escala de fuente (`fontScale`) multiplicando los tamaños base.
- En web envolver pantallas internas con `PageContainer` para evitar layouts edge-to-edge en desktop. Usar `useResponsiveLayout()` para layouts de dos columnas cuando aporten.
- Colores duros (magic numbers) NO se permiten — siempre vía tokens de `constants/colors.ts`. Excepciones aceptadas: blanco y negro puros (`#fff`, `#000`), y un color dinámico del propio contenido (ej. `item.tintColor`, incluido en sombras tintadas).
