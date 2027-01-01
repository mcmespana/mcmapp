// components/contigo/ContigoRemindersBackground.tsx
//
// Lo que Contigo hace en segundo plano. No pinta nada. Se monta una vez en la
// raíz (`app/_layout.tsx`): reprograma los avisos al abrir la app y cada vez
// que vuelve a primer plano, que es cuando se rellena la ventana de los
// próximos días y cuando se recoge un permiso concedido desde los ajustes del
// sistema. Y al entrar una cuenta pone a su nombre lo guardado en el móvil,
// aunque esa persona no llegue a abrir Contigo.

import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { syncContigoReminders } from '@/services/contigoReminders';
import { claimContigoStorage } from '@/utils/contigoOwner';

export default function ContigoRemindersBackground() {
  const uid = useAuth().user?.uid ?? null;
  useEffect(() => {
    if (!uid) return;
    void claimContigoStorage(uid).then(() => {
      // Los avisos miran los hábitos del móvil, que pueden ser ya de otra.
      if (Platform.OS !== 'web') void syncContigoReminders();
    });
  }, [uid]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    syncContigoReminders();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncContigoReminders();
    });
    return () => sub.remove();
  }, []);
  return null;
}
