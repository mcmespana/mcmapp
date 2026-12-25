import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { localISO } from '@/utils/localDate';

/**
 * «Hoy» (`YYYY-MM-DD`, hora local) como estado: con la app abierta de un día
 * para otro nada vuelve a pintar, y la pantalla se quedaba en ayer. Se mira a
 * medianoche y al volver a primer plano (en el fondo los temporizadores no
 * corren).
 */
export function useToday(): string {
  const [today, setToday] = useState(() => localISO());
  useEffect(() => {
    const check = () => setToday(localISO());
    const now = new Date();
    const midnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      1,
    );
    const timer = setTimeout(check, midnight.getTime() - now.getTime());
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [today]);
  return today;
}
