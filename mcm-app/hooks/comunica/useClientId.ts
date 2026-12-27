// El `clientId` de una escritura directa (sin cola): el MISMO al reintentar el mismo envío (el servidor no lo aplica dos veces) y uno NUEVO si cambia lo
// que se manda. Con el mismo `clientId` el servidor devuelve el primer resultado sin escribir: si la primera respuesta se perdió por el camino y la persona
// corrige algo antes de volver a guardar, reutilizarlo haría que la app dijera «guardado» de una corrección que nadie ha escrito.
//
// La huella del cuerpo vive solo en memoria (puede llevar un IBAN o datos de salud): ni se guarda ni se registra.

import { useState } from 'react';
import { isComunicaApiError } from '@/services/comunica/client';
import { uuidV4 } from '@/utils/comunica/uuid';

export interface ClientIdKeeper {
  /** El `clientId` para mandar `body` (sin el propio `clientId`). */
  get: (body?: unknown) => string;
  /** Salió bien: la próxima vez es otro envío. */
  done: () => void;
  /** Falló: se conserva solo si vale la pena reintentar (red o CRM caído); lo demás es otra petición. */
  after: (e: unknown) => void;
}

export function createClientId(): ClientIdKeeper {
  let current: { id: string; body: string } | null = null;
  return {
    get: (body) => {
      const key = JSON.stringify(body) ?? '';
      if (current?.body !== key) current = { id: uuidV4(), body: key };
      return current.id;
    },
    done: () => {
      current = null;
    },
    after: (e) => {
      if (!(isComunicaApiError(e) && e.retryable)) current = null;
    },
  };
}

/** Uno por acción y por pantalla; estable entre pintados. */
export function useClientId(): ClientIdKeeper {
  return useState(createClientId)[0];
}
