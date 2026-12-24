/**
 * Zoom hacia arriba de la hoja: si la canción cabe entera con sitio de sobra
 * (un «Aleluya» corto o «Salid al encuentro» en el iPad), la letra crece por
 * encima del tamaño elegido hasta llenar la pantalla. «Ahora tira para abajo
 * pero nunca se pasa de lo que el usuario configura… no pasa nada si tira
 * para arriba» (usuario, 12/12/2026). **Solo MCM Cantoral**: aquí
 * `SCALES_UP` va vacío y nada crece; el archivo está para que
 * `songSheetLayout.ts` y `songSheetPages.ts` sean los mismos en las dos apps.
 *
 * Es un trozo de `SHEET_LAYOUT_JS` (`utils/songSheetLayout.ts`), como
 * `SHEET_PAGES_JS`: usa sus `relayout`, `fitsWithin`, `columnRoom`,
 * `columnsUsed`. ES5 en un string (Hermes no guarda el código de las
 * funciones).
 *
 * Nunca con «1 columna» elegida a mano (ahí tampoco encoge), y nunca más
 * allá de `MAX_UP_PX`: una canción de cuatro líneas no se pinta a 80 px.
 * Lo mide el laboratorio (`node scripts/lab/atril.js`).
 */
export const SHEET_ZOOM_JS = `
  // ── Zoom hacia arriba: si sobra sitio, más grande ───────────────────────
  // En MCM App, vacío a propósito: la letra no pasa del tamaño elegido.
  var SCALES_UP = [];
  var MAX_UP_PX = 44;

  /** Las escalas de subir que caben en \`maxScale\` y no pasan de MAX_UP_PX. */
  function upScales(base, maxScale) {
    var out = [];
    for (var i = 0; i < SCALES_UP.length; i++) {
      var s = SCALES_UP[i];
      if (s <= maxScale && base * s <= MAX_UP_PX) out.push(s);
    }
    return out;
  }

  /**
   * La mayor de \`scales\` (de menor a mayor) con la que \`test\` da true, o 0.
   * Busca a saltos (con más letra nunca cabe mejor): unas tres pruebas en
   * vez de ocho, que cada una es maquetar entero.
   */
  function largestFitting(scales, test) {
    var lo = 0, hi = scales.length - 1, best = 0;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (test(scales[mid])) { best = scales[mid]; lo = mid + 1; }
      else hi = mid - 1;
    }
    return best;
  }

  /**
   * Una columna que ya cabe a su tamaño: la mayor letra con la que sigue
   * cabiendo entera. Lo de alrededor (título, márgenes) no crece, y la hoja
   * crece al menos como la letra: si con la regla de tres no cabe, no se
   * prueba.
   */
  function growSingle(sheet, limitH) {
    var base = parseFloat(getComputedStyle(sheet).fontSize) || 16;
    var h = sheet.getBoundingClientRect().height;
    if (!h) return;
    var spare = limitH - contentHeight() - (window.__SONG_VIEW_INSET__ || 0);
    var scales = upScales(base, (h + spare) / h);
    if (!scales.length) return;
    var tried = 0;
    var best = largestFitting(scales, function (s) {
      tried = s;
      sheet.style.fontSize = base * s + 'px';
      relayout();
      return fitsWithin(limitH);
    });
    if (best === tried) return;
    sheet.style.fontSize = best ? base * best + 'px' : '';
    relayout();
  }

  /**
   * A columnas, cabiendo ya al tamaño elegido: lo mismo, con las mismas
   * columnas. Se mira primero con el alto justo y la letra seguida (lo
   * barato, como \`tryColumns\`); repartir en columnas equilibradas solo con
   * la elegida, y si así no cabe, un paso menos.
   */
  function growColumns(sheet, limitH) {
    var k = parseInt(sheet.style.columnCount, 10) || 0;
    if (k < 2) return;
    var base = parseFloat(getComputedStyle(sheet).fontSize) || 16;
    var width = sheet.clientWidth;
    var room = columnRoom(sheet, limitH);
    if (room < 1) return;
    var scales = [];
    var ups = upScales(base, Infinity);
    for (var i = 0; i < ups.length; i++) {
      var fs = base * ups[i], gap = fs * 2.2;
      if (Math.floor((width + gap) / (fs * 19 + gap)) >= k) scales.push(ups[i]);
    }
    if (!scales.length) return;
    var best = largestFitting(scales, function (s) {
      var fs = base * s, gap = fs * 2.2;
      sheet.style.fontSize = fs + 'px';
      sheet.style.height = room + 'px';
      sheet.style.columnFill = 'auto';
      relayout();
      var colW = (sheet.clientWidth - (k - 1) * gap) / k;
      var ok = columnsUsed(sheet, colW, gap) <= k;
      sheet.style.height = '';
      sheet.style.columnFill = '';
      return ok;
    });
    for (var j = scales.indexOf(best); j >= 0 && best; j--) {
      sheet.style.fontSize = base * scales[j] + 'px';
      relayout();
      if (fitsWithin(limitH)) return;
    }
    sheet.style.fontSize = '';
    relayout();
  }
`;
