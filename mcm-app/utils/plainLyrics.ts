/** La letra sola de un ChordPro, para copiarla: los estribillos en mayúsculas. */
export function plainLyrics(chordPro: string): string {
  const text = chordPro
    .replace(/\{soc\}/gi, '{start_of_chorus}')
    .replace(/\{eoc\}/gi, '{end_of_chorus}')
    .replace(
      /\{start_of_chorus\}([\s\S]*?)\{end_of_chorus\}/gi,
      (_match, inner) =>
        `{start_of_chorus}${String(inner).toUpperCase()}{end_of_chorus}`,
    )
    .replace(/\[[^\]]+\]/g, '')
    .replace(/\{[^}]+\}\n?/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n');
  return text
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/\n{2,}/g, '\n\n')
    .trim();
}
