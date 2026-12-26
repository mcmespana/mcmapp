# Comunica · Tu cuenta, avisos y datos de monitor

## 1. Qué es

La carpeta `yo/` de Comunica: «Tu cuenta» (quién has entrado, tus papeles, salir), «Avisos en este móvil» (qué notificaciones quieres) y «Monitor/a» (tu trayectoria, formación, voluntariado y certificado de delitos sexuales, que antes vivía en la web).

## 2. Quién lo ve

- **Tu cuenta**: cualquiera con sesión (botón de persona en la cabecera de la portada).
- **Avisos**: cualquiera con sesión; el subtítulo cambia según sea del equipo («Pasar lista, listas sin subir y novedades») o no («Novedades de Comunica»). En web no hay avisos: se dice con calma.
- **Monitor/a**: solo quien tiene el papel `monitor` o la relación de monitor aunque solo sea de grupos que no pasan lista (`hasMonitorData`, `Me.monitorData`). Coordinación o acompañamiento sin ser monitor no la ve. Si el servidor contesta `forbidden`, pantalla «candado» con vuelta atrás. Siempre son los datos de la propia persona (el id sale del token).

## 3. Pantallas y rutas

| Ruta (`app/(tabs)/comunica/yo/`) | Qué enseña | Componente |
|---|---|---|
| `index.tsx` | Foto/inicial, nombre, delegación, papeles, enlaces a Avisos y Monitor/a, «Abrir la versión web», «Salir» | `components/comunica/acceso/AccountScreen.tsx` |
| `avisos.tsx` | Permiso de notificaciones, tres interruptores, los que llegan sin interruptor y ajustes del sistema | `components/comunica/avisos/NoticesScreen.tsx` |
| `monitor.tsx` | Formulario: Trayectoria, Formación (premonitores, cursos oficiales, otra), Voluntariado, Certificado, Archivos; enlace a «Mis datos» | `components/comunica/yo/MonitorDataScreen.tsx`, `MonitorParts.tsx` |

Se llega a Monitor/a también desde el aviso del certificado de la portada (`HomeCertificateAlert`), desde «Tu perfil» de la portada de familia y por enlace (`single_stic_comunica_monitor`).

## 4. Datos

- Tu cuenta: `GET /v1/me`; «Salir» llama a `POST /v1/auth/logout`.
- Avisos: `POST /v1/devices` (alta o cambio, idempotente por `deviceId`) y `DELETE /v1/devices/:deviceId` (al salir, **directo** y con 3 s de tope, antes del `logout`). Las preferencias son `rollCallDue`, `groupChanges` y el aviso local `outboxReminder`.
- Monitor/a: `GET /v1/me/monitor`, `PATCH /v1/me/monitor` y `POST /v1/me/documents` (multipart, `kind`: `sex_offence_certificate`, `mat`, `dat`, `other_training`).
- **Se guarda en el móvil**: `/v1/me/monitor` (sin salud) y se borra al salir; el `deviceId`, la huella y las preferencias, en AsyncStorage (`@mcm_comunica_*`). `/v1/devices` no entra en la caché.
- **Cola (outbox)**: el alta del móvil (`kind: 'device'`, gana la última) y los cambios de «Mis datos de monitor» (clave `me.monitor`; en cada entrada va TODO lo que difiere de lo último confirmado, y en la cola gana la última). Los archivos **no** van por la cola: suben directos, con conexión y con su estado de subida, y no se guardan en el móvil; se reintentan con el mismo `clientId`.

## 5. Reglas que no se rompen

- **Salir** pregunta siempre (también en web); si hay listas sin subir lo avisa («si sales, se pierden»). Borra lo del área en el móvil y no cierra la cuenta de la app.
- Avisos: ni nombres completos ni salud en el título, cuerpo o `data`; el `data` no lleva texto libre ni rutas y la app nunca navega a una ruta que venga en el aviso (`utils/comunica/noticeRoutes.ts`). Los avisos del área no van a la campana. Los canales de Android `comunica-listas` y `comunica-grupos` no se quitan nunca una vez publicados.
- **«También te llegan»**: la sesión del sábado (equipo) y los acompañamientos por apuntar (quien acompaña) salen sin interruptor, porque `prefs` del contrato no tiene uno para ellos. Para poder apagarlos hace falta añadirlo en el servidor.
- «Listas sin subir» lo programa el propio móvil (una hora después de cerrar la app; nada entre las 22:00 y las 8:30).
- Monitor/a: nada es obligatorio; solo un año mal escrito (cuatro cifras) impide guardar. Un desplegable vacío es «Sin indicar» (`null`), no «No». Solo se manda lo que cambia.
- Archivos: PDF, JPG o PNG de 1 byte a **4 MB**, comprobado antes de subir; no se recortan.
- El aviso del certificado sale si el modo es `manual` y no hay certificado (`isCertificatePending`); un archivo en subida cuenta como en camino y vuelve si falla.
- Salir de «Monitor/a» con cambios sin guardar pregunta.
- Con el monitor que solo lo es de grupos que no pasan lista (`monitorData`) se conservan «Monitor/a» y el certificado aunque pierda el papel `monitor`.

## 6. Ficheros clave y tests

`components/comunica/yo/` (`MonitorDataScreen`, `MonitorParts`, `CertificatePendingAlert`, `HomeCertificateAlert`, `copy.ts`), `hooks/comunica/useMonitorProfile.ts`, `useMonitorProfileForm.ts`, `useDocumentUpload.ts`, `useNoticePrefs.ts`, `services/comunica/devices.ts`, `localNotices.ts`, `utils/comunica/monitorProfile.ts`, `noticeRoutes.ts`, `files.ts`.

Tests: `monitorDataScreen`, `monitorProfileFake`, `monitorProfileRules`, `documentUpload`, `noticesScreen`, `noticeRoutes`, `devices`, `devicesContract`, `outboxReminder`, `pushComunicaBranch`, `sampleNotices`, `session`.

## 7. Relacionados

[02-acceso](../../planes/area-nativa/02-acceso.md), [08-avisos-y-compartir](../../planes/area-nativa/08-avisos-y-compartir.md), [09-mis-datos-de-monitor](../../planes/area-nativa/09-mis-datos-de-monitor.md), [COMUNICA_API](../../contratos/COMUNICA_API.md) (§Avisos en el móvil, §Mis datos de monitor), [ACCESO.md](ACCESO.md), [MIS_DATOS.md](MIS_DATOS.md).
