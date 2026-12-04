# PLAN_DISENO.md — Unificar el diseño hacia un solo sitio

> **Estado:** 🟡 en curso. Creado el 2026-09-02 al escribir
> [`design.md`](../../design.md); dos pasadas ejecutadas el 2026-09-02/03.
>
> **Qué es:** la lista de incoherencias reales de diseño detectadas **con
> evidencia en el código**, más las mejoras que conviene meter de paso, con el
> destino elegido para cada una.
>
> **Cuándo se ejecuta:** bolsa oportunista. Es la tarea de "me sobran tokens"
> alternativa a subir cobertura (`docs/desarrollo/COBERTURA.md`) cuando el
> usuario prefiera tocar diseño.
>
> **Regla al ejecutar:** una tarea = un commit = tachar su casilla aquí. Si
> cambia una **regla**, actualiza `design.md`; si cambia un **valor**,
> `docs/desarrollo/DESIGN.md`.

---

## Lo que hay que saber antes de tocar nada

**Tres veces en este plan el token resultó ser el raro, no el código.** Es el
patrón que más se repite y conviene tenerlo delante:

1. `brand.success` y `brand.warning` se llamaban como estados, pero pintaban la
   pantalla de Reflexiones y las estrellas de valoración.
2. `constants/typography.ts` declaraba siete tamaños y los cinco más usados del
   repo no estaban. Por eso lo importaban 6 ficheros y había 666 `fontSize` a
   mano: un token que no cubre tu caso no se usa, se rodea.
3. La escala de **pesos** que yo mismo escribí (500 para acciones) aparecía en 3
   sitios; 600 y 700 sumaban 53.

**Antes de migrar 100 sitios a un token, cuenta cuántos sitios ya hacen otra
cosa.** Si la mayoría hace otra cosa, el que está mal es el token.

Y dos correcciones de diagnóstico mías, por si vuelven a aparecer:

- **No compares los dos hex de un par claro/oscuro entre sí.** Cada uno se mide
  contra SU fondo; que el oscuro sea "más oscuro" no significa nada.
- **Un color de marca como relleno está bien; como primer plano en oscuro, no.**
  Esa distinción faltaba y se coló en cinco pantallas.

---

## Norte: hacia dónde unificamos

1. **Un solo sitio para los tokens: `mcm-app/constants/*.ts`.** Las demás capas
   (`global.css`, el espejo del panel) **derivan** de ahí.
2. **Semántica antes que nombre bonito.** Un token se llama por lo que
   significa, no por dónde se usó primero ni por su tamaño relativo.
3. **StyleSheet es el motor de la app; `className` es la excepción.** No se
   migra a Tailwind: se evita que la capa CSS contradiga a la de RN.
4. **El panel mantiene su estética; solo espeja el color cuando representa a la
   app.** Detalle en `design.md` §9.
5. **Nada de "y ya que estoy".** Los archivos grandes siguen grandes (decisión
   del usuario, 2026-08-15).

---

## ✅ Hecho

Con su hallazgo, porque el hallazgo es lo que vale para la próxima vez.

| §       | Qué                   | Lo que se aprendió                                                                                                                        |
| ------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| A1      | Marca cromática       | `accent` NO había que renombrarlo (sí se usa como acento). Los que mentían eran `success`/`warning`                                       |
| A2      | Los dos amarillos     | `#FCD200` es marca, `#f4c11e` es cantoral. Regla escrita                                                                                  |
| A4      | Docblock de `colors`  | Nombraba dos excepciones que no declaraba                                                                                                 |
| A5      | Roles de color        | Los hex no eran colores sueltos: eran **pares** claro/oscuro sin token. De 1.363 hex a 865                                                |
| A6      | Colores sin dueño     | Eran roles: enlace, texto fuerte, secundario, destacado ámbar, verde de Carismochito                                                      |
| B       | Dos motores de estilo | `global.css` son nombres de HeroUI, no nuestro vocabulario. Test que impide que diverjan                                                  |
| C       | Tipografía            | Escala ampliada a lo que la app usa; pesos ajustados a la realidad. De 666 `fontSize` a 276                                               |
| D       | Sombras               | El nombre mentía: `lg` (0,3) era más fuerte que `xl` (0,18). Renombradas por función                                                      |
| E       | Radios                | De nueve escalones a siete, en la rejilla de 4 px. El `10` NO es deuda: es radio anidado                                                  |
| F1–3    | Responsive            | Había **dos** hooks; el que documentaba `DESIGN.md` tenía cero usos                                                                       |
| G1      | Espejo en el panel    | El selector de calendario ofrecía 20 pasteles con 3 colores de MCM enterrados                                                             |
| G2      | Panel oscuro-only     | Declaraba `darkMode: class` sin bloque `.dark`                                                                                            |
| H1      | Anillo de foco        | Puesto en `AppPrimaryButton`. **Revertido en `AppTextField`**: desplazaba el campo 1 px al escribir                                       |
| H2      | `EmptyState`          | No cumplía su propio contrato de paleta. Ahora sí, y tiene variante `compact`                                                             |
| H3      | Home                  | ❌ Nada que hacer: la nota del TODO llevaba tiempo describiendo una Home que ya no existe                                                 |
| H4      | Marca en oscuro       | **Bug real**: el azul de marca da 1,31:1 sobre el fondo oscuro. Cinco pantallas afectadas                                                 |
| H7      | Guardarraíles         | Cinco trinquetes de test: colores, tamaños, radios, contraste y marca-en-primer-plano                                                     |
| H11     | Pares "del revés"     | ❌ Mi diagnóstico era falso. Pero el contraste real sí estaba por debajo del mínimo, y se subió                                           |
| A6-bis  | `onColor()`           | La misma pregunta resuelta **cinco veces con cinco umbrales a ojo**. Ahora, por contraste real                                            |
| H10/H12 | `textStrong`          | Confirmado: sobraba. El "fuerte" era más CLARO que el cuerpo en los dos modos. **Token borrado**, sus 43 usos a `text`                    |
| —       | `capitalize` español  | `textTransform: 'capitalize'` capitaliza CADA palabra: «Jueves, 10 De Septiembre De 2026 A Las 14:32» en 4 sitios. Nace `capitalizeFirst` |
| E5      | Radios sueltos        | A medias: 53 de 112 eran círculos con el radio a mano (la mitad del lado). Los 60 que quedan hay que decidirlos uno a uno                 |
| F5      | `screenW >= 640`      | El onboarding se creía "ancho" 80 px antes que el resto: su corte a mano era 640 y el del hook es 720                                     |
| A3      | Los tres dorados      | No era cosmético: el acento pintaba TEXTO a 2,60:1. Nace `accentText`; la raya de la pestaña ya es el dorado de la sección                |

---

## ❌ Decidido que NO — no lo vuelvas a proponer

- **F4. Unificar las cuatro anchuras máximas.** Decisión del usuario
  (2026-09-03): _"no destruyas el layout del iPad, me gusta como está"_. La app
  limita el contenido a 640, 760, 960 o 1200 según la pantalla y **se queda
  así**.
- **H8. Capas de superficie en modo oscuro.** Iba a hacerlo y el test de
  contraste lo desaconsejó: dar color propio a las cards (`#3A3A3C`) deja el
  texto terciario encima en **3,48:1**. Arrastraría subir también el terciario,
  y entonces ya no es terciario. Lo de ahora —plano con hairline— se lee. Hay
  un test que avisa si alguien lo intenta.
- **E3. El `borderRadius: 10`.** No es deuda, es geometría: `SegmentedControl`
  lleva `padding: 2`, así que el radio interior es el exterior menos el hueco.
  Convertido en regla (`design.md` §5).

---

## 🟡 Pendiente

### Necesita un dispositivo (no se puede hacer a ciegas)

- [x] **H9. Verificar lo que ya cambió — hecho el 2026-09-09 EN WEB.** Las
      cinco pantallas, en claro y en oscuro, renderizadas de verdad (Chromium
      sobre `expo start --web`, con datos de cantoral inyectados en la caché
      local porque esta sesión no tiene credenciales de Firebase): Home,
      cantoral (categorías, lista y canción con acordes), Notificaciones,
      Contigo (home y evangelio), Más y Calendario. **Todo legible en los dos
      modos**, incluidos los controles de Notificaciones en oscuro, que era el
      bug de §H4.
      **El ámbar de las playlists NO se ha verificado**: `/playlist` lleva al
      cantoral y las playlists compartidas necesitan datos de nube que esta
      sesión no tiene. Se queda pendiente, y es lo único del §H9 que sigue sin
      mirar.
      Al hacerlo salieron **tres fallos que no eran de diseño** y que ninguna
      revisión de código había visto: `useAnimatedValue` no existe en
      `react-native-web` (se llevaba por delante TODO `BottomSheet` en web),
      la peer dependency `@gorhom/bottom-sheet` de heroui no estaba instalada
      (Notificaciones y Reflexiones petaban al montar, en cualquier
      plataforma) y una canción sin `filename` tumbaba su categoría entera.
      **Repaso en dispositivo físico: ✅ hecho por el usuario (2026-10-08)** —
      las pantallas de la pasada de diseño están bien.
- [x] **A6-quater. El tinte de las cabeceras nativas — hecho el 2026-10-08.**
      Nace el rol `headerTint` (`#1a1a1a` / `#FFFFFF`) con los MISMOS valores
      que estaban escritos a mano, así que no cambia un píxel y no hacía falta
      dispositivo. Aplicado en Fotos, Calendario, cabeceras de evento (iOS),
      lista de canciones y playlist. **Lo que NO se migró, a propósito:** los
      `'#1a1a1a'` fijos de Android/web en el cantoral y en `getTextColor` de
      eventos. No dependen del modo: son la tinta sobre la barra de COLOR del
      tab (amarillo del cantoral), y eso es `onColor(fondo)`, no este rol.

### Trabajo de abrir el fichero y decidir (sin regla general que aplicar)

- [x] **A6-quinquies. Los dos umbrales de brillo — hecho el 2026-10-17.**
      `EventHomeScreen` (`> 175`) y `SurveyBanner` (`> 200`) decidían a ojo; con
      el verde del Jubileo el umbral elegía texto blanco a 2,1:1. Ahora
      `utils/tintInk.ts`: `eventHeroColors(tint)` (la tinta del hero es
      `onColor(tint)`, la que más contrasta) y `fillForWhiteText(accent)` (el
      acento si el blanco se lee sobre él a 4,5:1 y, si no, el azul de marca,
      que es la decisión de diseño que pedía este punto). Test:
      `__tests__/tintInk.test.ts`.
- [x] **A6-sexies. Los verdes de Carismochito — hecho el 2026-10-17.** El modo
      tenía sus verdes escritos a mano por `CarismochitoDialogs`, el overlay, el
      HUD y la barra de pestañas. Todos salen ya de `CarismoColors`
      (`light`/`dark`/`glow`/`deep`/`deepEdge`/`abyss`/`inactive*`/`onDeep*`/
      `leaf`) y bajó el trinquete de colores.

- [ ] **A5.5. Los hex que quedan** (2026-10-09: `TransposeBottomSheet` y
      `SongFontBottomSheet` a cero, rediseñadas sobre `song-sheet/sheetKit`.
      2026-10-17: **gradientes de Contigo cerrados** — el fondo sale de
      `warm(isDark).bgGradient` y los CTA de `HABITS.*.grad`, en inicio,
      guardados y examen). Aquí se acabó lo mecánico: son hex cuyo
      VALOR coincide con un token pero cuyo PAPEL no (el mismo `#1C1C1E` es un
      gris de superficie en un sitio y "texto casi negro" en otro). Cambiarlo
      por un token mal nombrado es peor que dejarlo. Los que más tienen:
      `TransposeBottomSheet`, `SongFontBottomSheet`, `contigo/oracion`,
      `contigo/evangelio`, `onboarding`.
- [ ] **C6. Los 276 `fontSize`.** Tamaños fuera de escala (26, 20, 30, 9, 48…)
      o combinaciones con un peso que no es el del token.
- [ ] **E5. Los radios sueltos — a MEDIAS (2026-09-09; 2026-10-17: los 13/11/9/7
      de `SongMediaSheet` y los 5/6 de `PlaylistRow` pasan a `radii.*`).** Eran 112 (17 en
      `app/`, 95 en `components/`), no los ocho valores que decía esta línea.
      **53 cerrados**: los que no eran radios sino círculos, con el número
      escrito a mano como la mitad del lado (`width: 38, borderRadius: 19`,
      `height: 4, borderRadius: 2`). Todos a `radii.pillFull`, que pinta
      idéntico —RN recorta el radio a la mitad de la dimensión— y además no se
      rompe cuando el elemento cambia de tamaño. Verificado comparando las 20
      capturas al píxel antes y después.
      **2026-11-05: otros 20 ficheros decididos** (rama `claudito/area-nativa-estilo-plugin`):
      3 y 5 → `radii.xs`, 6 → `radii.sm`, 10/11/13 → `radii.md`, 15 → `radii.lg`
      (`SegmentedControl`, banners, hojas, modales del coro, Contigo, calendario…).
      Se dejan a propósito los de geometría decorativa: diálogos y overlay de
      Carismochito (26/30), `ComunicaLoader`, marco del QR, `PreviewChannelModal`,
      `MaterialPagesScreen` y `WordleScreen` (congelado), y los de 0/1/2.
      Antes de ese cierre: **Quedan 60** (6 en `app/`, 54 en `components/`) y son los de verdad
      difíciles: valores como 5, 6 o 13 que NO son la mitad de nada y que hay
      que decidir uno a uno entre el escalón de arriba y el de abajo — o dejar,
      si son geometría anidada como el `10` del §E3. Los topes del trinquete ya
      están bajados.
- [x] **F5. Hecho (2026-09-09).** Los dos `screenW >= 640` de
      `onboarding.tsx` pasan a `useResponsiveLayout().isWide`. Ojo al detalle
      que no decía esta línea: el corte del hook es **720** (`breakpoints.md`),
      así que el onboarding se creía "ancho" 80 px antes que el resto de la app
      y ahora cambia de layout a la vez que las demás pantallas.
- [ ] **Divergencia anotada: iconos del header de «Tu selección» en iOS.**
      `SelectedSongsScreen` pinta los botones de su header con
      `themeColors(isDark).headerTint` (casi negro / blanco) mientras que el
      resto del cantoral en iOS usa `cantoralHeaderTint` (amarillo en oscuro,
      `cantoralHeaderTintLight` en claro: `utils/cantoralHeader.ts`). En
      Android y web coinciden. No se ha tocado: decidir si «Tu selección» se
      alinea con el resto o si su header es deliberadamente más sobrio.
- [ ] **G3.** Auditoría de vocabulario app ↔ panel ↔ contratos.

### Área nativa de Comunica: rediseño (apuntado el 31/10/2026, sin pensar)

El propietario: «ahora mismo me gusta más en web que en nativo». Primero el MVP que funcione (monitores y
coordinación contra el middleware real); después, con calma y con créditos de sobra, **un rediseño con
cariño del área nativa entera**, mirando la web del plugin (`comunicaAreaPrivada`, `design.md` de allí) como
referencia de lo que gusta. No se arregla de paso: se piensa en una sesión propia, con capturas de las dos
lado a lado en móvil, y se decide qué se trae de la web (densidad, tarjetas, jerarquía, color de etapa).
Piezas y reglas actuales: `docs/desarrollo/AREA_NATIVA_DISENO.md`.

- **Rayas entre filas invisibles en oscuro** (apuntado el 27/11/2026, plan 18): las listas del área que separan
  filas dentro de una tarjeta con `t.separator` (`ContactRow`, `Section`, `ListCell`…) no se ven en oscuro, porque
  `separator` y `card` son el mismo gris. Las fichas nuevas del gestor usan `t.cardBorder`; unificar las demás
  (o subir el `separator` oscuro del área) en el rediseño, mirando capturas.

### Mejoras, sin prisa

- [ ] **H11. Texto blanco sobre el amarillo de marca.** `design.md` dice que
      un color de marca vale de relleno con texto blanco «en cualquier modo»,
      pero blanco sobre `yellow` (#FCD200) da ~1,4:1: no se lee. Se ve en la
      tarjeta «Autobuses» de los grupos de un evento (`GruposScreen`,
      `CATEGORY_CONFIG`). Hay que decidir: texto oscuro sobre amarillo (y
      corregir la regla de `design.md`) u otro relleno. Apuntado en la pasada
      Emil, tanda 3 (4/12/2026).

- [ ] **H10. Filas pulsables corridas en web.** En web, una fila con
      `PressableFeedback` + `PressableFeedback.Highlight` dentro de un
      contenedor con `gap` sale ~12 px más a la derecha que una fila quieta
      (el `Highlight` cuenta para el `gap`). Se ve en la pestaña de grupos de
      un evento (plan 07, 28/10). En el móvil no pasa. Arreglo comprobado en el plan 09:
      poner el `Highlight` el ÚLTIMO hijo de la fila. Falta aplicarlo a
      `PersonRow`, `NavRow`, `EventListRow` y las filas de `SessionPicker`.

- [x] **Muelles (`springs`) sin adoptar — hecho el 2026-11-08.** Ya lo usan
      los gestos (hoja, calendario, swipe de canción, PiP, toast…); el core
      `Animated` lo recibe traducido con `toCoreSpring` (`utils/gesturePhysics.ts`).
      Quedan 3 muelles a mano (trinquete `noLooseMotion`).
- [ ] **H1-ter.** `SegmentedControl` no tiene indicador de foco. Ahí el pulsado
      y el seleccionado ya compiten por el mismo espacio visual: hay que
      pensarlo, no copiar el patrón del botón.
- [ ] **H2-bis.** `ShareQrModal` no se migró a `EmptyState` a propósito: no es
      un vacío, es un aviso con su botón al lado. Revisar si merece otro patrón.
- [x] **H5. Un `Chip` canónico — hecho el 2026-09-18** (`components/ui/AppChip.tsx`).
      El censo contaba de más: eran tres patrones distintos y solo uno —el chip
      informativo teñido— estaba repetido (cinco veces). Detalle y lo que NO se
      migra, en `PLAN_UI_NATIVA.md` §5.
      De paso salió un bug de contraste de la familia del §H4: el texto era el
      color de la categoría a pelo y **cinco de seis no se leían en oscuro**
      (el morado, a 1,91:1). Nace `readableOn()`, la versión automática de lo
      que se hizo a mano con `accentText` en §A3.
- [x] **H6. Densidad de la lista de canciones — hecho el 2026-10-09.** Fila
      de 14 a 12 de padding vertical, lista agrupada redondeada como la
      portada, autor a `textSecondary` (estaba bajo el mínimo de contraste) y
      el tono transpuesto legible en oscuro. Lo que decía esta línea: Es la pantalla más usada y de
      las menos tokenizadas. Al migrarla (A5.5), revisar de paso altura de fila
      y jerarquía título/subtítulo/pill de tono.

- [ ] **P1 — Pañuelo virtual (anotado 2026-11-14, revisión de accesibilidad).**
      (a) El color amarillo sin seleccionar, en el selector de color de
      `app/panuelo.tsx`, no llega a 3:1 contra la tarjeta clara: necesita un
      borde, que es un valor nuevo. (b) El error de `PanueloRedeemSheet` va en
      `typography.subhead` y es texto que hay que leer: le toca `body`.
      (c) En un móvil de 320 pt, con letra normal, la barra superior no
      envuelve.

- [ ] **U1 — Mayúsculas con tracking hechas a mano en el cantoral (anotado
      2026-11-18, pase de `unslop-ui`).** design.md §4/§8: las etiquetas de
      sección van con `typography.sectionLabel`. Se saltan esa regla:
      `choirLabel` y `sectionTitle` de `components/playlist/choirSheetStyles.ts`,
      `label` de `ExportPdfModal`, `secHead` y las claves de la Ficha
      (`chip.label.toUpperCase()`) de `SongMediaSheet`, `speedHeading` de
      `SongFullscreenScreen`, `sectionTitle` de `PlaylistActionsBottomSheet` y
      los «Categorías» de `CategoriesScreen` (van en `overline`).
- [ ] **U2 — Emojis del cantoral: SE QUEDAN (decisión del usuario,
      2026-11-18).** El emoji del final de cada `categoryTitle` (Firebase
      `songs/*`), los de las etiquetas (`songs/tags`) y los de títulos como
      «✍️ Añadir arreglo» o «Reportar fallitos 🐛» no se quitan, aunque
      design.md §8 diga «nada de emoji como iconografía». Pendiente a futuro,
      sin prisa: valorar pasar categorías y etiquetas a `IconSymbol`. Tampoco
      se tocan las bromas del copy («está muuy guaaapoooo» del escáner de QR).
- [x] **U3 — Caracteres usados como icono en Comunica — hecho el
      2026-11-18.** Las flechas ‹ › del mes del calendario, la «✓» de «Ya lo
      tenemos…» (nueva prop `hintIcon` de `FormField`/`FieldHint`) y el «→» de
      «Revisarlo en Documentos» (`LockedRow` pinta el chevrón) son ya
      `IconSymbol`.

---

## Orden sugerido si hay un hueco

1. ~~A6-quater~~ hecho (2026-10-08), ~~A6-quinquies~~ y ~~A6-sexies~~ (2026-10-17).
   H9 verificado en dispositivo.
2. **C6**, **A5.5**, **E5** — revisión fichero a fichero.
3. **H1-ter**, **H5**, **H6** — mejoras.

**No propongas F4 ni H8**: están decididos que no, con su motivo arriba.
