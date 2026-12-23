/**
 * Partes plegadas («Otras estrofas», las que no se suelen cantar). En el
 * `.cho` son una estrofa ESTÁNDAR con su etiqueta y una marca de extensión
 * que otros lectores ChordPro ignoran (la especificación reserva las
 * directivas `x_…` para esto y pide que no den ni aviso):
 *
 *     {start_of_verse: label="Otras estrofas"}
 *     {x_mcm_collapsed}
 *     …letra…
 *     {end_of_verse}
 *
 * Un lector cualquiera las enseña como una estrofa más; aquí salen
 * plegadas tras su etiqueta. `markFoldedEnvs` (lo llama `parseChordPro`)
 * cambia apertura y cierre por comentarios y `buildSheet` los lee. Deja el
 * mismo número de líneas.
 */
export const FOLD_SENTINEL = '@@FOLD@@';
export const FOLD_END_SENTINEL = '@@FOLDEND@@';
export const FOLD_DIRECTIVE = 'x_mcm_collapsed';
export const FOLD_DEFAULT_LABEL = 'Otras estrofas';
const ENV_START_RE =
  /^\s*\{\s*start_of_(chorus|bridge|verse)\s*(?::\s*(.*?))?\s*\}\s*$/i;
const ENV_END_RE = /^\s*\{\s*end_of_(chorus|bridge|verse)\s*\}\s*$/i;
const FOLD_MARK_RE = /^\s*\{\s*x_mcm_collapsed\s*\}\s*$/i;

/** Etiqueta de un `{start_of_verse …}`: `label="…"` o el texto suelto. */
function envLabel(arg: string): string {
  const a = arg.trim();
  const m = a.match(/\blabel\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  if (m) return (m[1] ?? m[2] ?? '').trim();
  return /^\w+\s*=/.test(a) ? '' : a;
}

export function markFoldedEnvs(text: string): string {
  if (!/x_mcm_collapsed/i.test(text)) return text;
  const lines = text.split('\n');
  let env: { at: number; label: string; folded: boolean } | null = null;
  for (let i = 0; i < lines.length; i++) {
    const st = ENV_START_RE.exec(lines[i]);
    if (st) {
      env =
        st[1].toLowerCase() === 'verse'
          ? { at: i, label: envLabel(st[2] ?? ''), folded: false }
          : null;
      continue;
    }
    if (!env) continue;
    if (FOLD_MARK_RE.test(lines[i])) {
      env.folded = true;
      continue;
    }
    if (ENV_END_RE.test(lines[i])) {
      if (env.folded) {
        lines[env.at] = `{comment: ${FOLD_SENTINEL}${env.label}}`;
        lines[i] = `{comment: ${FOLD_END_SENTINEL}}`;
      }
      env = null;
    }
  }
  return lines.join('\n');
}

/**
 * HTML de la parte plegada que empieza en `sections[i]` (UNA `<section>`,
 * como las repeticiones, así el paginado la trata como un bloque, con un
 * `<details>` cerrado dentro) y cuántas secciones se lleva.
 */
export function foldGroupHtml<
  T extends { fold?: string; breakBefore: 0 | 1 | 2; lines: unknown[] },
>(sections: readonly T[], i: number, body: (s: T) => string) {
  const s = sections[i];
  let n = 1;
  while (i + n < sections.length && sections[i + n].fold === s.fold) n++;
  const inner = sections
    .slice(i, i + n)
    .map(
      (r) =>
        `<div class="extra-one${r.breakBefore === 2 ? ' gap2' : ''}">${body(r)}</div>`,
    )
    .join('');
  const gap =
    s.breakBefore === 2 ? ' gap2' : s.breakBefore === 0 ? ' gap0' : '';
  const html =
    `<section class="sec verse extra${gap}" data-i="${i}" data-n="${n}">` +
    `<details class="extra-fold"><summary><span class="lbl">${s.fold}</span>` +
    `</summary>${inner}</details></section>`;
  return { html, n };
}

export const isFoldSentinel = (v: string) =>
  v.startsWith(FOLD_SENTINEL) || v.startsWith(FOLD_END_SENTINEL);

/** Etiqueta de la parte que abre el centinela, o `null` si lo que cierra. */
export const foldFromSentinel = (v: string): string | null =>
  v.startsWith(FOLD_END_SENTINEL)
    ? null
    : v.slice(FOLD_SENTINEL.length).trim() || FOLD_DEFAULT_LABEL;
