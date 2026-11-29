// utils/panueloGate.ts
//
// ¿Está el pañuelo virtual disponible para esta persona? Mismo patrón que
// Carismochito (`utils/carismochitoGate.ts`): un interruptor de tres
// posiciones en `/profileConfig`, `global.panuelo`, que se cambia sin build ni
// OTA.
//
//   `global.panuelo`        | modo tester apagado | modo tester encendido
//   `off`                   | NO                  | NO
//   `alpha`                 | NO                  | SÍ
//   `all` (por defecto)     | SÍ                  | SÍ
//
// Lanzado (2026-11-29): ausente vale `all`, así que lo ve todo el mundo sin
// tocar Firebase. `alpha` lo vuelve a esconder en el Laboratorio; `off` es la
// vuelta atrás de emergencia.

export type PanueloFlag = 'off' | 'alpha' | 'all';

export function parsePanueloFlag(value: unknown): PanueloFlag {
  return value === 'off' || value === 'alpha' ? value : 'all';
}

export function isPanueloAvailable({
  flag,
  testerMode,
}: {
  flag: PanueloFlag;
  testerMode: boolean;
}): boolean {
  if (flag === 'off') return false;
  if (flag === 'all') return true;
  return testerMode;
}
