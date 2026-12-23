# Documentos (Comunica)

## 1. Qué es

«Mis documentos» / «Documentos de Lucía»: ver, subir, editar, sustituir el archivo y eliminar los documentos de la persona que se ve (autorizaciones, certificados…), con un visor de archivos a pantalla completa.

## 2. Quién lo ve

- `member` y `child`. El familiar a secas (`guardian`) viéndose a sí mismo no tiene la sección (la entrada la quita la app, no el servidor).
- Un `pid` ajeno da 403. Un documento ajeno, borrado o inexistente también es 403 (`document_out_of_scope`) y la app dice «Este documento ya no está disponible», nunca «no es tuyo».
- Todo con conexión: sin ella, «Los documentos se ven con conexión» y «Abrir», «Guardar» y «Eliminar» quedan apagados.

## 3. Pantallas y rutas (`mcm-app/app/(tabs)/comunica/`)

| Ruta | Qué enseña | Componente |
|---|---|---|
| `documentos/` | Lista: lo más reciente arriba, lo caducado al final y apagado; subir en la cabecera | `documentos/DocumentsScreen`, `DocumentCard` |
| `documentos/[id]` | Ficha: tipo, fecha, caducidad, estado, categoría y enlace compartido (lectura); nombre y descripción editables; «Sustituir archivo»; «Eliminar documento» | `documentos/DocumentDetailScreen` |
| `documentos/subir` | Hoja (`formSheet`) para subir: archivo, nombre sin extensión y descripción | `documentos/DocumentUploadScreen`, `FilePickerRows` |
| `archivo` (compartida con eventos) | Visor: imagen con `expo-image` o PDF en la WebView del sistema (iOS), con «Compartir» | `documentos/FileViewerScreen` |

Tocar la tarjeta abre la ficha, nunca descarga; la descarga es un botón redondo de 44 pt aparte, solo si hay archivo. Elegir archivo: hacer una foto, galería o archivo (en web, sin cámara).

## 4. Datos

| Método y ruta | Uso |
|---|---|
| `GET /v1/profiles/:pid/documents` | Lista (`name`, `fileName`, `status`, `activeOn`, `expiresOn`) |
| `GET …/documents/:id` | Ficha (+ `description`, `category`, `sharedLink`) |
| `GET …/documents/:id/file` | Bytes de la revisión actual, con sesión (por `documentFileSource`; ninguna pantalla construye URLs) |
| `POST …/documents` (multipart) | Subir; exige archivo |
| `PATCH …/documents/:id` (multipart) | Editar solo lo que cambia; archivo nuevo = revisión nueva |
| `DELETE …/documents/:id?clientId=` | Borrado lógico |

- **Nada se guarda en el móvil** (`persist: false`): un nombre como «Informe médico» ya es sensible.
- **Sin cola**: subir, editar y borrar son llamadas directas, con un `clientId` por acción (el mismo en los reintentos, sin duplicar). La cola dejaría el cuerpo y el archivo en disco.
- Los archivos se bajan a `comunica/open/` con la sesión y se borran al cerrar el visor, al volver la app a primer plano, al abrir Documentos y al salir. El archivo elegido para subir se copia a la caché solo mientras sube.

## 5. Reglas que no se rompen

- El archivo se mira **antes de enviar** (y el servidor lo repite): no vacío, **hasta 4 MB**, extensión de `pdf, jpg, jpeg, png, gif, heic, webp, doc, docx, odt, xls, xlsx, ods, txt` (sin SVG ni HTML) y contenido acorde. Errores `empty_file`, `file_too_big`, `bad_file_type`. «Subir documento» no se activa sin archivo.
- Borrar solo desde el botón destructivo, con confirmación nativa y por `DELETE` con el token en la cabecera: nunca por un enlace ni un `GET`.
- «Guardar» es la única acción principal; apagada sin cambios o sin conexión.
- Los archivos de un evento no van por esta ruta sino por la de eventos (`…/events/:eventId/documents/:documentId`).

## 6. Ficheros clave y tests

- `mcm-app/components/comunica/documentos/`, `hooks/comunica/{useDocuments,useDocumentUpload,pickFile}.ts`.
- `utils/comunica/{files,documents,documentId}.ts`, `services/comunica/{uploads,fileViewer,localFiles}.ts`.
- Falso: `services/comunica/fake/profileDocs.ts`.
- Tests: `docsCalendarLogic`, `docsCalendarScreens`, `documentUpload`, `profileDocsFake`, `adopcionDocumentos`.

## 7. Relacionados

- [EVENTOS_Y_ACTIVIDADES.md](EVENTOS_Y_ACTIVIDADES.md) (adjuntos de un evento y el mismo visor)
- Contrato: [`../../contratos/COMUNICA_API.md`](../../contratos/COMUNICA_API.md) («Familias: documentos y calendario»)
- Plan: [`16-documentos-y-calendario.md`](../../planes/area-nativa/16-documentos-y-calendario.md)
