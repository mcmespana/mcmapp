# EDITOR_CANCIONES.md — Editar el cantoral desde la app

> Noviembre de 2026. Sustituye al «panel secreto» de la contraseña `coco`, que
> ya no existe. Solo JS: sale por OTA.

## Quién lo ve

Solo los **administradores**: quien ha entrado en la app (Google/Apple) y tiene
`users/<uid>/isAdmin = true` en la base de datos (`hooks/useAdminStatus.ts`).
Los demás no ven ninguna de las dos entradas. Se designan desde el Panel (o a
mano en la consola de Firebase).

| Entrada | Qué abre |
| ------- | -------- |
| Menú de una canción (botón flotante) → **Editar canción** | El editor con esa canción |
| Menú de una canción → **Editar en la web** | La canción en el editor web (abajo) |
| Cantoral → **⋯** → **Nueva canción** | El editor en blanco, tras elegir de dónde sale la letra |

Ruta: `/cancionero/editar` (`app/screens/SongEditorScreen.tsx`), a pantalla
completa con su X y su «Guardar».

## El editor web

En el menú de la canción, debajo de «Editar canción», está **Editar en la web**:
abre esa misma canción en `https://cantoraladmin.movimientoconsolacion.com` (repo
`mcmapp-cantoral`, carpeta `editor/`). El de la app sigue igual y sirve para
arreglos rápidos; el web, sobre todo en escritorio, lo tiene todo.

- **Dónde se abre**: en el navegador del sistema dentro de la app (Safari View
  Controller, Custom Tabs); en web, en otra pestaña. **Nunca en un `WebView`**:
  Google no deja iniciar sesión dentro de uno.
- **Se entra con el usuario del editor web**, que no es el permiso de
  administrador de la app. La sesión se recuerda.
- **La dirección**: `/#/abrir/<clave de la categoría>/<fichero>`. La forma se
  acuerda entre los dos repos: `utils/webEditor.ts` aquí y el editor allí.
- **Lo publicado allí** llega a la app como cualquier cambio del cantoral.

## Las cuatro pestañas

- **Acordes** — la letra en ancho fijo, partida en filas que caben, con cada
  acorde en una pastilla sobre su sílaba (`components/song-editor/ChordGrid.tsx`).
  Tocar la letra pone un acorde ahí; **arrastrar una pastilla la mueve** (también
  a otra fila de la misma línea); tocarla la selecciona y sale una barra para
  moverla letra a letra, cambiarla o quitarla. La letra no se edita aquí, a
  propósito.
- **Texto** — el ChordPro tal cual, **en colores** como el editor del admin
  del cantoral (acordes, estribillos, notas, arreglos), con atajos para
  estribillo, estrofa, «repite estribillo» y nota. Marca en rojo lo que está
  mal y lo lista con su línea: corchetes o llaves sin cerrar, estribillos o
  estrofas sin cerrar (o cerrados sin abrir, o cruzados) y corchetes que no
  parecen un acorde (p. ej. `[Do]`: el cantoral va en cifrado inglés). La
  pestaña dice cuántos avisos hay («Texto · 2»). No impide guardar.
  `utils/chordProLint.ts` + `components/song-editor/ChordProTextEditor.tsx`.
- **Datos** — título, autor, tono, cejilla, nota y la ficha multimedia (álbum,
  ritmo, tiempo litúrgico, fuente, vídeo, más vídeos, audios).
- **Vista** — la canción pintada con la hoja real del cantoral.

Los acordes se enseñan en la notación de cada uno (Do Re Mi o C D E) y se
guardan en cifrado inglés, que es como está el cantoral; al escribir uno vale
cualquiera de las dos («Sol7», «lam», «G»).

## Qué pasa al guardar

```
app ──► la web del editor ──► la base de datos (Neon) ──► la web lo da a las apps nuevas (al momento)
        POST /api/app/*                              └──► GitHub ──► Firebase ──► las versiones anteriores
```

- **La app no escribe en GitHub ni en Firebase.** Todo se manda a la web del
  editor (`WEB_EDITOR_URL`, `utils/webEditor.ts`), que guarda y publica. No
  depende del NAS (hasta la 2.7.1, sí).
- **Quien edita ve su cambio al momento**, en todas las pantallas: al guardar
  se cambia la caché del catálogo (`patchCachedNode`) y se baja la versión publicada que
  contesta la web (`foto`). Los demás lo reciben al abrir el cantoral.
- **Las versiones anteriores** lo reciben por GitHub → Firebase un par de
  minutos después, como siempre.
- **Sin conexión**, el cambio se queda **en el móvil** (`@song_editor_outbox`) y
  se envía solo al volver a abrir el editor o la app, o con «Enviar ahora» en el
  aviso del editor. Lo que la web rechaza de verdad (no eres administrador,
  canción inexistente) no se encola: sale el error.
- **Las fotos y los PDF** se leen en una sola petición: la web manda espacios
  mientras la IA trabaja, para que el móvil no la corte. Hay un tope de 4,5 MB
  por envío (las fotos ya van reducidas; un PDF grande avisa).
- **Sin secretos en la app**: se manda el pase de Firebase de quien ha entrado
  (`Authorization: Bearer`) y la web comprueba `users/<uid>/isAdmin`.

## Qué se puede hacer

| Acción | Dónde | Sin conexión |
| ------ | ----- | ------- |
| Editar letra, acordes y datos | Menú de la canción → Editar canción | Se queda en el móvil y se envía luego |
| Enlaces y ficha: vídeo, más vídeos, audios, Spotify, Drive, otros enlaces, álbum, ritmo, tiempo litúrgico, fuente, etiquetas | Pestaña Datos | Igual |
| Canción nueva (foto o PDF con IA, texto pegado o en blanco) | Cantoral → ⋯ → Nueva canción | La foto, el PDF y el texto pegado necesitan conexión; en blanco se queda en el móvil |
| Guardar el tono en el cantoral (mueve solo los acordes; se niega si cambiaría la letra o hay partituras) | Canción → Tono (`utils/songRetune.ts`) | Se queda en el móvil y se envía luego |
| Poner, cambiar o quitar un arreglo | Mantener pulsada la línea (`ARREGLOS.md`) | Igual |
| **Ordenar las canciones de una categoría** | Cantoral → ⋯ → Ordenar canciones (`SongReorderScreen`) | No |

Ordenar renumera los ficheros de la categoría (`/api/app/category/reorder`),
igual que arrastrar en el admin. Las playlists guardadas la siguen encontrando
por su nombre sin el número (`utils/songRef.ts`); en las versiones anteriores,
no.

Lo que solo se hace desde el admin del cantoral: mover de categoría,
subcategoría, «también en», duración y borrar.

## Piezas

| Archivo | Qué es |
| ------- | ------ |
| `utils/songEditor.ts` | Puro y con tests: línea ↔ letra + acordes, mover/añadir/quitar, partir en filas, cabecera ↔ cuerpo, «Sol7» → `G7`, y la edición (`…Old`/`…New`) |
| `services/songEditorService.ts` | Las llamadas a la web y la cola en el móvil (`flushOutbox`) |
| `components/song-editor/` | `ChordGrid`, `ChordPickerSheet`, `NewSongStart`, `LinksField`, `SavedPanel` |
| `app/screens/SongReorderScreen.tsx` | Ordenar una categoría |
| `mcmapp-cantoral/scripts/admin/server.py` | `/api/app/*` (contrato en su README) |

## Pendiente

Sin probar en móvil: el arrastre está comprobado en web.
El editor de arreglos por pulsación larga guarda por este mismo camino desde
el 2026-12-24.
