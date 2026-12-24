# Cantoral — Arreglos (`{arr: ...}`)

Anotaciones de **arreglo** dentro de las canciones del cantoral: indicaciones sutiles
sobre cómo se interpreta una parte ("esta estrofa la cantan Ana y Sara", "aquí entran
los violines", "intro solo guitarra", dinámicas, entradas de voces, etc.).

## Directiva

```
{arr: TEXTO LIBRE}
```

- Es una **directiva propia** del cantoral MCM. ChordPro **no** define una directiva
  estándar para esto (solo `{comment}`/`{c}` y `{comment_italic}`/`{ci}`, que usamos para
  comentarios normales). Por eso adoptamos `{arr:}`, explícita y específica de "arreglos".
- El texto es libre. Una directiva `{arr: ...}` por anotación.
- Colócala en su **propia línea**, justo encima de la línea/sección a la que se refiere.

### Ejemplo

```
{title: Ejemplo}
{arr: Intro: solo guitarra}
[C]Esta es la pri[G]mera estrofa
{arr: Esta parte la cantan Ana y Sara}
[Am]y aquí entran los [F]violines
```

## Cómo se ve en la app

- El texto del arreglo se muestra **alineado a la derecha**, en cursiva, algo más pequeño
  que la letra y en color de acento (rojo MCM `#E15C62`; en modo oscuro `#FF8A80`), con un
  prefijo `"| "` delante. Es deliberadamente sutil: complementa la letra sin competir con
  ella. La alineación a la derecha y la barra `|` son los rasgos que lo hacen identificable
  de un vistazo.
- **Activación (ON por canción):** cualquier canción que contenga `{arr:}` muestra los
  arreglos **activados por defecto**. Se pueden ocultar desde el botón flotante de ajustes
  (acción "Arreglos ON/OFF"), pero ese estado **no se persiste** ni se arrastra a otras
  canciones: al abrir otra canción con arreglos, vuelven a salir activados.
- **Indicación:** la acción "Arreglos" solo aparece en canciones que tienen arreglos.
  Cuando hay arreglos disponibles, el botón flotante muestra un pequeño indicador de color
  de acento (esquina superior izquierda), distinto del punto rojo de "modificaciones".
- **Alcance:** se muestran en el detalle de canción, en pantalla completa (presentación) y
  en la exportación a PDF de playlists.

## Añadir, cambiar y quitar arreglos desde la app (admin)

- **Quién:** los administradores (el mismo permiso que el editor de canciones).
- **Cómo:** **mantén pulsada** (~450 ms) una línea para poner un arreglo encima, o un
  arreglo que ya esté para cambiarlo o quitarlo (`components/ArrangementInputModal.tsx`,
  `hooks/useArrangementEditor.ts`). El texto se limpia: una sola línea y sin llaves. Desde
  esa misma hoja se puede avisar de un fallo en la línea.
- **Quien no es administrador**, con el mismo gesto, avisa de un fallo en esa línea
  (`hooks/useSongLineActions.tsx`, `utils/lineFault.ts`).
- **Al guardar:** se ve al instante y va por el editor de canciones (`saveSongContent` en
  `services/songEditorService.ts`); sin conexión con el NAS se queda en el móvil y se
  envía luego. Ya no pasa por `songs/ediciones` (2026-12-24).
- **Mapeo robusto:** en modo admin, la hoja de canción (`utils/songSheet.ts`) pinta cada
  línea con `data-line` = número de línea que da el parser, que es el de la línea en el
  ChordPro original (el preproceso de `useSongProcessor` no añade ni quita líneas). La
  transposición no mueve líneas, así que el índice es **transpose-invariante**. Antes se
  deducía contando filas del `HtmlDivFormatter` (`injectRowLineIndices`, ya borrado).

## Detalles técnicos (para mantenimiento)

- `utils/arrangements.ts` centraliza la lógica:
  - `hasArrangements(chordPro)` — detecta si hay `{arr:}`.
  - `preprocessArrangements(chordPro)` — convierte `{arr: T}` en `{comment: @@ARR@@T}`
    **antes** de parsear con ChordSheetJS (así el `HtmlDivFormatter` lo posiciona solo).
  - En la canción, la hoja (`utils/songSheet.ts`) reconoce el centinela y pinta
    `<div class="arrangement">` con el prefijo `"| "` (sin duplicarlo), alineado a la
    derecha.
  - `postProcessArrangementsHtml(html)` hace lo mismo sobre el HTML de `HtmlDivFormatter`,
    que solo sigue usando el PDF de la playlist.
- El toggle de visibilidad usa la clase `arr-hidden` en `<body>` (igual que `chords-hidden`),
  por lo que es un cambio **en vivo** sin reconstruir el HTML (`hooks/useSongProcessor.ts`).
- `utils/playlistPdfHtml.ts` aplica el mismo pre/post-proceso para el PDF.

---

## Prompt para el generador de archivos ChordPro

> Copia este texto en tu gestor/generador de archivos ChordPro para que sepa incorporar
> la directiva de arreglos:

```
Cuando una canción tenga una indicación de ARREGLO (quién canta una parte, qué instrumento
entra, dinámicas, entradas de voces, etc.), añádela con la directiva custom {arr: TEXTO} en
su propia línea, justo encima de la línea o sección a la que se refiere.

Reglas:
- Una directiva {arr: ...} por anotación. El texto es libre.
- No la confundas con {comment:} (que es para comentarios normales). Usa {arr:} solo para
  indicaciones de arreglo/interpretación.

Ejemplo:
{arr: Intro: solo guitarra}
[C]Primera [G]estrofa
{arr: Esta parte la cantan Ana y Sara}
[Am]segunda [F]parte
```
