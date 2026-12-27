/**
 * Modo atril de la hoja de una canción: páginas en vez de scroll (pantalla
 * completa con el ajuste, o el Atril del iPad cuando a columnas no cabe).
 *
 * Es un trozo de `SHEET_LAYOUT_JS` (`utils/songSheetLayout.ts`): va dentro
 * de su misma función, con sus variables y funciones (`relayout`, `SCALES`,
 * `post`…), y está aparte solo para que cada archivo se lea entero. Al final,
 * el sitio en la hoja (`mark`, `restore`, `reveal`). ES5 en un string (Hermes no guarda
 * el código fuente de las funciones). Zona espejo con MCM App.
 *
 * Lo que se ve de verdad, canción a canción y aparato a aparato, lo mide el
 * laboratorio: `node scripts/lab/atril.js` (`docs/desarrollo/LABORATORIO.md`).
 */
/**
 * CSS del atril que va con este script, dentro de `SHEET_CSS`: la estrofa
 * que pasa entera de página (`turn`), las notas de una repetición plegada y
 * el estribillo desplegado (`unfold`) donde no se lee entero. Ninguna regla
 * depende de su sitio en la hoja de estilos.
 */
export const SHEET_PAGES_CSS = `
  /* …y al pasar de página, entera si cabe en una: \`turn\` la lleva a la
     página siguiente (lo decide \`keepWhole\`). */
  body.paged .turn {
    break-before: column;
    -webkit-column-break-before: always;
  }
  /* Lo que cambia en una repetición plegada (un arreglo, un comentario):
     debajo de su línea, y solo con ella a la vista (usuario, 14/12/2026). */
  body:not(.compact):not(.auto-compact) .rep-notes,
  details.rep-fold[open] + .rep-notes { display: none; }
  .rep-notes > * + * { margin-top: var(--gap-line); }
  /* En páginas, un plegado en una página donde su estribillo no se lee
     entero se despliega (\`unfold\`, lo decide \`unfoldAlone\`): una vuelta,
     con «×2» en la etiqueta si eran dos seguidas. */
  .lbl .xn { display: none; letter-spacing: 0.02em; text-transform: none; opacity: 0.75; }
  body .sheet > .sec.rep.unfold > .rep-full { display: block; }
  body .sheet > .sec.rep.unfold > .rep-fold,
  body .sheet > .sec.rep.unfold > .rep-notes,
  body .sheet > .sec.rep.unfold .rep-one + .rep-one { display: none; }
  body .sheet > .sec.rep.unfold .lbl .xn { display: inline; }
`;

export const SHEET_PAGES_JS = `
  // ── Modo atril: páginas en vez de scroll ─────────────────────────────────
  // La hoja se reparte en columnas de la altura de la pantalla que se
  // desbordan hacia la derecha; una página son las columnas que caben a lo
  // ancho, y pasar de página es desplazar la hoja una pantalla. Las
  // secciones no se parten entre columnas (break-inside: avoid), así que una
  // página nunca corta una estrofa por la mitad salvo que no quepa entera.
  var page = 0, pageCount = 1, stride = 0;
  // Cómo quedó la última \`paginate\` (tamaño, columnas, alto, ventana):
  // lo reutiliza \`repage\`.
  var lastLay = null;

  function pager() { return document.querySelector('.pager'); }

  function indicator() {
    var el = document.querySelector('.pages-ind');
    if (!el) {
      el = document.createElement('div');
      el.className = 'pages-ind';
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    return el;
  }

  function showPage() {
    var sheet = document.querySelector('.sheet');
    if (!sheet) return;
    // Un \`scrollIntoView\` (o el navegador buscando el foco) puede desplazar
    // el contenedor aunque tenga overflow: hidden, y la página se ve movida.
    var wrap = pager();
    if (wrap && (wrap.scrollLeft || wrap.scrollTop)) { wrap.scrollLeft = 0; wrap.scrollTop = 0; }
    page = Math.max(0, Math.min(page, pageCount - 1));
    sheet.style.transform = 'translateX(' + (-page * stride) + 'px)';
    var ind = indicator();
    ind.hidden = pageCount < 2;
    ind.textContent = (page + 1) + ' / ' + pageCount;
    notifyPages();
  }

  // La pantalla necesita saber si la hoja va en páginas (para el número de
  // página y para no pasar de canción al deslizar entre páginas).
  // Durante un \`refit\` la hoja pasa por estados de paso (sin páginas y
  // luego con ellas): solo se avisa del final, al acabar. Avisar del de paso
  // («1 página» y enseguida «3») hacía que la pantalla cambiara dos veces de
  // modo en cada maquetación, y eso disparaba otra (usuario, 8/12/2026).
  var lastPages = '', fitting = false;
  function notifyPages() {
    if (fitting) return;
    var paged = document.body.classList.contains('paged');
    var key = paged ? page + '/' + pageCount : '0/1';
    if (key === lastPages) return;
    lastPages = key;
    post({ type: 'sheet-pages', page: paged ? page : 0, count: paged ? pageCount : 1 });
  }

  function goPage(delta) {
    if (!document.body.classList.contains('paged')) return false;
    var next = Math.max(0, Math.min(page + delta, pageCount - 1));
    if (next === page) return false;
    page = next;
    showPage();
    // Quien dirige en directo: «vamos por aquí» puede seguir a su página.
    post({ type: 'sheet-turn', page: page, first: firstSectionOnPage() });
    return true;
  }

  /**
   * \`data-i\` de la primera sección que empieza en esta página, o -1 si en
   * ella solo sigue la de la anterior: marcar esa devolvía a quien dirige a
   * la página donde empieza (revisión, 10/12/2026). Las notas no cuentan (un
   * arreglo suelto arriba de la página es el aviso de la estrofa).
   */
  function firstSectionOnPage() {
    var sheet = document.querySelector('.sheet');
    if (!sheet) return -1;
    var secs = sheet.querySelectorAll('section.sec[data-i]');
    for (var i = 0; i < secs.length; i++) {
      if (!shown(secs[i]) || secs[i].classList.contains('note')) continue;
      var p = pageOfEl(sheet, secs[i]);
      if (p === page) return +secs[i].getAttribute('data-i');
      if (p > page) break;
    }
    return -1;
  }

  function columnsUsed(sheet, colW, gap) {
    return Math.max(1, Math.round((sheet.scrollWidth + gap) / (colW + gap)));
  }

  /**
   * Alto que pueden tener como mucho las columnas para que la canción quepa
   * en \`limitH\` (lo que mira \`fitsWithin\`), contado por lo alto: lo de
   * encima de la hoja va sin el margen de la hoja (crece con la letra) y lo
   * de debajo, sin el suyo. Así nunca se queda corto con ningún tamaño. Lo
   * usa \`tryColumns\` para descartar columnas sin repartirlas.
   */
  function columnRoom(sheet, limitH) {
    var wrap = pager() || sheet;
    var s = sheet.getBoundingClientRect(), w = wrap.getBoundingClientRect();
    var cs = getComputedStyle(sheet);
    var pad = parseFloat(getComputedStyle(document.body).paddingBottom) || 0;
    var inset = window.__SONG_VIEW_INSET__ || 0;
    var top = s.top + (window.scrollY || 0) - (parseFloat(cs.marginTop) || 0);
    var below = Math.max(0, w.bottom - s.bottom - (parseFloat(cs.marginBottom) || 0));
    return limitH + 1 - inset - pad - top - below;
  }

  // Pasar de página a media estrofa obliga a leerla en dos pantallas (en
  // directo, con la página pasando sola o con el pedal, se pierde el hilo).
  // Si una estrofa empieza en la última columna de una página, sigue en la
  // siguiente y cabe entera en una, empieza en la siguiente… siempre que así
  // no salga una página más (usuario, 10/12/2026: de categoría para el 19).
  // Dentro de una misma página sí se parte entre columnas: nada de media
  // columna vacía.
  function clearTurns(sheet) {
    var t = sheet.querySelectorAll('.turn');
    for (var i = 0; i < t.length; i++) t[i].classList.remove('turn');
  }
  /**
   * Lo que no se parte al pasar de página: cada estrofa (y cada vuelta de un
   * estribillo repetido), con el arreglo suelto que la anuncia (\`.cue\`)
   * delante. \`head\` es lo que lleva \`turn\`; \`els\`, lo que se mide.
   */
  function wholeUnits(sheet) {
    var out = [], secs = sheet.querySelectorAll('section.sec'), cues = [];
    function unit(el) {
      var u = { head: cues.length ? cues[0] : el, els: cues.concat([el]) };
      cues = [];
      return u;
    }
    for (var i = 0; i < secs.length; i++) {
      if (!shown(secs[i])) continue;
      if (secs[i].classList.contains('cue')) { cues.push(secs[i]); continue; }
      var reps = secs[i].querySelectorAll('.rep-one'), any = false;
      for (var j = 0; j < reps.length; j++) {
        if (shown(reps[j])) { out.push(unit(reps[j])); any = true; }
      }
      if (!any) out.push(unit(secs[i]));
    }
    if (cues.length) out.push({ head: cues[0], els: cues });
    return out;
  }
  /** Columna (0…) de cada línea a la vista de \`unit\`, con su alto ocupado por columna. */
  function unitSpan(sheet, unit, col) {
    var s = sheet.getBoundingClientRect(), els = [], span = {}, first = -1, top = 0;
    for (var e = 0; e < unit.els.length; e++) {
      els = els.concat(Array.prototype.slice.call(lineEls(unit.els[e])));
    }
    for (var i = 0; i < els.length; i++) {
      var rs = els[i].getClientRects();
      for (var j = 0; j < rs.length; j++) {
        if (!rs[j].height) continue;
        var c = Math.floor((rs[j].left - s.left + 4) / col);
        var sp = span[c] || (span[c] = [rs[j].top, rs[j].bottom]);
        if (rs[j].top < sp[0]) sp[0] = rs[j].top;
        if (rs[j].bottom > sp[1]) sp[1] = rs[j].bottom;
        if (first < 0) { first = c; top = rs[j].top - s.top; }
      }
    }
    var last = first, h = 0;
    for (var k in span) {
      if (+k > last) last = +k;
      h += span[k][1] - span[k][0];
    }
    return { first: first, last: last, height: h, top: top };
  }
  /**
   * ¿Esta estrofa (columnas \`first\`…\`last\` de la tira, \`height\` de alto
   * sumando sus trozos, \`top\` desde arriba de su primera columna) debería
   * empezar en la página siguiente? Solo si pasa de página partida, empieza
   * en la última columna de la suya con algo encima (si no, quedaría una
   * columna entera vacía) y cabe entera en una página.
   */
  function turnsPage(sp, k, pageH) {
    if (sp.first < 0 || Math.floor(sp.first / k) === Math.floor(sp.last / k)) return false;
    if (sp.first % k !== k - 1 || sp.top < pageH * 0.1) return false;
    return sp.height <= k * pageH * 0.98;
  }
  /**
   * Devuelve \`moved\` (si ha movido alguna) y \`stuck\` (si queda alguna
   * partida porque moverla añadía una página).
   */
  function keepWhole(sheet, lay, pageH) {
    var col = lay.colW + lay.gap, k = lay.k, tried = [], any = false;
    for (var guard = 0; guard < 40; guard++) {
      var units = wholeUnits(sheet), moved = false;
      for (var i = 0; i < units.length; i++) {
        var u = units[i], head = u.head;
        if (tried.indexOf(head) >= 0 || head.classList.contains('turn')) continue;
        if (!turnsPage(unitSpan(sheet, u, col), k, pageH)) continue;
        head.classList.add('turn');
        if (Math.ceil(columnsUsed(sheet, lay.colW, lay.gap) / k) > lay.pages) {
          head.classList.remove('turn');
          tried.push(head);
          continue;
        }
        moved = true;
        any = true;
        break;
      }
      if (!moved) break;
    }
    return { moved: any, stuck: tried.length > 0 };
  }

  // ── Un estribillo plegado se lee en su página ───────────────────────────
  // Con los estribillos repetidos plegados, la página 3 podía quedarse con
  // «ESTRIBILLO · Cantad…» y el estribillo entero en la 1: había que tocar
  // para leerlo (usuario, 14/12/2026). Regla: una repetición va plegada
  // solo si en su misma página está el estribillo entero. Si no, la
  // primera de esa página se despliega (\`unfold\`: una vuelta, con su
  // «×2») y las demás de la página se leen en ella.
  function clearUnfolds(sheet) {
    var u = sheet.querySelectorAll('.sec.unfold');
    for (var i = 0; i < u.length; i++) u[i].classList.remove('unfold');
  }
  /** Página (0…) de la primera línea a la vista de \`el\`, con las columnas de \`lay\`. */
  function pageIn(sheet, el, lay) {
    var s = sheet.getBoundingClientRect(), col = lay.colW + lay.gap, ls = lineEls(el);
    for (var i = 0; i < ls.length; i++) {
      var rs = ls[i].getClientRects();
      for (var j = 0; j < rs.length; j++) {
        if (rs[j].height) return Math.floor(Math.floor((rs[j].left - s.left + 4) / col) / lay.k);
      }
    }
    return -1;
  }
  /** Despliega la primera repetición plegada que no se lee en su página; \`true\` si había una. */
  function unfoldOne(sheet, lay) {
    var c = document.body.classList;
    if (!c.contains('compact') && !c.contains('auto-compact')) return false;
    var reps = sheet.querySelectorAll('section.sec.rep[data-of]');
    if (!reps.length) return false;
    // Dónde se lee entero cada estribillo: el original y lo desplegado.
    var whole = {}, i, key, r;
    function add(k, el) {
      var p = pageIn(sheet, el, lay);
      if (p >= 0) whole[k][p] = true;
    }
    for (i = 0; i < reps.length; i++) {
      r = reps[i];
      key = r.getAttribute('data-of');
      if (!whole[key]) {
        whole[key] = {};
        var orig = sheet.querySelector('section.sec[data-i="' + key + '"]');
        if (orig && shown(orig)) add(key, orig);
      }
      var det = r.querySelector('details.rep-fold');
      if (r.classList.contains('unfold') || (det && det.open)) add(key, r);
    }
    for (i = 0; i < reps.length; i++) {
      r = reps[i];
      if (r.classList.contains('unfold') || !shown(r)) continue;
      var d = r.querySelector('details.rep-fold');
      if (d && d.open) continue;
      var p = pageIn(sheet, r, lay);
      if (p < 0 || whole[r.getAttribute('data-of')][p]) continue;
      r.classList.add('unfold');
      // Sus líneas estaban ocultas: se miden ahora por primera vez.
      relayout(r);
      return true;
    }
    return false;
  }
  /** ¿Hay repeticiones plegadas que mirar? (Vista compacta o columnas.) */
  function foldsToRead(sheet) {
    var c = document.body.classList;
    return (c.contains('compact') || c.contains('auto-compact')) &&
      !!sheet.querySelector('section.sec.rep[data-of]');
  }
  function unfoldAlone(sheet, lay) {
    var any = false;
    for (var g = 0; g < 24 && unfoldOne(sheet, lay); g++) any = true;
    return any;
  }

  // ── …y con scroll, en su pantalla ───────────────────────────────────────
  // Con scroll (el móvil con «Plegar estribillos repetidos»), la misma
  // regla con la pantalla en vez de la página: una repetición va plegada
  // solo si el estribillo entero y ella caben a la vez en la pantalla (lo
  // tiene justo encima). Si no, se despliega (\`unfold\`). Se decide al
  // maquetar, no al desplazarse: nada salta mientras se lee
  // (usuario, 19/12/2026: «si no, necesito poder verlo sí o sí»).
  function unfoldScrollOne(sheet, viewH) {
    var reps = sheet.querySelectorAll('section.sec.rep[data-of]');
    // Dónde empieza la copia entera más cercana por encima, por estribillo.
    var near = {}, i, r, key;
    for (i = 0; i < reps.length; i++) {
      r = reps[i];
      key = r.getAttribute('data-of');
      if (!(key in near)) {
        var orig = sheet.querySelector('section.sec[data-i="' + key + '"]');
        near[key] = orig && shown(orig) ? orig.getBoundingClientRect().top : null;
      }
      var det = r.querySelector('details.rep-fold');
      if (r.classList.contains('unfold') || (det && det.open)) {
        near[key] = r.getBoundingClientRect().top;
        continue;
      }
      if (!shown(r)) continue;
      if (near[key] !== null && r.getBoundingClientRect().bottom - near[key] <= viewH) continue;
      r.classList.add('unfold');
      relayout(r);
      return true;
    }
    return false;
  }
  function unfoldScroll(sheet) {
    if (!document.body.classList.contains('compact')) return false;
    if (!sheet.querySelector('section.sec.rep[data-of]')) return false;
    var inset = window.__SONG_VIEW_INSET__ || 0;
    // Un poco menos que la pantalla: la cabecera y la barra de abajo tapan.
    var viewH = Math.max(120, (window.innerHeight - inset) * 0.85);
    var any = false;
    for (var g = 0; g < 24 && unfoldScrollOne(sheet, viewH); g++) any = true;
    return any;
  }
  /**
   * \`keepWhole\` y luego \`unfoldAlone\`: mover una estrofa de página puede
   * dejar un plegado sin su estribillo, y desplegarlo mueve lo de detrás.
   * Se repite hasta que no hay nada que desplegar (solo se despliega, así
   * que acaba). Si despliega algo, \`moved\`: las páginas se cuentan otra vez.
   */
  function keepWholeRead(sheet, lay, pageH) {
    var whole = keepWhole(sheet, lay, pageH);
    for (var g = 0; g < 8 && unfoldAlone(sheet, lay); g++) {
      clearTurns(sheet);
      lay.pages = Math.ceil(columnsUsed(sheet, lay.colW, lay.gap) / lay.k);
      whole = keepWhole(sheet, lay, pageH);
      whole.moved = true;
    }
    return whole;
  }

  function paginate(sheet) {
    var body = document.body, wrap = pager();
    if (!wrap) return;
    resetColumns(sheet);
    sheet.style.transform = '';
    var cs = getComputedStyle(body);
    var padBottom = parseFloat(cs.paddingBottom) || 0;
    var top = wrap.getBoundingClientRect().top;
    // En iOS el detalle desplaza la hoja bajo la cabecera con un
    // contentInset que el documento no ve (\`__SONG_VIEW_INSET__\`).
    var inset = window.__SONG_VIEW_INSET__ || 0;
    var pageH = Math.max(120, window.innerHeight - inset - top - padBottom);
    var pref = colsPref();
    var base = parseFloat(getComputedStyle(sheet).fontSize) || 16;
    var width = wrap.clientWidth;
    // El tamaño de letra se ajusta un poco (hasta un 20 % menos) si así
    // salen MENOS páginas: «si me falta solo un poco para que quepa, que
    // quepa» (usuario, 10/12/2026). Nada de última página con dos líneas.
    // Y si cabe en una con sitio de sobra, más grande. Pasa con el
    // velo puesto o anclado al sitio: no se ve probar tamaños.
    function layoutAt(scale) {
      var fs = base * scale, gap = fs * 2.2;
      var k = Math.max(1, Math.min(3, Math.floor((width + gap) / (fs * 19 + gap))));
      if (pref > 0) k = Math.min(k, pref);
      var colW = (width - (k - 1) * gap) / k;
      sheet.style.fontSize = scale === 1 ? '' : fs + 'px';
      sheet.style.height = pageH + 'px';
      clearTurns(sheet);
      clearUnfolds(sheet);
      sheet.style.columnWidth = colW + 'px';
      sheet.style.columnGap = gap + 'px';
      // Varias columnas a la vista: el estribillo repetido se pliega… salvo
      // en una página donde no se lee entero (\`unfoldAlone\`).
      body.classList.toggle('auto-compact', k > 1);
      relayout();
      var cols = columnsUsed(sheet, colW, gap);
      var lay = { scale: scale, k: k, colW: colW, gap: gap, cols: cols, pages: Math.ceil(cols / k) };
      // Con estribillos plegados, las páginas que cuentan son las de
      // después de desplegar los que no se leen (y eso, después de pasar
      // las estrofas de página): si no, se elegiría el tamaño con páginas
      // que luego no son. Sin plegados, como siempre (más rápido).
      if (foldsToRead(sheet)) {
        lay.whole = keepWholeRead(sheet, lay, pageH);
        if (lay.whole.moved) lay.pages = Math.ceil(columnsUsed(sheet, colW, gap) / k);
      }
      return lay;
    }
    function settle(lay) { return lay.whole || keepWholeRead(sheet, lay, pageH); }
    var chosen = null, last = null;
    for (var si = 0; si < SCALES.length; si++) {
      last = layoutAt(SCALES[si]);
      // Más pequeña solo si ahorra páginas; por debajo del 86 %, solo si
      // así cabe en una o dos (una canción larga no se lee a lo lejos).
      if (!chosen || (last.pages < chosen.pages && (last.scale >= 0.86 || last.pages <= 2))) {
        chosen = last;
      }
      if (chosen.pages === 1) break;
    }
    // Cabe en una a su tamaño: lo más grande que siga cabiendo en una
    // (\`SHEET_ZOOM_JS\`; hasta \`MAX_UP_PX\`).
    if (chosen.scale === 1 && chosen.pages === 1 && pref !== 1) {
      var up = largestFitting(upScales(base, Infinity), function (s) {
        last = layoutAt(s);
        return last.pages === 1;
      });
      if (up) chosen = last = up === last.scale ? last : layoutAt(up);
    }
    if (chosen !== last) chosen = layoutAt(chosen.scale);
    var whole = settle(chosen);
    // Si aun así una estrofa pasa partida de página (moverla añadía una),
    // se prueba un poco más pequeña, hasta el 86 %, con las mismas páginas.
    if (whole.stuck) {
      var better = null;
      for (var ti = 0; ti < SCALES.length && !better; ti++) {
        if (SCALES[ti] >= chosen.scale || SCALES[ti] < 0.86) continue;
        var alt = layoutAt(SCALES[ti]);
        if (alt.pages > chosen.pages) continue;
        var altWhole = settle(alt);
        if (!altWhole.stuck) { better = alt; whole = altWhole; }
      }
      if (better) chosen = better;
      else { chosen = layoutAt(chosen.scale); whole = settle(chosen); }
    }
    // Mover una estrofa nunca añade páginas, pero puede quitar una (los
    // cortes se reparten de otra manera): se cuentan otra vez.
    if (whole.moved) {
      chosen.pages = Math.ceil(columnsUsed(sheet, chosen.colW, chosen.gap) / chosen.k);
    }
    stride = chosen.k * (chosen.colW + chosen.gap);
    pageCount = Math.max(1, chosen.pages);
    lastLay = {
      scale: chosen.scale, k: chosen.k, colW: chosen.colW, gap: chosen.gap,
      pageH: pageH, w: window.innerWidth, h: window.innerHeight
    };
    showPage();
  }

  /**
   * Las páginas otra vez, con las columnas y la letra de la última
   * \`paginate\`: algo ha crecido o encogido dentro (una partitura que se
   * abre o se pliega). Solo se recuentan las columnas y se mira que ninguna
   * estrofa pase partida: nada de probar tamaños ni medir cada palabra.
   */
  function repage(sheet) {
    var lay = lastLay;
    clearTurns(sheet);
    var cols = columnsUsed(sheet, lay.colW, lay.gap);
    var now = {
      scale: lay.scale, k: lay.k, colW: lay.colW, gap: lay.gap,
      cols: cols, pages: Math.ceil(cols / lay.k)
    };
    if (keepWholeRead(sheet, now, lay.pageH).moved) {
      now.pages = Math.ceil(columnsUsed(sheet, now.colW, now.gap) / now.k);
    }
    pageCount = Math.max(1, now.pages);
    showPage();
  }

  function unpaginate(sheet) {
    lastLay = null;
    clearTurns(sheet);
    clearUnfolds(sheet);
    sheet.style.height = '';
    sheet.style.columnWidth = '';
    sheet.style.columnGap = '';
    sheet.style.transform = '';
    page = 0; pageCount = 1;
    var ind = document.querySelector('.pages-ind');
    if (ind) ind.hidden = true;
    notifyPages();
  }

  // ── El sitio en la hoja ──────────────────────────────────────────────────
  // Volver a maquetar (plegar una partitura, otro tamaño de letra, la banda
  // del directo que crece al ir por libre, transponer…) no puede devolver a
  // la página 1 (usuario, 10/12/2026): se recuerda la primera línea que se
  // veía y, al acabar, se va a la página donde ha quedado.
  var markIdx = -1;
  function lineEls(sheet) {
    return sheet.querySelectorAll('.ln, .cm, .lbl, .abc, summary, .arrangement');
  }
  function shown(el) { return el.getClientRects().length > 0; }
  /** Página (0…) donde empieza \`el\`: su sitio en la tira de columnas. */
  function pageOfEl(sheet, el) {
    if (!stride) return 0;
    var r = el.getBoundingClientRect(), s = sheet.getBoundingClientRect();
    return Math.max(0, Math.min(pageCount - 1, Math.floor((r.left - s.left + 4) / stride)));
  }
  /** Índice de la primera línea a la vista (-1: la hoja está al principio). */
  function firstShownLine() {
    var sheet = document.querySelector('.sheet');
    if (!sheet || page <= 0 || !document.body.classList.contains('paged')) return -1;
    var els = lineEls(sheet);
    for (var i = 0; i < els.length; i++) {
      if (shown(els[i]) && pageOfEl(sheet, els[i]) >= page) return i;
    }
    return -1;
  }
  /** Antes de cambiar el contenido (transponer): recordar el sitio. */
  function mark() { markIdx = firstShownLine(); return markIdx; }
  function restore(idx) {
    if (idx < 0 || !document.body.classList.contains('paged')) return;
    var sheet = document.querySelector('.sheet');
    var els = lineEls(sheet);
    for (var i = Math.min(idx, els.length - 1); i >= 0; i--) {
      if (!shown(els[i])) continue;
      var p = pageOfEl(sheet, els[i]);
      if (p !== page) { page = p; showPage(); }
      return;
    }
  }

  /**
   * Lleva a la vista \`el\` (el directo: la sección que se canta). En páginas,
   * a la página donde empieza; devuelve \`false\` si la hoja va con scroll
   * (entonces lo hace quien llama, con \`scrollIntoView\`).
   */
  function reveal(el) {
    if (!el || !document.body.classList.contains('paged')) return false;
    var sheet = document.querySelector('.sheet');
    if (!sheet) return false;
    var p = pageOfEl(sheet, el);
    if (p !== page) { page = p; showPage(); }
    return true;
  }
`;
