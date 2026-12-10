/**
 * Duración ESTIMADA de una canción a partir de su letra (zona espejo: vale
 * igual para MCM App y MCM Cantoral). Es una cuenta gruesa para cuadrar un
 * repertorio («este bloque dura ~22 min»), no una medida: cuando haya medias
 * reales del directo (`docs/planes/fork-cantoral/11` §2) mandarán esas.
 *
 * Orden de prioridad:
 *  1. `{duration: 3:30}` / `{duracion: 3:30}` en la propia canción.
 *  2. Líneas de letra cantadas × 6 s, más 10 s de entrada. Un estribillo
 *     (`{soc}…{eoc}`) se canta tras cada estrofa, o tantas veces como lo
 *     llame `{chorus}`. `{tempo: N}` lo acelera o lo frena (100 = normal).
 */
import { parseDuration } from './songCategories';

const SECONDS_PER_LINE = 6;
const INTRO_SECONDS = 10;
const BASE_TEMPO = 100;
/** Ninguna canción de coro pasa de esto: lo que salga de más es un error de la cuenta. */
const MAX_SECONDS = 8 * 60;
/** El estribillo no se canta más de estas veces seguidas por estrofa. */
const MAX_CHORUS_PASSES = 4;

/** Líneas con letra de un trozo de ChordPro (sin acordes, marcado ni directivas). */
function lyricLine(raw: string): boolean {
  const text = raw
    .replace(/\[[^\]]*\]/g, '')
    .replace(/<\/?[iub]>/gi, '')
    .trim();
  return /\p{L}/u.test(text);
}

/**
 * Segundos estimados de la canción, o `null` si no hay letra que contar.
 * `content` es el ChordPro tal cual (con o sin marcado del cantoral).
 */
export function estimateSongSeconds(
  content: string | null | undefined,
): number | null {
  if (!content) return null;

  const explicit = content.match(
    /^\s*\{\s*(?:duration|duracion|duración)\s*:\s*([^}]+?)\s*\}/im,
  );
  if (explicit) {
    const d = parseDuration(explicit[1]);
    if (d !== null) return d;
  }

  const tempoMatch = content.match(/^\s*\{\s*tempo\s*:\s*(\d{2,3})\s*\}/im);
  const tempo = tempoMatch ? Number(tempoMatch[1]) : BASE_TEMPO;
  const factor = Math.min(1.5, Math.max(0.7, BASE_TEMPO / tempo));

  let inChorus = false;
  let inVerbatim = false;
  let stanza = 0; // líneas de la estrofa en curso
  let stanzas = 0; // estrofas (fuera de estribillo)
  let verseLines = 0;
  let chorusLines = 0;
  let chorusRefs = 0;

  const closeStanza = () => {
    if (stanza > 0) stanzas += 1;
    stanza = 0;
  };

  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();
    const dir = line.match(/^\{\s*([a-z_]+)/i)?.[1]?.toLowerCase();
    if (dir) {
      if (dir === 'soc' || dir === 'start_of_chorus') {
        closeStanza();
        inChorus = true;
      } else if (dir === 'eoc' || dir === 'end_of_chorus') {
        inChorus = false;
      } else if (dir === 'chorus') {
        chorusRefs += 1;
      } else if (/^start_of_(abc|tab|grid)$|^so[atg]$/.test(dir)) {
        inVerbatim = true;
      } else if (/^end_of_(abc|tab|grid)$|^eo[atg]$/.test(dir)) {
        inVerbatim = false;
      }
      continue;
    }
    if (inVerbatim) continue;
    if (line === '') {
      if (!inChorus) closeStanza();
      continue;
    }
    if (!lyricLine(line)) continue;
    if (inChorus) chorusLines += 1;
    else {
      verseLines += 1;
      stanza += 1;
    }
  }
  closeStanza();

  if (verseLines + chorusLines === 0) return null;

  // Veces que se canta el estribillo: las que lo llaman, o una por estrofa
  // (si hay estrofas) o una sola.
  const chorusPasses =
    chorusLines === 0
      ? 0
      : Math.min(
          MAX_CHORUS_PASSES,
          chorusRefs > 0 ? chorusRefs + 1 : Math.max(1, stanzas),
        );
  const lines = verseLines + chorusLines * chorusPasses;
  const seconds = Math.round(
    (INTRO_SECONDS + lines * SECONDS_PER_LINE) * factor,
  );
  return Math.min(MAX_SECONDS, seconds);
}
