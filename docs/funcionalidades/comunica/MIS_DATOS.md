# Comunica · Mis datos (y datos de tu participante)

## 1. Qué es

La ficha personal editable: datos personales, contacto, dirección, foto, MCM, información sanitaria y autorizaciones legales. Sirve para uno mismo («Mis datos») y, a una familia, para cada hijo («Datos de Lucía»). Es la página `single_stic_comunica_perfil` del plugin, en nativo.

## 2. Quién lo ve

- Quien ha entrado, para sí mismo; un familiar, para los hijos con relación vigente. El servidor comprueba en cada petición que `pid` es uno mismo o un hijo; si no, **403** (nunca 404) y la app enseña un candado con «volver».
- Las secciones las decide el servidor según la audiencia: `member` las siete; el hijo y el familiar a secas, sin MCM. Información sanitaria y autorizaciones, también para un hijo y un familiar.
- Los datos de un hijo se abren desde «Ver su ficha» en la portada de familia sin cambiar a quién se ve.

## 3. Pantallas y rutas

| Ruta (`app/(tabs)/comunica/datos/`) | Qué enseña | Componente |
|---|---|---|
| `[pid].tsx` | «Mis datos» (pid = uno mismo) o «Datos de Lucía». `?completar=pago` es el rebote del pago | `components/comunica/datos/ProfileDataScreen.tsx` |
| `index.tsx` | Resuelve a quién se ve ahora (o a uno mismo con `?yo=1`) y muestra lo mismo; es a donde llegan los enlaces del plugin | `ProfileDataScreen` vía `useActiveProfile` |

Secciones, en orden: Datos personales, Datos de contacto, Dirección, Foto, MCM, Información sanitaria, Autorizaciones legales. Piezas: `PhotoBlock.tsx`, `DataParts.tsx`, textos en `copy.ts`.

## 4. Datos

- `GET /v1/profiles/:pid/details`, `PATCH /v1/profiles/:pid/details` (devuelve los datos releídos), `GET` y `PUT /v1/profiles/:pid/health`, `PUT /v1/profiles/:pid/photo` (multipart), `GET /v1/profiles/:pid/photo`, `GET /v1/me/profiles` (quién es quién).
- **No se guarda nada en el móvil** (`persist: false`): datos personales y salud solo en memoria (5 min los datos, 1 min la salud); el texto de salud vive en el estado de la pantalla y se va con ella. Sin conexión no hay nada que enseñar ni se puede guardar.
- **Sin cola (outbox)**: se escribe directo y con conexión, con un `clientId` por «Guardar» (el mismo en reintentos; el servidor no escribe dos veces). La foto sube en el acto, directa, sin esperar a «Guardar».

## 5. Reglas que no se rompen

- **La salud nunca se guarda** en caché, cola, borrador, log o Sentry. Se pide con conexión y solo si la audiencia tiene la sección.
- Bloqueados (con candado, como dato, nunca como campo apagado): nombre, apellidos, tipo y número de identificación, fecha de nacimiento. Editables: género y, solo si ya tienen valor, número de soporte y fecha de expedición del DNI.
- Nada obligatorio; solo formatos: correo, código postal de cinco cifras, años de cuatro, documento con su letra. Un desplegable vacío es «Sin indicar» (`null`).
- Solo se manda lo que cambia; un campo escondido por la etapa (nivel COM, año de LC) conserva su valor y no viaja.
- **Autorizaciones**: `null` se pinta apagado con «Sin contestar»; solo viaja la que se toca. Nunca se convierte un «sin contestar» en «no».
- `completar=pago`: arriba el aviso «Te faltan datos para poder pagar»; solo se pueden escribir los datos de identidad **vacíos** (`identityFill`; si ya tienen valor, `identity_already_set`). Guardado, el botón pasa a «Volver al pago».
- Foto: JPEG o PNG, no vacía, **4 MB como máximo**, ya recortada por la app (recorte cuadrado del selector, 800 px y JPEG en el móvil). Sin conexión el botón se apaga. Un `crm_timeout` se reintenta con el mismo `clientId`.
- Salir con cambios sin guardar pregunta («¿Salir sin guardar?»). Errores: `validation` en su campo, 403 «sin acceso», otro, «Error al guardar los datos».

## 6. Ficheros clave y tests

`components/comunica/datos/`, `hooks/comunica/usePersonDetails.ts`, `usePersonDetailsForm.ts`, `usePhotoUpload.ts`, `useActiveProfile.tsx`, `services/comunica/photoUploads.ts`, `photos.ts`, `utils/comunica/personDetails.ts`, `photo.ts`, `consents.ts`.

Tests (`__tests__/comunica/`): `datosScreen`, `personDetails`, `profileDetailsFake`, `fichaSalud`, `photoUpload`, `photoLogic`, `photoResize`, `photos`, `activeProfile`.

## 7. Relacionados

[12-mis-datos](../../planes/area-nativa/12-mis-datos.md), [11-portada-y-perfiles](../../planes/area-nativa/11-portada-y-perfiles.md), [15-pagos](../../planes/area-nativa/15-pagos.md) (rebote `completar=pago`), [COMUNICA_API](../../contratos/COMUNICA_API.md) (§Familias: mis datos), [ACCESO.md](ACCESO.md), [YO.md](YO.md).
