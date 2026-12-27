/**
 * Inicio y Calendario sacan «hoy» de `useToday`: calculado al pintar (o dentro
 * de un `useMemo`), con la app abierta de un día para otro se quedaban en ayer.
 */
import fs from 'fs';
import path from 'path';

it.each(['app/(tabs)/(inicio)/index.tsx', 'app/screens/CalendarScreen.tsx'])(
  '%s usa useToday y no calcula hoy por su cuenta',
  (file) => {
    const src = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    expect(src).toMatch(/useToday\(\)/);
    expect(src).not.toMatch(/localISO\(\)/);
  },
);
