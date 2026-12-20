import { useEffect, useState } from 'react';
import { getDatabase, ref, onValue } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Lee el flag `isAdmin` del nodo `users/{uid}/isAdmin` en Firebase RTDB.
 * Solo devuelve `true` si el usuario está autenticado Y tiene ese campo a `true`
 * en la base de datos. Nunca se basa en estado local ni en la contraseña del
 * panel secreto.
 *
 * `enabled = false` no lee nada (y devuelve que no): lo usa la puerta de los
 * eventos restringidos para no abrir una escucha nueva si no hay ninguno.
 */
export function useAdminStatus(enabled = true): {
  isAdmin: boolean;
  loading: boolean;
} {
  const { user, loading: authLoading } = useAuth();
  const uid = enabled ? (user?.uid ?? null) : null;

  // El resultado se guarda JUNTO al uid al que pertenece. Así no hace falta
  // ningún reset a mano al cambiar de usuario o cerrar sesión: una lectura de
  // otro uid simplemente deja de contar, y de paso se cierra la rendija por la
  // que un `isAdmin: true` del usuario anterior seguía en pie hasta que llegaba
  // la primera respuesta del nuevo.
  const [result, setResult] = useState<{
    uid: string;
    isAdmin: boolean;
  } | null>(null);

  useEffect(() => {
    if (authLoading || !uid) return;

    const db = getDatabase(getFirebaseApp());
    const adminRef = ref(db, `users/${uid}/isAdmin`);
    const unsub = onValue(
      adminRef,
      (snap) => setResult({ uid, isAdmin: snap.val() === true }),
      () => setResult({ uid, isAdmin: false }),
    );
    return () => unsub();
  }, [uid, authLoading]);

  const current = result?.uid === uid ? result : null;

  // Solo en desarrollo con datos de ejemplo (`EXPO_PUBLIC_FIREBASE_FIXTURES=1`,
  // que no llevan ni las builds de tienda ni la web publicada): no hay sesión
  // y hay que poder ver las pantallas de administración.
  if (process.env.EXPO_PUBLIC_FIREBASE_FIXTURES) {
    return { isAdmin: true, loading: false };
  }

  return {
    isAdmin: current?.isAdmin ?? false,
    // Sin sesión no hay nada que esperar: no es admin y ya está.
    loading: authLoading || (uid !== null && current === null),
  };
}
