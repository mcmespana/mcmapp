# COROS.md — Coros, playlists compartidas y coro en vivo

> Rediseño de agosto de 2026. Sustituye al modelo anterior, en el que todo
> giraba alrededor de un **código de 4 dígitos** que había que memorizar,
> dictar y volver a inventarse cada vez.

## La idea en una frase

**Las playlists cuelgan de un coro.** Eliges tu coro una vez («Coro
Consolación Castellón») y a partir de ahí importar la lista del domingo es un
toque, subir la tuya es otro, y el coro en vivo se entra por el nombre del
coro, no por un número.

Los códigos y los QR **siguen existiendo** como opción secundaria: para el
que no está en ningún coro, para un ensayo puntual, o para compartir por
WhatsApp una lista suelta.

**Coro en vivo sin códigos (diciembre de 2026):** entrar es darle a tu coro.
Si alguien dirige, se ve «en directo» (punto rojo en el icono del coro de la
cabecera del cantoral, «Seguir a Juan» arriba del todo en la hoja del coro y
«En directo · dirige Juan» en la lista de coros) y un toque te une. Una sesión
de coro ya no ofrece QR: solo las sueltas por código.

---

## Dónde está

Desde la 2.8, los coros y las playlists viven en la base de datos del editor web
del cantoral y la app habla con él (`utils/webChoirs.ts`). La web los tiene
siempre igual en Firebase, en los dos sentidos, con la forma de aquí abajo: las
versiones anteriores siguen leyendo y guardando allí sin notar nada. Si la web
no contesta, la app hace lo mismo contra Firebase y la web lo recoge después.
Cómo se ponen de acuerdo: `docs/BASE_DE_DATOS.md` de `mcmapp-cantoral`.

Los coros se gestionan en la sección **Coros** del editor: nombre, playlists,
fechas, lo que se ha cantado, borrar y recuperar. El **coro en vivo**
(`/choirSessions`) va solo por Firebase: avisa al instante.

En septiembre de 2027 se valora apagar la copia de Firebase. La web contestará
`copia: false` y la app dejará de usarla de respaldo sin publicar otra versión.

## Modelo de datos (la forma en Firebase)

```
/choirs/{choirId}                       ← el coro (el índice, ligero)
  v: 1
  name: "Coro Consolación Castellón"
  nameKey: "coro-consolacion-castellon" ← para detectar duplicados al crear
  createdAt, updatedAt
  createdBy: { deviceId, name? }        ← quién lo creó (para el panel)
  playlists:
    "1234":                             ← clave = código de la playlist
      name: "Eucaristía domingo 7 ago"
      createdAt, updatedAt              ← `updatedAt` ORDENA la lista
      songCount: 12
      by: "David"                       ← quien la subió (si tiene nombre)
      ownerDeviceId: "..."              ← para no pedirle contraseña al dueño

/playlistShares/{code}                  ← el CONTENIDO (sin duplicar)
  v: 2, songs: [...], name, createdAt, updatedAt, expiresAt (+6 meses; las de un coro, en el año 2100)
  choirId?, choirName?, by?, ownerDeviceId?

/choirSessions/{choirId | code}         ← coro EN VIVO (tiempo real)
  master: { deviceId, name?, lastSeen }
  choirId?, choirName?
  playlist: [...], current: {...} | null
  createdAt, startedAt, updatedAt, lastActivity
  expiresAt = startedAt + 12 h          ← +12 h si el líder publica en las 2 h antes de caducar
```

**El contenido no se duplica**: `/choirs` es solo un índice para poder pintar
el histórico de un coro con una lectura ligera. Las canciones siguen viviendo
en `/playlistShares/{code}`, igual que antes, así que **todos los códigos y QR
antiguos siguen funcionando**.

### `choirId`: por qué tiene esa forma

Es el nombre en slug más un sufijo aleatorio: `consolacion-castellon-4f2a`
(ver `utils/choirIds.ts`). Se lee en una URL, es una clave válida de RTDB y —lo
importante— **siempre lleva un guion**, así que nunca se puede confundir con un
código de 4 dígitos. Gracias a eso `/choirSessions/<clave>` puede guardar
indistintamente sesiones de coro (clave = id del coro) y sesiones sueltas
(clave = 4 dígitos) sin ambigüedad.

---

## Flujos en la app

Todo pasa por la hoja del coro (`components/playlist/ChoirSheet.tsx`), a un
toque desde el icono de coro de la cabecera de «Tu selección».

**Desde la cabecera del cantoral** (noviembre de 2026) el icono de coro de la
izquierda **trae la última playlist de tu coro** sin pasar por «Tu
selección»: abre `seleccion?coro=<id>`, que es el mismo camino que el enlace
`?coro=` (reemplaza con 10 s de «Deshacer»). Sin coro elegido abre la hoja en
«elige tu coro» (`seleccion?hoja=elegir-coro`). El histórico y todo lo demás,
en «⋯ → Playlists de <coro>» (`seleccion?hoja=coro`).

> Elegir o registrar el coro también se puede hacer **desde el tutorial del
> cantoral** (último paso, «¿Formas parte de un coro?»,
> `components/song-onboarding/ChoirStep.tsx`): usa el mismo `useMyChoir` y
> `createChoir`, así que la hoja lo encuentra ya elegido.

| Paso     | Qué hace                                                                                        |
| -------- | ----------------------------------------------------------------------------------------------- |
| `choose` | Lista de coros existentes + «Crear un coro nuevo»                                               |
| `create` | Nombre del coro (avisa si ya existe uno igual, ignorando acentos)                               |
| `home`   | **Importar la última** (acción destacada), ver histórico, guardar, y el estado del coro en vivo |
| `browse` | Histórico: nombre, fecha relativa, nº de canciones y el código en pequeñito                     |
| `save`   | **Actualizar «X»** vs **subir como nueva**                                                      |

### Importar

- **Importar la última**: un toque desde el coro. No hay que abrir la lista ni
  saber cómo se llama.
- **Desde un enlace** (`?p=1234`, `?coro=<id>`) o un QR: **reemplaza
  directamente** la selección y deja un toast de **10 segundos con «Deshacer»**
  que restaura tanto las canciones como el enlace con la nube. Venir de un
  enlace y encontrarte un diálogo de tres botones antes de ver nada era la peor
  parte del flujo anterior.
- **Desde un archivo `.mcm`**: es el único sitio donde se sigue preguntando
  «reemplazar o añadir», porque un archivo suele ser un trozo de repertorio que
  quieres juntar con lo tuyo.

### Guardar (el caso «he cambiado 3 canciones»)

La app **recuerda el enlace** entre tu selección y su copia en la nube
(`hooks/usePlaylistLink.ts`, persistido): código, coro, nombre y una **firma**
de la lista (`playlistSignature`). Con eso:

- La cabecera dice «☁️ Guardada en Coro X · hace 2 h» o «✏️ Cambios sin guardar
  en «Eucaristía 7 ago»», y al tocarla lleva directo a guardar.
- Al guardar hay dos opciones explícitas: **Actualizar «X»** (machaca la del
  coro, conserva código y fecha de creación) o **Subir como nueva** (código
  nuevo automático, sin elegirlo a mano).

### Contraseña (`coco`)

Una sola contraseña para todo lo que sea machacar algo de otra persona:

| Situación                                                                                                                       | ¿Pide contraseña? |
| ------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Actualizar una playlist que subiste **desde este dispositivo**                                                                  | No                |
| Actualizar la playlist de otra persona (o la tuya desde otro móvil)                                                             | **Sí**            |
| Subir sobre un código ocupado                                                                                                   | **Sí**            |
| Tomar el mando del coro en vivo siendo **el mismo usuario** (mismo `deviceId`, o mismo nombre de perfil desde otro dispositivo) | No                |
| Tomar el mando a **otra persona**                                                                                               | **Sí**            |

La regla es la que pidió el usuario: _cualquiera_ puede machacar o modificar
si sabe la contraseña. Lo que antes no se podía hacer de ninguna manera (subir
desde el ordenador e ir a actualizarlo desde el móvil) ahora se puede.

### Vaciar

Un botón «Vaciar» en la propia cabecera de la lista. No pregunta: vacía y deja
10 s de «Deshacer». (Desde octubre de 2026 ya no está repetido en el menú «⋯».)

### El menú «⋯» de la playlist

Reordenado en octubre de 2026. Había llegado a 16 opciones mezclando el modelo
nuevo (coro) con el antiguo (códigos sueltos), con dos entradas que abrían la
misma hoja. Ahora:

| Sección                  | Qué lleva                                                                               | Visible                                       |
| ------------------------ | --------------------------------------------------------------------------------------- | --------------------------------------------- |
| **Coro en vivo**         | QR de la sesión, cambiar su código, cerrar/salir                                        | Solo con una sesión abierta (arriba del todo) |
| **Mi coro**              | Guardar en el coro (primero si hay cambios sin subir) · Abrir el coro · Enlace del coro | Siempre                                       |
| **En este móvil**        | Mis playlists: guardar la lista con un nombre y abrir otra guardada                     | Siempre                                       |
| **Compartir**            | Mensaje para WhatsApp · PDF · Código QR                                                 | Con canciones                                 |
| **Con código**           | Importar con código · Subir con código · Dirigir/seguir en vivo con código              | Plegado                                       |
| **En la nube · #código** | Cambiar el código · Borrar de la nube                                                   | Plegado, solo si la subiste tú                |
| **Archivo**              | Exportar/importar `.mcm`                                                                | Plegado                                       |

Las secciones marcadas `secondary` se esconden tras **«Más opciones»** cuando
el menú pasa de 8 acciones (`PlaylistActionsBottomSheet`); con menos, todo se
ve de golpe. Nada se ha quitado: la trastienda está a un toque más.

La cabecera de la lista va en tres filas: contador + «Vaciar», el estado de
sincronización con la fila entera (con «Guardar» al lado si hay cambios), y el
conmutador «Por categoría / Orden ajustado» a todo el ancho. En una sola fila,
en un iPhone normal el contador se partía y el estado se quedaba en
«Cambios s…».

En la hoja del coro, un coro **sin playlists** ya no enseña «Importar la
última» desactivado: lo destacado pasa a ser «Subir la primera playlist».

### Mis playlists (diciembre de 2026)

Varias listas guardadas con nombre **en el móvil**, sin coro ni nube
(`services/savedPlaylists.ts`, clave `@mcm_saved_playlists_v1`,
`components/playlist/SavedPlaylistsSheet.tsx`). Sigue habiendo una sola «Tu
selección»: abrir una guardada la sustituye, con «Deshacer», y recupera su
enlace con el coro si lo tenía. Es la versión sencilla de los repertorios de
MCM Cantoral, a propósito.

### Coro en vivo

> Las claves de coro se escriben con `update`, **nunca con `set`**: en el mismo
> nodo viven los apuntes que MCM Cantoral deja al coro, y un `set` los borraba.
> Lo vigila `__tests__/choirSessionService.test.ts`.

- Se entra por el coro, sin códigos ni QR:
  - **Icono del coro de la cabecera del cantoral**: lleva un punto rojo
    mientras alguien dirige tu coro (`useChoirLiveStatus`, que escucha solo
    `master` y `expiresAt` de la sesión: `subscribeChoirLiveStatus`). Tocarlo
    te une (`seleccion?c=<id>`); si ya estás dentro, te lleva a la canción que
    suena (`seleccion?ahora=1`); si nadie dirige, trae la última playlist como
    siempre.
  - **Hoja del coro**: con alguien dirigiendo, la acción destacada pasa a ser
    **«Seguir a Juan»** (con la canción que suena) e «Importar la última» baja
    a una fila. «Tomar el mando» sigue en la sección «Coro en vivo».
  - **«Elige tu coro»**: los coros en directo salen con «En directo · dirige
    Juan», y elegir uno de ellos ya te une.
- **El banner** (letra y «Tu selección»): discreto, con el punto de «en
  directo», quién dirige, el nombre del coro (no su id) y el tono. Solo dos
  acciones: «Mi tono»/«Sincronizar» (quien sigue) y salir; quien dirige
  confirma antes de cerrar, porque cierra el coro para todos. En iOS flota
  justo debajo de la cabecera transparente y la letra le deja su hueco.
- La sesión **se cierra sola 12 h después de empezar**. Si el líder publica
  algo (canción o playlist) en las **2 h antes de caducar**, se alarga **12 h
  más** desde ese momento: una celebración larga no se corta a media canción,
  y una sesión olvidada caduca igual a las 12 h (`shouldRenewChoirSession` /
  `extendChoirSession` en `services/choirSessionService.ts`).
  ⚠️ Los textos de la app aún dicen «24 h» (`ChoirSheet`, `usePlaylistSharing`):
  apuntado en `mcm-app/TODO.md`.
- Tomar el mando reinicia el contador (empiezan otras 12 h) y la playlist del
  nuevo líder pasa a ser la de la sesión.
- Unirse reemplaza tu lista por la del líder, con los mismos 10 s de deshacer.
- **En la pantalla de bloqueo** (Android ya, por OTA; iOS desde la 2.7): mientras dura la sesión, la
  canción que suena, su tono, «3/12» y la siguiente (Live Activity en iOS,
  notificación fija en Android). Sale sola y se quita al salir del coro.
  **Tocarla abre la canción que suena** (`/coro?ahora=1` → «Tu selección»
  con `?ahora=1`): dentro de tu lista si está en ella —quien dirige puede
  pasar a la siguiente deslizando— y, si no, con los datos que publica el
  líder (`utils/choirNowPlaying.ts`).
  Detalle en `docs/planes/PLAN_LIVE_ACTIVITIES.md` §5-ter.

---

## Enlaces y QR

| URL                                            | Qué hace                                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `https://mcm.expo.app/playlist?p=1234`         | Importa esa playlist concreta                                                                                 |
| `https://mcm.expo.app/playlist?coro=<choirId>` | Importa **la última** playlist del coro. No caduca: el mismo QR pegado en la carpeta sirve todos los domingos |
| `https://mcm.expo.app/coro?coro=<choirId>`     | Se une a la sesión en vivo de ese coro                                                                        |
| `https://mcm.expo.app/coro?c=1234`             | Sesión suelta por código (formato antiguo, sigue valiendo)                                                    |
| `mcmapp://coro?ahora=1`                        | La canción que suena en el coro en vivo (lo abre la Live Activity / notificación fija)                        |
| `mcmapp://playlist?d=<payload>`                | Playlist offline embebida en el propio QR                                                                     |

El escáner (`utils/qrScan.ts`) reconoce los cinco y avisa cuando enseñas el QR
del flujo equivocado.

---

## Ayudas para montar la playlist (noviembre de 2026)

En el menú ⋯ de «Tu selección». Hasta el 18/11/2026 eran chips en la cabecera
de la lista, pero se comían una fila (dos con letra grande) encima de las
canciones para algo que usa poca gente:

- **Lecturas del domingo** (sección «Domingo», junto a «Cantos para el
  domingo») — hoja con las lecturas del próximo domingo y los
  cantos del cantoral cuya letra comparte palabras con ellas
  (`SundayReadingsSheet` + `utils/sundayMatch.ts`). Es una pista, no un
  veredicto: por eso se enseñan las palabras que coinciden. No hay IA.
- **Ver lo cantado por el coro** (sección «Mi coro», solo con coro elegido) —
  interruptor. Encendido, la cabecera enseña la leyenda de los puntos y cada canción (en la playlist y en
  las listas del cantoral) lleva ocho puntos —las últimas ocho semanas, la de
  ahora a la derecha— y «×N», las veces de este curso (desde el 1 de
  septiembre). Sale de `/choirs/{id}/log`:

```
/choirs/{choirId}/log/{AAAAMMDD}-{code} = { at, code, songs: ["01.fichero.cho", …] }
```

Se apunta en cada guardado en el coro (subir o actualizar): un apunte por
día y playlist, así que actualizar la misma playlist cada domingo también
deja rastro. Lo anterior al registro se reconstruye del índice de playlists
leyendo su contenido una vez por playlist (`hooks/useChoirHistory.ts`). Una
canción cuenta una vez por día. El panel puede borrar apuntes viejos de
`log` sin romper nada.

## Reglas de seguridad

En `mcm-app/database.rules.json`:

- `/choirs` es de **lectura pública y enumerable** (hay que poder listarlos) y
  de escritura por coro (`$choirId`), nunca en la raíz.
- `/playlistShares` y `/choirSessions` no cambian: raíz no enumerable, acceso
  por clave.

Es el mismo nivel de confianza que ya tenían las playlists compartidas: sin
login, grupo pequeño y conocido. Ver `docs/SEGURIDAD.md`.

## Archivos principales

| Archivo                                            | Qué es                                                                     |
| -------------------------------------------------- | -------------------------------------------------------------------------- |
| `utils/choirIds.ts`                                | Id/slug/nombre de un coro (lógica pura)                                    |
| `utils/playlistSync.ts`                            | Firma de la playlist, orden del histórico, fechas relativas                |
| `utils/webChoirs.ts`                               | La web del editor, y cuándo se va a Firebase (igual en MCM Cantoral)       |
| `services/choirDirectoryService.ts`                | CRUD de `/choirs` y su índice de playlists                                 |
| `services/cloudPlaylistService.ts`                 | Contenido en `/playlistShares` + `allocateFreeCode`                        |
| `services/choirSessionService.ts`                  | Sesión en vivo, caducidad (12 h + 12 h con actividad), identidad del líder |
| `hooks/usePlaylistSharing.ts`                      | Todos los flujos (importar, guardar, dirigir, deshacer, contraseña)        |
| `hooks/useMyChoir.ts` / `hooks/usePlaylistLink.ts` | Estado persistido                                                          |
| `components/playlist/ChoirSheet.tsx`               | La hoja de coro con sus pasos                                              |
| `app/playlist.tsx` / `app/coro.tsx`                | Pantallas puente de los deep links                                         |
