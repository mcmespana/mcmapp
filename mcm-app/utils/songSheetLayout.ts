/**
 * Estilos y maquetación de la hoja de una canción (HTML de `utils/songSheet.ts`).
 *
 * El CSS solo no basta para partir bien una línea que no cabe: el navegador
 * parte donde se acaba el hueco, y en una canción el sitio bueno es otro —
 * tras un punto o una coma, antes de una «y» o un «que», nunca detrás de un
 * artículo («la / felicidad»). `SHEET_LAYOUT_JS` corre dentro del WebView,
 * mide cada palabra y elige los cortes:
 *
 *  1. Pocos renglones (que la canción ocupe poco)…
 *  2. …cortando por frase y con trozos equilibrados (sin una palabra
 *     huérfana abajo). Solo se gasta un renglón más para no dejar un «de» o
 *     un «la» colgando al final.
 *
 * Si el script no corre (web a pantalla completa, que mete el HTML con
 * `innerHTML`), la línea se parte sola con `flex-wrap` por palabras enteras:
 * peor sitio, pero nunca a media palabra.
 *
 * En pantallas anchas (iPad), si la canción entera cabe a dos o tres columnas
 * sin hacer scroll, se reparte en columnas y los estribillos repetidos se
 * pliegan solos. Si no cabe, se queda en una (columnas con scroll obligan a
 * subir y bajar, justo lo que no se puede hacer con las manos en la
 * guitarra) y, si girando la pantalla cabría, lo avisa.
 *
 * Modo atril (`paged`, pantalla completa): páginas en vez de scroll, que se
 * pasan con un toque en el borde, deslizando o con un pedal Bluetooth.
 *
 * Columnas a elección (`cols-1` / `cols-2` / `cols-3` en el body; sin
 * ninguna, «Auto»): con 2 o 3 se reparte siempre así si caben a lo ancho.
 * Con `flow` (el Atril en iPad), si la canción no cabe entera ni a columnas,
 * se pasa sola a páginas de columnas (`autopaged`) en vez de quedarse en
 * una columna con scroll: el ancho del iPad no se tira.
 *
 * El script está escrito en ES5 dentro de un string a propósito: Hermes no
 * guarda el código fuente de las funciones, así que no se puede generar con
 * `fn.toString()`. Los tests lo evalúan tal cual (`__tests__/songSheetLayout`).
 */
import { SongSheetColors } from '@/constants/colors';
import { SHEET_PAGES_CSS, SHEET_PAGES_JS } from '@/utils/songSheetPages';
import { SHEET_ZOOM_JS } from '@/utils/songSheetZoom';

/** Variantes del estribillo. La primera es la de serie. */
export const CHORUS_STYLES = [
  { id: 'negrita', name: 'Negrita' },
  { id: 'raya', name: 'Raya' },
  { id: 'mayus', name: 'MAYÚS' },
  { id: 'clasico', name: 'Clásico' },
  { id: 'sangrado', name: 'Sangrado' },
] as const;
export type ChorusStyle = (typeof CHORUS_STYLES)[number]['id'];

/** Clases del `<body>` para una variante (las aplica el puente de estilos). */
export const CHORUS_STYLE_CLASSES = CHORUS_STYLES.map((c) => `ch-${c.id}`);

const L = SongSheetColors.light;
const D = SongSheetColors.dark;
const ST = SongSheetColors.stage;
const SU = SongSheetColors.sun;

export const SHEET_CSS = `
  body {
    --sh-text: ${L.text}; --sh-title: ${L.title}; --sh-chord: ${L.chord};
    --sh-muted: ${L.muted}; --sh-label: ${L.label};
    --sh-chorus-bar: ${L.chorusBar}; --sh-chorus-bg: ${L.chorusBg};
    --sh-filler: ${L.filler};
  }
  body.theme-dark {
    --sh-text: ${D.text}; --sh-title: ${D.title}; --sh-chord: ${D.chord};
    --sh-muted: ${D.muted}; --sh-label: ${D.label};
    --sh-chorus-bar: ${D.chorusBar}; --sh-chorus-bg: ${D.chorusBg};
    --sh-filler: ${D.filler};
  }
  /* Atril: «Escenario» (negro real) y «Sol» (contraste máximo). */
  body.sheet-stage {
    --sh-text: ${ST.text}; --sh-title: ${ST.title}; --sh-chord: ${ST.chord};
    --sh-muted: ${ST.muted}; --sh-label: ${ST.label};
    --sh-chorus-bar: ${ST.chorusBar}; --sh-chorus-bg: ${ST.chorusBg};
    --sh-filler: ${ST.filler};
  }
  body.sheet-sun {
    --sh-text: ${SU.text}; --sh-title: ${SU.title}; --sh-chord: ${SU.chord};
    --sh-muted: ${SU.muted}; --sh-label: ${SU.label};
    --sh-chorus-bar: ${SU.chorusBar}; --sh-chorus-bg: ${SU.chorusBg};
    --sh-filler: ${SU.filler};
  }
  .sheet {
    font-size: var(--song-font-size);
    color: var(--sh-text);
    margin-top: 0.4em;
    column-gap: 2.2em;
    column-rule: 1px solid var(--sh-filler);
    /* Ritmo vertical: el hueco dice qué separa a dos cosas.
       - Un renglón que continúa la misma línea del .cho: pegado (0).
       - Otra línea del .cho: --gap-line.
       - Una línea en blanco: --gap-sec.
       - Dos o más líneas en blanco, o entrar/salir de un estribillo:
         --gap-big (no el doble, pero se nota). */
    --gap-line: 0.34em;
    --gap-sec: 0.95em;
    --gap-big: 1.45em;
  }
  /* «Más aire»: lo mismo, más abierto. */
  body.airy .sheet { --gap-line: 0.5em; --gap-sec: 1.4em; --gap-big: 2.05em; }
  .sec { margin: 0; break-inside: avoid; position: relative; }
  .sec + .sec { margin-top: var(--gap-sec); }
  .sec.gap2,
  .sec.chorus, .sec.chorus + .sec,
  .sec.bridge, .sec.bridge + .sec { margin-top: var(--gap-big); }
  /* Un estribillo plegado es una sola línea: hueco normal, no de bloque. */
  body.compact .sec.rep:not(.gap2):not(.unfold),
  body.compact .sec.rep:not(.unfold) + .sec:not(.gap2),
  body.auto-compact .sec.rep:not(.gap2):not(.unfold),
  body.auto-compact .sec.rep:not(.unfold) + .sec:not(.gap2) {
    margin-top: var(--gap-sec);
  }
  /* Un arreglo suelto («| Solo: violín», \`.cue\`) anuncia la sección de
     detrás (\`.cued\`): va pegado a ella, con el hueco de bloque delante si
     ella lo lleva, y nunca solo al pie de una columna. (\`body .sheet >\`:
     manda también sobre el hueco del estribillo plegado.) */
  .sec.cue.cue-big { margin-top: var(--gap-big); }
  body .sheet > .sec.cue + .sec.cued { margin-top: var(--gap-line); }
  .sec.cue { break-after: avoid; -webkit-column-break-after: avoid; }
  .sheet > .sec:first-child { margin-top: 0; }
  .sec > * + *, .rep-one > * + *, .rep-fold > * + *, .extra-fold > * + * { margin-top: var(--gap-line); }
  .sec > .lbl + *, .rep-one > .lbl + * { margin-top: 0.2em; }
  .rep-one + .rep-one { margin-top: var(--gap-big); }
  .ln {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
  }
  /* En columnas y en páginas, una sección larga puede partirse entre dos
     columnas, pero nunca una línea por dentro (se separaba el «la» de «la
     comunidad alienta»), ni una etiqueta o un arreglo de lo que anuncian. */
  .ln, .cm, .arrangement, .lbl, summary { break-inside: avoid; }
  .lbl, .arrangement { break-after: avoid; }
  /* Una palabra más ancha que el renglón (con la letra grande en el móvil,
     «duerme...doooormidito») se parte entre sus sílabas en vez de salirse
     de la pantalla. */
  .w {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: flex-end;
    flex-shrink: 0;
    max-width: 100%;
  }
  .s { display: inline-flex; flex-direction: column; min-width: 0; }
  .c {
    color: var(--sh-chord);
    font-weight: 700;
    font-size: 0.92em;
    line-height: 1.2;
    white-space: pre;
    /* Hueco tras el acorde: «SOL7» sobre «a» no se pega al siguiente. */
    padding-right: 0.4em;
  }
  .t { display: flex; line-height: 1.34; min-height: 1.34em; white-space: pre; }
  /* Con el script en marcha (\`ov\`), el acorde no ocupa ancho: vuela sobre
     la letra y el script separa los que chocarían. */
  body.ov .ln.ly .c { width: 0; padding-right: 0; overflow: visible; }
  /* Un acorde más ancho que su sílaba a media palabra («acérca[SOL]te[SOL7].»)
     abre un hueco en la palabra: una raya tenue lo une, así se lee «te──.»
     como una sola palabra. Sin hueco, la raya mide cero. */
  .s.m > .t::after {
    content: '';
    flex: 1 1 0;
    min-width: 0;
    align-self: stretch;
    /* Sin márgenes: un margen ocuparía sitio aunque la raya mida cero. */
    background: linear-gradient(var(--sh-filler), var(--sh-filler))
      center 64% / calc(100% - 0.3em) 1.5px no-repeat;
  }
  .br { flex-basis: 100%; height: 0; }
  .w.cont {
    margin-left: var(--sh-cont-indent, 0.9em);
    /* Con la sangría, una palabra que se parte tampoco pasa del borde. */
    max-width: calc(100% - var(--sh-cont-indent, 0.9em));
  }
  .vn {
    align-self: flex-end;
    color: var(--sh-label);
    font-weight: 700;
    font-size: 0.78em;
    line-height: 1.7;
    min-width: 1.1em;
    margin-right: 0.35em;
  }
  .w.bis .t { color: var(--sh-muted); font-style: italic; }
  /* Marcado del cantoral: \`<i>\` 2ª voz, \`<u>\` altas/bajas, \`<b>\`
     énfasis. Distinguible también sin color (estilo y peso). */
  .t.mk-i { font-style: italic; color: var(--sh-muted); }
  .t.mk-u { text-decoration: underline; text-underline-offset: 0.18em; }
  .t.mk-b { font-weight: 700; }
  /* Anotación (\`[*CLAP]\`): va donde un acorde pero no lo es. */
  .c.an { font-weight: 600; font-style: italic; font-size: 0.78em; color: var(--sh-label); }
  .ln.co { gap: 0.15em 1em; }
  .ln.co .c { padding-right: 0; }
  .cn { color: var(--sh-muted); font-style: italic; line-height: 1.2; }
  .cm {
    color: var(--sh-muted);
    font-style: italic;
    font-size: 0.86em;
    white-space: pre-wrap;
    overflow-wrap: break-word;
    margin: 0;
  }
  .sec > .arrangement, .rep-one > .arrangement { margin-top: 0; margin-bottom: 0; }
  .sec > * + .arrangement, .rep-one > * + .arrangement { margin-top: var(--gap-line); }
  .sec.rep > .rep-fold { margin-top: 0; }
  .lbl {
    color: var(--sh-label);
    font-size: 0.6em;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    line-height: 1.4;
    margin: 0;
  }
  /* Estribillo: raya a la izquierda (en el margen, así la letra no se mueve
     de sitio) y un fondo que apenas se nota. */
  .sec.chorus {
    border-left: 3px solid var(--sh-chorus-bar);
    background: var(--sh-chorus-bg);
    padding: 0.35em 0.5em 0.3em 10px;
    margin-left: -13px;
    border-radius: 0 10px 10px 0;
  }
  .sec.bridge { border-left: 3px dashed var(--sh-chorus-bar); padding-left: 10px; margin-left: -13px; }
  /* Variantes del estribillo («Letra y vista» → Estribillo). La de serie
     es la raya; las demás suman negrita, mayúsculas o vuelven al estilo de
     cantoral de papel (sin raya, o sangrado). */
  body.ch-negrita .sec.chorus .t,
  body.ch-mayus .sec.chorus .t,
  body.ch-clasico .sec.chorus .t,
  body.ch-sangrado .sec.chorus .t { font-weight: 700; }
  body.ch-mayus .sec.chorus .t,
  body.ch-clasico .sec.chorus .t { text-transform: uppercase; }
  body.ch-clasico .sec.chorus,
  body.ch-sangrado .sec.chorus {
    border-left: 0;
    background: none;
    padding: 0;
    margin-left: 0;
    border-radius: 0;
  }
  body.ch-sangrado .sec.chorus { padding-left: 1.3em; }
  body.ch-nolabel .sec.chorus > .lbl,
  body.ch-nolabel .sec.chorus .rep-one > .lbl { display: none; }
  /* Vista completa / compacta: la repetición sale dos veces en el HTML y la
     clase del body decide cuál se ve (cambiar no recarga nada). En iPad, si
     la canción cabe entera a columnas, se pliega sola (\`auto-compact\`):
     el estribillo ya está a la vista. */
  body:not(.compact):not(.auto-compact) .rep-fold { display: none; }
  body.compact .rep-full, body.auto-compact .rep-full { display: none; }
  details.rep-fold,
  details.extra-fold { padding-top: 0.1em; padding-bottom: 0.1em; }
  details.rep-fold > summary,
  details.extra-fold > summary {
    list-style: none;
    display: flex;
    align-items: baseline;
    gap: 0.6em;
    cursor: pointer;
    min-height: 1.6em;
    -webkit-tap-highlight-color: transparent;
  }
  details.rep-fold > summary::-webkit-details-marker,
  details.extra-fold > summary::-webkit-details-marker { display: none; }
  details.rep-fold > summary .lbl,
  details.extra-fold > summary .lbl { margin: 0; font-size: 0.68em; white-space: nowrap; }
  details.rep-fold .x,
  details.extra-fold .x { opacity: 0.75; font-weight: 600; letter-spacing: 0.02em; text-transform: none; }
  details.rep-fold .pv,
  details.extra-fold .pv {
    flex: 1;
    min-width: 0;
    color: var(--sh-muted);
    font-size: 0.82em;
    font-style: italic;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  details.rep-fold[open] > summary,
  details.extra-fold[open] > summary { margin-bottom: 0.35em; }
  details.rep-fold[open] .pv,
  details.extra-fold[open] .pv { display: none; }
  /* Partes plegadas («Otras estrofas»): cerradas hasta que se abren. */
  details.extra-fold > summary::before { content: '\\25B8'; opacity: 0.6; }
  details.extra-fold[open] > summary::before { content: '\\25BE'; }
  .extra-one + .extra-one { margin-top: var(--gap-sec); }
  .extra-one.gap2 { margin-top: var(--gap-big); }
  /* Sin acordes: fuera los acordes, las líneas de solo acordes y las
     intros instrumentales enteras. */
  body.chords-hidden .c,
  body.chords-hidden .ln.co,
  body.chords-hidden .sec.instrumental { display: none !important; }
  body.chords-hidden .s.m > .t::after { display: none; }
  body.nums-hidden .vn { display: none; }
  body.chords-hidden .xc { display: none; }
  /* Modo atril (pantalla completa en páginas). */
  html:has(body.paged), body.paged { overflow: hidden; }
  body.paged .pager { overflow: hidden; }
  body.paged .sheet {
    column-fill: auto;
    column-rule: none;
    margin-top: 0;
    transition: transform 0.28s ease;
  }
  @media (prefers-reduced-motion: reduce) {
    body.paged .sheet { transition: none; }
  }
  /* En páginas, una estrofa larga sigue en la columna de al lado en vez de
     saltar entera y dejar media columna vacía (usuario, 10/12/2026). Nunca
     una línea por la mitad, ni la primera o la última de una sección solas.
     Una sección de UNA línea («Laralala…», los acordes de un instrumental)
     no lleva nada de esto: la regla de su primera línea y la de su última
     pasan al borde de la sección y la pegaban a la de antes y a la de
     después, y arrastraban a la columna siguiente las dos últimas líneas
     de la estrofa de antes, con media columna vacía (11/12/2026). */
  body.paged .sec { break-inside: auto; }
  body.paged .sec > .ln:first-child:not(:last-child),
  body.paged .sec > .lbl + .ln:not(:last-child),
  body.paged .rep-one > .lbl + .ln:not(:last-child) {
    break-after: avoid;
    -webkit-column-break-after: avoid;
  }
  body.paged .sec > .ln:last-child:not(:first-child),
  body.paged .rep-one > .ln:last-child:not(:first-child) {
    break-before: avoid;
    -webkit-column-break-before: avoid;
  }
${SHEET_PAGES_CSS}
  /* La cabecera se repite en cada página: en una sola línea (título, autor
     e insignias), que el alto es para la letra. */
  body.paged h1,
  body.paged .song-meta-author,
  body.paged .song-meta-keycapo {
    display: inline-flex;
    vertical-align: middle;
    margin: 0 0.7em 0.3em 0;
    padding: 0;
  }
  body.paged h1 { font-size: 1.1em; }
  body.paged .song-meta-author { font-size: 0.8em; }
  body.paged .song-meta-keycapo { gap: 4px; }
  body.paged .meta-badge { padding: 2px 9px; font-size: 0.72em; }
  body.paged .song-map { margin-bottom: 0.3em; }
  body.paged .sheet .sec.chorus,
  body.paged .sheet .sec.bridge,
  body.cols .sheet .sec.bridge { margin-left: 0; }
  /* Recolocar no es pasar página: sin barrido (\`no-anim\` mientras maqueta). */
  body.no-anim .sheet { transition: none !important; }
  /* Velo: la hoja nueva no se ve hasta que la maquetación se queda quieta
     (nada de verla a una columna, luego a dos, con la partitura abierta y
     luego plegada…). Lo quita el script; si no corre, el CSS a los 1,6 s. */
  body { transition: opacity 0.16s ease-out; }
  body.veil { opacity: 0; animation: sheet-unveil 0s linear 1.6s forwards; }
  @keyframes sheet-unveil { to { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { body { transition: none; } }
  .pages-ind {
    position: fixed;
    left: 50%;
    bottom: calc(var(--song-pad-bottom) * 0.35);
    transform: translateX(-50%);
    padding: 0.2em 0.8em;
    border-radius: 999px;
    background: var(--sh-chorus-bg);
    color: var(--sh-label);
    font-weight: 700;
    font-size: 0.8em;
    font-variant-numeric: tabular-nums;
    pointer-events: none;
  }
  .rot-hint {
    margin: 0.2em 0 0.6em;
    color: var(--sh-label);
    font-size: 0.8em;
    font-weight: 600;
  }
  /* Mapa de la canción («1 · E · 2 · E×2»), una línea discreta encima de
     la letra. Apagado de serie: lo enciende \`show-map\` en el body. */
  .song-map {
    display: none;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.15em 0.45em;
    margin: 0 0 0.6em;
    color: var(--sh-muted);
    font-size: calc(var(--song-font-size) * 0.8);
    font-weight: 600;
    line-height: 1.35;
    font-variant-numeric: tabular-nums;
  }
  body.show-map .song-map.mp-all { display: flex; }
  body.show-map.chords-hidden .song-map.has-alt { display: none; }
  body.show-map.chords-hidden .song-map.mp-lyr { display: flex; }
  .song-map .mp + .mp::before {
    content: '\\00b7';
    margin-right: 0.45em;
    font-weight: 400;
    opacity: 0.7;
  }
  .song-map .mp-e { color: var(--sh-label); }
  .song-map .mx { font-weight: 500; font-size: 0.85em; }
  /* Columnas (iPad, solo si la canción cabe entera sin scroll). */
  body.cols { padding-left: 28px; padding-right: 28px; }
  @media (min-width: 720px) {
    body.paged { padding-left: 28px; padding-right: 28px; }
  }
  body.cols .sheet .sec.chorus { margin-left: 0; }
  /* Páginas solas (\`flow\`, el Atril en iPad): si a columnas no cabe, en
     vez de una columna con scroll, columnas en páginas. El número de
     página lo pinta la pantalla (le llega con \`sheet-pages\`). */
  body.autopaged .pages-ind { display: none; }
  @media (min-width: 720px) {
    body.autopaged { padding-left: 28px; padding-right: 28px; }
  }
`;

/**
 * Maquetación en el WebView. Expone `window.__SONG_LAYOUT__`:
 *  - `refit()`: recoloca todo (columnas + cortes). Lo llama el puente de
 *    estilos tras cambiar letra, tamaño, acordes o vista.
 *  - `reflow(el?)`: lo justo cuando algo crece o encoge en su sitio (una
 *    partitura o un estribillo que se abre, los apuntes): mismas columnas y
 *    misma letra; `el`, si se acaba de abrir, queda a la vista.
 *  - `chooseBreaks`, `penalty`, `canRotate`, `turnsPage`: el algoritmo de
 *    cortes, el aviso de girar y si una estrofa pasa entera de página, para
 *    los tests (lo que se ve de verdad lo mide `node scripts/lab/atril.js`).
 */
export const SHEET_LAYOUT_JS = `
(function () {
  // ROW: lo que cuesta un renglón más. Un corte detrás de un artículo o
  // una preposición (WEAK) cuesta más que un renglón: antes «Hay muchas
  // formas / de orar,» que «Hay muchas formas de / orar,».
  var STRONG = 0, COMMA = 2, CONJ = 3, PREP = 5, PLAIN = 8, WEAK = 40, ROW = 24;
  var CONJ_RE = /^(y|e|o|u|ni|que|pero|porque|pues|como|cuando|donde|mientras|aunque|sino|si)$/;
  var PREP_RE = /^(a|al|ante|bajo|con|contra|de|del|desde|en|entre|hacia|hasta|para|por|seg\\u00fan|sin|sobre|tras)$/;
  // Detrás de estas no se corta: artículos, posesivos, clíticos,
  // preposiciones y nexos se quedan con la palabra que les sigue.
  var WEAK_RE = /^(el|la|los|las|lo|un|una|unos|unas|mi|mis|tu|tus|su|sus|nuestro|nuestra|nuestros|nuestras|vuestro|vuestra|me|te|se|nos|os|le|les|y|e|o|u|ni|que|a|al|de|del|en|con|por|para|sin|sobre|tras|desde|hasta|muy|tan|m\\u00e1s|no|ya)$/;

  function bare(t) {
    return t.toLowerCase().replace(/[^a-z\\u00e1\\u00e9\\u00ed\\u00f3\\u00fa\\u00fc\\u00f1]/g, '');
  }

  /** Coste de partir ENTRE la palabra prev y la palabra next. */
  function penalty(prev, next, nextHasChord) {
    var p = prev.replace(/\\s+$/, '');
    var bonus = nextHasChord ? -1 : 0;
    if (/[.;:!?\\u2026]['"\\u00bb\\u201d)\\]]*$/.test(p)) return STRONG + bonus;
    if (/[,\\u2014\\u2013-]['"\\u00bb\\u201d)\\]]*$/.test(p)) return COMMA + bonus;
    if (WEAK_RE.test(bare(p))) return WEAK;
    var n = bare(next);
    if (CONJ_RE.test(n)) return CONJ + bonus;
    if (PREP_RE.test(n)) return PREP + bonus;
    return PLAIN + bonus;
  }

  /**
   * Cortes óptimos. w: anchos de las palabras; pen[i]: coste de cortar tras
   * la palabra i; first/rest: ancho disponible del primer renglón y de los
   * siguientes (que llevan sangría); ov[i] (opcional): lo que un acorde
   * sobresale por la derecha si el renglón acaba en la palabra i. Devuelve
   * los índices de las palabras que empiezan renglón nuevo.
   */
  function chooseBreaks(w, pen, first, rest, ov) {
    var n = w.length, INF = 1e15, cost = [0], from = [0], i, j;
    for (j = 1; j <= n; j++) { cost[j] = INF; from[j] = 0; }
    for (i = 0; i < n; i++) {
      if (cost[i] >= INF) continue;
      var lim = i === 0 ? first : rest, sum = 0;
      for (j = i + 1; j <= n; j++) {
        sum += w[j - 1];
        if (sum > lim && j > i + 1) break;
        var width = sum + (ov ? ov[j - 1] : 0);
        if (width > lim && j > i + 1) continue;
        var last = j === n;
        var slack = Math.max(0, lim - width) / lim;
        var c = cost[i] + ROW + slack * slack * (last ? 12 : 20) +
          (last ? 0 : pen[j - 1]) + (j - i === 1 && n > 2 ? 6 : 0);
        if (c < cost[j]) { cost[j] = c; from[j] = i; }
      }
    }
    var out = [], k = n;
    while (k > 0) { var s = from[k]; if (s > 0) out.unshift(s); k = s; }
    return out;
  }

  function atomsOf(line) {
    var out = [], ch = line.children;
    for (var i = 0; i < ch.length; i++) if (ch[i].classList.contains('w')) out.push(ch[i]);
    return out;
  }
  function textOf(atom) {
    var ts = atom.querySelectorAll('.t'), s = '';
    for (var i = 0; i < ts.length; i++) s += ts[i].textContent;
    return s;
  }
  function chordsShown() { return !document.body.classList.contains('chords-hidden'); }

  function chordWidth(c) {
    var r = document.createRange();
    r.selectNodeContents(c);
    return r.getBoundingClientRect().width;
  }

  /**
   * Acordes que «vuelan»: un acorde ocupa su sitio encima de la letra, no al
   * lado, así que «SOL» sobre «a quien» no abre un hueco en «a». Solo cuando
   * dos acordes chocarían se ensancha la letra que hay entre ellos (y si es a
   * media palabra, una raya tenue la une). Calcula, por línea, cuánto
   * ensanchar cada trozo y cuánto sobresale el último acorde de cada palabra.
   * «breaks» (opcional): índices de palabra que empiezan renglón; dos acordes
   * en renglones distintos no chocan.
   */
  function chordPlan(atoms, gap, breaks) {
    var segs = [], segAtom = [], i, j;
    for (i = 0; i < atoms.length; i++) {
      var ss = atoms[i].querySelectorAll('.s');
      for (j = 0; j < ss.length; j++) { segs.push(ss[j]); segAtom.push(i); }
    }
    var tw = [], cw = [];
    for (i = 0; i < segs.length; i++) {
      tw.push(segs[i].querySelector('.t').getBoundingClientRect().width);
      var c = segs[i].querySelector('.c');
      cw.push(c ? chordWidth(c) : -1);
    }
    var startsRow = {};
    if (breaks) for (i = 0; i < breaks.length; i++) startsRow[breaks[i]] = true;
    var pad = [], last = -1, dist = 0;
    for (i = 0; i < segs.length; i++) {
      pad.push(0);
      var newRow = i > 0 && segAtom[i] !== segAtom[i - 1] && startsRow[segAtom[i]];
      if (newRow) { last = -1; dist = 0; }
      if (cw[i] >= 0) {
        if (last >= 0) {
          var need = cw[last] + gap - dist;
          if (need > 0.5) { pad[i - 1] += need; }
        }
        last = i; dist = 0;
      }
      dist += tw[i] + pad[i];
    }
    // Cuánto sobresale el acorde más a la derecha si el renglón acaba en
    // cada palabra (posiciones relativas: el número de estrofa delante no
    // cambia la diferencia).
    var ov = [], pos = 0, reach = 0;
    for (i = 0; i < segs.length; i++) {
      if (i > 0 && segAtom[i] !== segAtom[i - 1] && startsRow[segAtom[i]]) { pos = 0; reach = 0; }
      if (cw[i] >= 0) reach = Math.max(reach, pos + cw[i]);
      pos += tw[i] + pad[i];
      var endOfAtom = i === segs.length - 1 || segAtom[i + 1] !== segAtom[i];
      if (endOfAtom) ov[segAtom[i]] = Math.max(0, reach - pos);
    }
    return { segs: segs, tw: tw, pad: pad, ov: ov };
  }

  function applyPads(plan) {
    for (var i = 0; i < plan.segs.length; i++) {
      plan.segs[i].style.minWidth = plan.pad[i] > 0 ? (plan.tw[i] + plan.pad[i]) + 'px' : '';
    }
  }

  function relayout(root) {
    root = root || document;
    var lines = root.querySelectorAll('.ln.ly'), i, j;
    var body = document.body;
    var showChords = chordsShown();
    // Acordes volando solo con este script en marcha: sin él, cada acorde
    // ocupa su ancho y nunca se pisan.
    body.classList.toggle('ov', showChords);
    // 1) Quitar lo de la pasada anterior (solo escrituras).
    for (i = 0; i < lines.length; i++) {
      var brs = lines[i].querySelectorAll('.br');
      for (j = 0; j < brs.length; j++) brs[j].parentNode.removeChild(brs[j]);
      var cs = lines[i].querySelectorAll('.w.cont');
      for (j = 0; j < cs.length; j++) cs[j].classList.remove('cont');
      var ps = lines[i].querySelectorAll('.s');
      for (j = 0; j < ps.length; j++) ps[j].style.minWidth = '';
    }
    var probe = document.querySelector('.sheet');
    if (!probe) return;
    var fs = parseFloat(getComputedStyle(probe).fontSize) || 16;
    var indent = fs * 0.9, gap = fs * 0.4;
    // 2) Huecos entre acordes que chocarían, con la línea entera seguida.
    var items = [];
    for (i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line.clientWidth) continue;
      var atoms = atomsOf(line);
      items.push({ line: line, atoms: atoms, plan: showChords ? chordPlan(atoms, gap) : null });
    }
    for (i = 0; i < items.length; i++) if (items[i].plan) applyPads(items[i].plan);
    // 3) Medir palabras y elegir cortes.
    for (i = 0; i < items.length; i++) {
      var it = items[i], avail = it.line.clientWidth, widths = [], total = 0;
      for (j = 0; j < it.atoms.length; j++) {
        var wd = it.atoms[j].getBoundingClientRect().width;
        widths.push(wd); total += wd;
      }
      var ov = it.plan ? it.plan.ov : null;
      var tail = ov && ov.length ? ov[ov.length - 1] : 0;
      // El espacio final de cada palabra va dentro de su caja: también
      // cuenta para el salto, así que no hay tolerancia que valga.
      if (total + tail <= avail + 0.5 || it.atoms.length < 2) { it.breaks = null; continue; }
      var pens = [];
      for (j = 0; j < it.atoms.length - 1; j++) {
        var nextChord = showChords && !!it.atoms[j + 1].querySelector('.c');
        pens.push(penalty(textOf(it.atoms[j]), textOf(it.atoms[j + 1]), nextChord));
      }
      it.breaks = chooseBreaks(widths, pens, avail + 0.5, avail - indent + 0.5, ov);
    }
    // 4) Cortes, y huecos recalculados por renglón: dos acordes que han
    //    quedado en renglones distintos ya no necesitan separarse. Primero
    //    todas las escrituras y luego todas las medidas: medir línea a
    //    línea entre escritura y escritura obligaba al navegador a colocar
    //    la canción entera una vez por cada línea partida (a tres columnas,
    //    segundos en el iPad 6). Cada línea se mide igual que antes: con sus
    //    cortes puestos y sin sus huecos.
    var broken = [];
    for (i = 0; i < items.length; i++) {
      var t = items[i];
      if (!t.breaks || !t.breaks.length) continue;
      for (j = 0; j < t.breaks.length; j++) {
        var a = t.atoms[t.breaks[j]], el = document.createElement('span');
        el.className = 'br';
        a.parentNode.insertBefore(el, a);
        a.classList.add('cont');
      }
      if (t.plan) {
        var ps2 = t.plan.segs;
        for (j = 0; j < ps2.length; j++) ps2[j].style.minWidth = '';
        broken.push(t);
      }
    }
    for (i = 0; i < broken.length; i++) {
      broken[i].plan2 = chordPlan(broken[i].atoms, gap, broken[i].breaks);
    }
    for (i = 0; i < items.length; i++) if (items[i].plan2) applyPads(items[i].plan2);
    if (showChords) keepChordsIn(items);
  }

  /**
   * Un acorde que vuela por encima no ocupa ancho, así que el último de un
   * renglón puede salirse por la derecha y cortarse («Aaaaah» con cinco
   * acordes detrás, en el móvil a pantalla completa; 11/12/2026). Su trozo
   * pasa a medir lo que el acorde: la palabra no cabe y se parte ahí (\`.w\`
   * hace flex-wrap), con el acorde al principio del renglón siguiente. Solo
   * en las líneas que se salen: las demás no cambian.
   */
  function keepChordsIn(items) {
    var out = [], i, j;
    for (i = 0; i < items.length; i++) {
      var ln = items[i].line;
      if (ln.scrollWidth <= ln.clientWidth + 1) continue;
      var right = ln.getBoundingClientRect().left + ln.clientWidth;
      var cs = ln.querySelectorAll('.c');
      for (j = 0; j < cs.length; j++) {
        var r = ln.ownerDocument.createRange();
        r.selectNodeContents(cs[j]);
        var b = r.getBoundingClientRect();
        if (b.width && b.right > right + 1) out.push({ s: cs[j].parentNode, w: b.width });
      }
    }
    for (i = 0; i < out.length; i++) {
      var had = parseFloat(out[i].s.style.minWidth) || 0;
      out[i].s.style.minWidth = Math.max(had, out[i].w) + 'px';
    }
  }

  function fitsWithin(limitH) {
    // En iOS el detalle desplaza la letra con un contentInset nativo (bajo
    // el header transparente) que el documento no ve: SongDisplay lo deja
    // en __SONG_VIEW_INSET__ para restarlo aquí.
    var inset = window.__SONG_VIEW_INSET__ || 0;
    return contentHeight() + inset <= limitH + 1;
  }

  /**
   * Alto de lo que hay que ver (cabecera + hoja + margen de abajo). No vale
   * el scrollHeight del documento: nunca baja del alto de la pantalla, y al
   * simular la otra orientación hay que medir contra un alto menor.
   */
  function contentHeight() {
    var wrap = pager() || document.querySelector('.sheet');
    if (!wrap) return document.documentElement.scrollHeight;
    var pad = parseFloat(getComputedStyle(document.body).paddingBottom) || 0;
    return wrap.getBoundingClientRect().bottom + (window.scrollY || 0) + pad;
  }

  /**
   * Columnas en pantallas anchas (iPad), solo si así la canción cabe ENTERA
   * en la pantalla. Para conseguirlo puede achicar la letra hasta un 20 %;
   * si ni así cabe, una sola columna y al tamaño elegido. Con columnas, los
   * estribillos repetidos se pliegan solos (\`auto-compact\`): el estribillo
   * ya está a la vista en otra columna. En un móvil nunca caben dos
   * columnas, así que allí esto no hace nada.
   */
  var SCALES = [1, 0.92, 0.86, 0.8];
  function resetColumns(sheet) {
    document.body.classList.remove('cols');
    document.body.classList.remove('auto-compact');
    sheet.style.columnCount = '';
    sheet.style.fontSize = '';
  }
  /** Columnas pedidas: 1, 2 o 3 (\`cols-N\` en el body); 0 = «Auto». */
  function colsPref() {
    var c = document.body.classList;
    return c.contains('cols-1') ? 1 : c.contains('cols-2') ? 2 : c.contains('cols-3') ? 3 : 0;
  }
  /** ¿Caben dos columnas a lo ancho, aunque sea con la letra un 20 % menor? */
  function roomForColumns(sheet, viewW) {
    var base = parseFloat(getComputedStyle(sheet).fontSize) || 16;
    var small = base * SCALES[SCALES.length - 1];
    return viewW - 56 >= 2 * small * 19 + small * 2.2;
  }
  function tryColumns(sheet, limitH, viewW, pref) {
    var body = document.body;
    var base = parseFloat(getComputedStyle(sheet).fontSize) || 16;
    // Fuera antes de tocar nada si no caben dos columnas ni con la letra más
    // pequeña: cada intento es otra maquetación entera.
    if (!roomForColumns(sheet, viewW)) return false;
    // Con columnas el texto usa todo el ancho de la pantalla (sin el margen
    // que lo centra a 760 px): se mide ya con ese ancho.
    body.classList.add('cols');
    body.classList.add('auto-compact');
    var width = sheet.clientWidth;
    // Mirar a columnas equilibradas es lo caro: el navegador reparte la
    // letra probando alturas, y cada intento mide cada palabra varias veces
    // (en el iPad 6, unos 200 ms por intento, y son hasta ocho). Antes se
    // mira con el alto justo y la letra seguida —lo que no cabe pasa a
    // columnas de más—, que no reparte nada: si así no cabe en k columnas,
    // equilibradas tampoco (repartir no hace sitio). Solo si cabe se mira
    // como siempre, así que se elige lo mismo que antes (11/12/2026).
    var room = columnRoom(sheet, limitH);
    for (var si = 0; si < SCALES.length; si++) {
      var fs = base * SCALES[si], gap = fs * 2.2;
      var maxCols = Math.min(3, Math.floor((width + gap) / (fs * 19 + gap)));
      if (maxCols < 2) continue;
      sheet.style.fontSize = SCALES[si] === 1 ? '' : fs + 'px';
      // Con 2 o 3 pedidas, solo esas (o las que quepan a lo ancho).
      var fromK = pref > 1 ? Math.min(pref, maxCols) : 2;
      var toK = pref > 1 ? fromK : maxCols;
      for (var k = fromK; k <= toK; k++) {
        sheet.style.columnCount = String(k);
        if (room >= 1) {
          sheet.style.height = room + 'px';
          sheet.style.columnFill = 'auto';
          relayout();
          var colW = (sheet.clientWidth - (k - 1) * gap) / k;
          var over = columnsUsed(sheet, colW, gap) > k;
          sheet.style.height = '';
          sheet.style.columnFill = '';
          if (over) continue;
        } else {
          relayout();
        }
        if (fitsWithin(limitH)) return true;
      }
    }
    resetColumns(sheet);
    return false;
  }

  // ¿Tiene sentido avisar de girar? Solo en tablet: un móvil en horizontal
  // tiene sitio para muy pocas líneas, y un monitor no se gira (sin pantalla
  // táctil, nada de aviso; el admin del cantoral lo fuerza con
  // __SONG_ROTATE_HINT__ en su vista de iPad).
  function canRotate(w, h, touchPoints, forced) {
    if (Math.min(w, h) < 600) return false;
    return touchPoints > 0 || !!forced;
  }

  /**
   * ¿Cabría entera girando la pantalla? Se maqueta con el ancho y el alto
   * cambiados, se mira y se deshace.
   */
  function fitsRotated(sheet) {
    var w = window.innerWidth, h = window.innerHeight;
    var touch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
    if (!canRotate(w, h, touch, window.__SONG_ROTATE_HINT__)) return false;
    var root = document.documentElement;
    root.style.width = h + 'px';
    relayout();
    var ok = fitsWithin(w) || tryColumns(sheet, w, h, 0);
    root.style.width = '';
    resetColumns(sheet);
    return ok;
  }

  function setRotateHint(show) {
    var hint = document.querySelector('.rot-hint');
    if (!hint) return;
    hint.hidden = !show;
    if (show) {
      hint.textContent = '\u21bb Gira la pantalla: en ' +
        (window.innerWidth < window.innerHeight ? 'horizontal' : 'vertical') +
        ' se ve entera';
    }
  }

${SHEET_PAGES_JS}
${SHEET_ZOOM_JS}

  // ── Velo ─────────────────────────────────────────────────────────────────
  // La hoja llega con \`veil\` (invisible) y se enseña cuando la maquetación
  // lleva un rato quieta (o a los 1,2 s, pase lo que pase). Avisa con
  // \`sheet-ready\`: la pantalla la enseña entonces (cambio de canción).
  var settleTimer = null, revealed = false, bornAt = Date.now(), loadDone = false;
  function settle() {
    if (revealed) return;
    if (settleTimer) clearTimeout(settleTimer);
    settleTimer = setTimeout(unveil, loadDone || Date.now() - bornAt > 1000 ? 0 : 200);
  }
  /**
   * Quien pinta la hoja ya le ha mandado todo lo de la carga (estilo,
   * directo, apuntes): se enseña en cuanto acabe la maquetación en marcha,
   * sin esperar «por si llega algo más» (eran 200 ms en cada cambio de
   * canción). Sin este aviso (MCM App, la vista previa del admin), como
   * siempre.
   */
  function loaded() {
    loadDone = true;
    if (fits > 0 && !pending) settle();
  }
  function unveil() {
    if (revealed) return;
    revealed = true;
    if (document.body) document.body.classList.remove('veil');
    post({ type: 'sheet-ready' });
  }

  function refit() {
    fits++;
    fitting = true;
    var anchor = markIdx >= 0 ? markIdx : firstShownLine();
    markIdx = -1;
    var body = document.body;
    body.classList.add('no-anim');
    try {
      refitNow();
      restore(anchor);
    } finally {
      fitting = false;
      notifyPages();
      var sh = document.querySelector('.sheet');
      if (sh) void sh.offsetWidth;
      body.classList.remove('no-anim');
      settle();
    }
  }

  function refitNow() {
    var sheet = document.querySelector('.sheet');
    if (!sheet) return;
    var body = document.body;
    // Las páginas solas se deciden de nuevo en cada pasada (otro tamaño,
    // otra letra, la ventana girada…).
    if (body.classList.contains('autopaged')) {
      body.classList.remove('autopaged');
      body.classList.remove('paged');
    }
    if (body.classList.contains('paged')) {
      setRotateHint(false);
      paginate(sheet);
      return;
    }
    unpaginate(sheet);
    resetColumns(sheet);
    relayout();
    var pref = colsPref();
    if (pref === 1) { setRotateHint(false); unfoldScroll(sheet); return; }
    // Si cabe a su tamaño, crece mientras quepa (\`SHEET_ZOOM_JS\`).
    var fit = pref === 0 && fitsWithin(window.innerHeight);
    if (fit) growSingle(sheet, window.innerHeight);
    else if ((fit = tryColumns(sheet, window.innerHeight, window.innerWidth, pref)) && !sheet.style.fontSize) {
      growColumns(sheet, window.innerHeight);
    }
    if (fit) { setRotateHint(false); return; }
    if (body.classList.contains('flow') && roomForColumns(sheet, window.innerWidth)) {
      body.classList.add('autopaged');
      body.classList.add('paged');
      setRotateHint(false);
      // En páginas no hay scroll: si la hoja venía desplazada, arriba (si
      // no, en iOS la página podía quedar fuera de la vista, sin letra).
      if (window.scrollY && window.scrollTo) window.scrollTo(0, 0);
      paginate(sheet);
      return;
    }
    var rotate = pref === 0 && fitsRotated(sheet);
    relayout();
    setRotateHint(rotate);
    // Con scroll: un estribillo plegado solo si se lee en su pantalla.
    unfoldScroll(sheet);
  }

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    (window.requestAnimationFrame || setTimeout)(function () {
      pending = false;
      try { refit(); } catch (e) {}
    });
  }

  // ── Algo que crece o encoge en su sitio ─────────────────────────────────
  // Abrir o plegar una partitura (o un estribillo) cambia el alto de un trozo
  // y nada más: ni la letra ni el ancho. Maquetar entero era probar hasta
  // nueve tamaños midiendo cada palabra (en el iPad 6, más de un segundo) y
  // a veces cambiaba la letra de tamaño: se movía todo (usuario, 10/12/2026).
  // Aquí, lo justo: en páginas, las mismas columnas y la misma letra, solo
  // se recuentan las páginas; a columnas, nada mientras quepa entera; con
  // scroll, nada. \`el\` (lo que se acaba de abrir) queda a la vista.
  var fits = 0, light = null;
  function reflow(el) {
    if (light) {
      if (el) light.el = el;
      return;
    }
    light = { el: el || null, fits: fits };
    (window.requestAnimationFrame || setTimeout)(function () {
      var l = light;
      light = null;
      // Una maquetación entera en camino (o ya hecha) lo cubre todo.
      if (pending || l.fits !== fits) return;
      try { reflowNow(l.el); } catch (e) {}
    });
  }
  function reflowNow(el) {
    var sheet = document.querySelector('.sheet');
    if (!sheet) return;
    var body = document.body;
    if (!body.classList.contains('paged')) {
      markIdx = -1;
      if (body.classList.contains('cols') && !fitsWithin(window.innerHeight)) refit();
      return;
    }
    if (!lastLay || lastLay.w !== window.innerWidth || lastLay.h !== window.innerHeight) {
      refit();
      return;
    }
    fitting = true;
    var anchor = markIdx >= 0 ? markIdx : firstShownLine();
    markIdx = -1;
    body.classList.add('no-anim');
    try {
      repage(sheet);
      restore(anchor);
      if (el && shown(el)) {
        var p = pageOfEl(sheet, el);
        if (p !== page) { page = p; showPage(); }
      }
    } finally {
      fitting = false;
      notifyPages();
      void sheet.offsetWidth;
      body.classList.remove('no-anim');
    }
  }

  window.__SONG_LAYOUT__ = {
    refit: schedule,
    reflow: reflow,
    page: goPage,
    mark: mark,
    reveal: reveal,
    loaded: loaded,
    relayout: relayout,
    canRotate: canRotate,
    chooseBreaks: chooseBreaks,
    penalty: penalty,
    turnsPage: turnsPage,
    wholeUnits: wholeUnits,
    unfoldAlone: unfoldAlone,
    keepChordsIn: keepChordsIn,
    upScales: upScales, largestFitting: largestFitting
  };

  if (typeof document === 'undefined' || !document.addEventListener) return;
  setTimeout(unveil, 1300);
  // Solo si de verdad cambia el tamaño: iOS manda «resize» también sin
  // cambio (al animar la pantalla, al entrar un panel…) y cada maquetación
  // de más se ve como un parpadeo de la letra.
  var lastW = window.innerWidth, lastH = window.innerHeight;
  window.addEventListener('resize', function () {
    if (window.innerWidth === lastW && window.innerHeight === lastH) return;
    lastW = window.innerWidth; lastH = window.innerHeight;
    schedule();
  });
  // Pasar de canción: lo decide quien pinta la hoja (la pantalla completa
  // escucha «sheet-nav»; el resto lo ignora). Se avisa al pasar de la última
  // página o de la primera, y al deslizar en horizontal con scroll.
  function postNav(dir) { post({ type: 'sheet-nav', dir: dir }); }
  function post(payload) {
    var msg = JSON.stringify(payload);
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(msg);
      } else if (window.parent && window.parent !== window) {
        window.parent.postMessage(msg, '*');
      }
    } catch (e) {}
  }
  function pageOrNav(dir) {
    if (!goPage(dir)) postNav(dir);
  }
  // Atril: un toque en el tercio izquierdo vuelve atrás, en el resto
  // avanza; las flechas, AvPág/RePág, espacio e Intro hacen lo mismo (es lo
  // que mandan los pedales Bluetooth); y también se puede deslizar.
  document.addEventListener('click', function (e) {
    if (!document.body.classList.contains('paged')) return;
    // Ni un apunte ni una partitura: tocarlos abre lo suyo, no pasa página.
    if (e.target && e.target.closest && e.target.closest('summary, a, button, [data-ap], .abc-lbl, .abc-box')) return;
    // Soltar tras un toque largo (apunte, arreglo) no pasa página.
    if (window.__SONG_LONGPRESS_AT__ && Date.now() - window.__SONG_LONGPRESS_AT__ < 900) return;
    pageOrNav(e.clientX < window.innerWidth / 3 ? -1 : 1);
  });
  document.addEventListener('keydown', function (e) {
    var k = e.key;
    if (!document.body.classList.contains('paged')) {
      // Con scroll, las flechas laterales pasan de canción.
      if (k === 'ArrowRight' || k === 'ArrowLeft') postNav(k === 'ArrowRight' ? 1 : -1);
      return;
    }
    var d = k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Enter' ? 1
      : k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    pageOrNav(d);
  });
  var touchX = null, touchY = null;
  document.addEventListener('touchstart', function (e) {
    if (!e.touches || e.touches.length !== 1) return;
    touchX = e.touches[0].clientX; touchY = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (touchX === null || !e.changedTouches || !e.changedTouches.length) return;
    var dx = e.changedTouches[0].clientX - touchX;
    var dy = e.changedTouches[0].clientY - touchY;
    touchX = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      var dir = dx < 0 ? 1 : -1;
      if (document.body.classList.contains('paged')) pageOrNav(dir);
      else if (Math.abs(dx) > 80) postNav(dir);
    }
  });
  // Al desplegar un estribillo plegado, sus líneas se miden por primera vez;
  // en páginas, además, cambian las páginas (sin perder el sitio: se marca
  // en el toque, antes de que cambie nada).
  document.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('summary')) mark();
  }, true);
  document.addEventListener('toggle', function (e) {
    if (e.target && e.target.tagName === 'DETAILS') {
      try { relayout(e.target); } catch (err) {}
      if (document.body.classList.contains('paged')) reflow(e.target.open ? e.target : null);
    }
  }, true);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', schedule);
  } else {
    schedule();
  }
  // Una letra que llega tarde (una fuente web): otra pasada cuando acaba de
  // cargar, y solo entonces. \`fonts.ready\` se cumplía también sin ninguna
  // letra que cargar (las de la hoja son las del sistema): era maquetar la
  // canción entera otra vez por nada al abrirla (11/12/2026).
  if (document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener('loadingdone', schedule);
  } else if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(schedule);
  }
})();
`;
