// Sorteo de las asomadas de Carismochito: por dónde sale, cómo y cuándo.
//
// Antes salía siempre igual (un lateral y otro, a media altura, cada 45-90 s)
// y se veía el truco. Ahora cada asomada se sortea entera: borde (también por
// arriba y por abajo), punto del borde, inclinación, tamaño, cuánto se queda y
// cuánto tarda en volver, con alguna vuelta inmediata para pillar por sorpresa.
// Puro y con el azar inyectable, para poder probarlo.

export type PeekSide = 'left' | 'right' | 'top' | 'bottom';

export type PeekRoll = {
  side: PeekSide;
  /** Punto del borde, de 0 a 1 (altura en los laterales, ancho arriba/abajo). */
  along: number;
  /** Inclinación extra sobre la postura del borde, en grados. */
  tilt: number;
  /** Tamaño relativo. */
  scale: number;
  /** Tiempo asomado antes de retirarse. */
  holdMs: number;
};

type Rand = () => number;

/** Los laterales más a menudo: arriba y abajo tapan más la pantalla. */
const SIDE_WEIGHTS: readonly [PeekSide, number][] = [
  ['left', 3],
  ['right', 3],
  ['bottom', 2],
  ['top', 1],
];

/** Rango de cada borde: lejos de las esquinas y de la cabecera. */
const ALONG_RANGE: Record<PeekSide, [number, number]> = {
  left: [0.18, 0.72],
  right: [0.18, 0.72],
  top: [0.2, 0.8],
  bottom: [0.15, 0.85],
};

const between = (r: Rand, min: number, max: number) => min + r() * (max - min);

function pickSide(r: Rand, last: PeekSide | null): PeekSide {
  // Nunca dos veces seguidas por el mismo borde.
  const options = SIDE_WEIGHTS.filter(([s]) => s !== last);
  const total = options.reduce((sum, [, w]) => sum + w, 0);
  let target = r() * total;
  for (const [side, w] of options) {
    if (target < w) return side;
    target -= w;
  }
  return options[options.length - 1][0];
}

export function rollPeek(
  hunting: boolean,
  lastSide: PeekSide | null,
  r: Rand = Math.random,
): PeekRoll {
  const side = pickSide(r, lastSide);
  const [aMin, aMax] = ALONG_RANGE[side];
  return {
    side,
    along: between(r, aMin, aMax),
    tilt: between(r, -22, 22),
    scale: between(r, 0.8, 1.25),
    holdMs: hunting ? between(r, 1800, 3600) : between(r, 1400, 2800),
  };
}

/**
 * Cuánto tarda en volver. Casi siempre un rato largo, a veces muy poco y, de
 * vez en cuando, vuelve casi enseguida por otro borde («¿lo has visto?»).
 */
export function rollGap(hunting: boolean, r: Rand = Math.random): number {
  const kind = r();
  if (kind < 0.12) return between(r, 2500, 5000);
  if (kind < 0.4)
    return hunting ? between(r, 8000, 16000) : between(r, 18000, 35000);
  return hunting ? between(r, 18000, 50000) : between(r, 40000, 110000);
}
