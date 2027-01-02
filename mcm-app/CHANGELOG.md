# Changelog — MCM App

> Registro de cambios importantes. Agentes IA: documentad aquí los cambios significativos.
> NO documentar: ajustes cosméticos, typos, refactors sin cambio funcional.
> Entradas anteriores a mayo de 2026: ver `docs/CHANGELOG-ARCHIVO.md` (raíz del monorepo).

## 2027-01-02 18:30 — La ficha de un evento, con el formato de la web

- **Preguntas frecuentes que se despliegan, plan de viaje y de pagos con sus paradas, qué incluye y qué llevar**: la app reconoce los mismos
  títulos que la web pública (`utils/comunica/bodySections.ts`, `BodySections.tsx`). Se escribe una vez en el CRM y sale en los dos sitios.
- **El cartel toma la forma de la imagen** (`EventCover.tsx`): una cabecera apaisada ya no deja un hueco gris arriba y abajo.
- Los títulos del texto son más grandes que el texto (los subtítulos eran más pequeños). Solo JS; el servidor no cambia.

## 2027-01-02 18:25 — Las fotos de un evento se pasan deslizando

Al abrir una imagen de un evento a pantalla completa se pasa a las demás deslizando o con flechas, y abajo dice por cuál vas («2 de 7»). Entran el
cartel, las del texto y la galería, en el orden de la ficha y sin repetir. Antes había que cerrar y abrir una a una. Solo JS.

## 2027-01-02 14:12 — «Pagos pendientes» en Eventos

Quien se ha apuntado a algo y tiene algo por pagar lo ve en «Eventos», con el importe, y de ahí va a Pagos. Es una fila al final y sube arriba del todo
desde seis días antes de que venza un pago (en el Camino, el 25 de enero). Lo domiciliado no cuenta. Y en Pagos, lo que va a plazos dice
«Plazo 1 de 3» en vez de salir tres veces igual. Solo JS.

## 2027-01-02 00:30 — Las pantallas ya no saltan al cargar

Con conexión lenta, lo que llegaba tarde empujaba lo que ya se estaba leyendo o a punto de tocar (hasta 500 px en Profundiza y 330 en
Acompañamiento). Ahora el sitio se reserva desde el principio.

- **Esqueletos con la forma de lo que llega** en Comunica, Contigo, cantoral, fotos, calendario, avisos y las pantallas de un evento. Los spinners a
  pantalla completa desaparecen (`ProgressWithMessage` ya no existe).
- **Las portadas de Comunica esperan a todas sus consultas** antes de pintar los bloques (`hooks/comunica/useFirstAnswers.ts`).
- **Calendario**: el mes se pinta ya y las semanas miden siempre lo mismo, con o sin eventos.
- **Contigo**: la frase del día y el aviso de iniciar sesión, si llegan tarde, esperan a la siguiente visita en vez de meterse arriba.
- **Para medirlo**: `EXPO_PUBLIC_FIREBASE_FIXTURES_DELAY` (solo desarrollo) retrasa los datos de prueba. Solo JS.

## 2027-01-02 00:15 — Proponer o quitar una lectura sin red avisa al momento

En «Lecturas para seguir creciendo», proponer, editar, promocionar o quitar una lectura sin conexión se quedaba esperando sin decir nada. Ahora
avisa de que no se ha podido y deja volver a probar. Las reacciones siguen como antes: se ven al momento y suben cuando vuelve la red.

## 2027-01-01 23:58 — «Letra y vista» y la bienvenida del cantoral, simplificadas

- **De entrada, solo lo que se toca cantando**: el tamaño (tocar el porcentaje vuelve al 100%) y los acordes. Fuente, estribillo, números, aire y mapa
  siguen estando, plegados en «Más ajustes», con un «Dejarlo como venía» que los devuelve a lo de serie.
- **Los acordes se quitan y se ponen también aquí**, además de en el menú de la canción.
- **Otro aspecto**: tamaño y acordes en un solo bloque, como los ajustes de lectura del iPhone.
- La hoja ocupa bastante menos, así que la canción de detrás se ve cambiar.
- **Es el mismo fichero en MCM Cantoral y aquí** (`components/SongFontBottomSheet.tsx`, zona espejo): lo que solo tiene una app le llega por props.
- Al abrirla se cierra el menú de la canción, que tapaba la letra.
- **«Personaliza tu cantoral» ya no son cinco pasos seguidos**: se elige si tocas o cantas y «Listo». Lo demás queda en «Más ajustes»,
  opcional, como en MCM Cantoral. Solo JS.

## 2027-01-01 23:50 — Las canciones de «Cantos para el domingo» se abren con su letra

Al abrir una canción desde «Cantos para el domingo», la letra no llegaba y la pantalla se quedaba en «Cargando…». Ahora la canción viaja
entera, como desde cualquier lista, y un test lo vigila.

## 2027-01-01 23:47 — El tono y la cejilla ya no se quedan cambiando solos

- **Toques rápidos en − / +** (tono, cejilla y tamaño de letra): podía quedarse un temporizador suelto y el valor cambiaba sin parar, hasta
  recorrer los 12 tonos. Ahora cada toque para el anterior (`HoldStepButton`, test `holdStepButton.test.tsx`).
- **Mantener pulsada la cejilla** avanza traste a traste (antes solo movía uno) y se para en el 11, el mismo tope que el editor.

## 2027-01-01 22:52 — Contigo: lo guardado en el móvil es de cada cuenta

Al entrar otra persona en el mismo móvil veía los hábitos, el examen y los guardados de la anterior, y los hábitos podían subirse a su cuenta.

- **Al entrar otra cuenta, lo de la anterior se aparta** en el móvil y vuelve entero cuando vuelve a entrar (`utils/contigoOwner.ts`), como ya hacían
  el pañuelo y Carismochito.
- **Al actualizar no se mueve nada**: lo que ya había pasa a nombre de la cuenta que esté dentro; sin sesión, de la primera que entre.
- **Cerrar sesión no borra ni esconde nada**, y lo que se marque entonces sigue siendo de la última cuenta.
- Lo que ya se hubiera mezclado antes no se puede separar. Un test avisa si se añade una clave de Contigo sin decir si es personal. Solo JS.

## 2027-01-01 18:20 — Última puesta al día antes de la build 2.8

- Dependencias con arreglo pequeño dentro de su versión: React Query 5.109, `chordsheetjs` 18.0.1, Radix (solo web) y los avisos de
  seguridad de `ws` y `js-yaml`. Expo 58.1.5 y todo lo nativo ya estaban en la última que encaja con el SDK 58.
- Sin subir a propósito: React Native 0.89, Reanimated 4.9, Gesture Handler 3.5, WebView 17, Sentry 8.41… (el SDK 58 fija las suyas).

## 2027-01-01 16:30 — Asistencia para las familias

- **Comunica, viendo a un hijo:** la portada dice a cuántas sesiones ha venido y qué pasó la última vez; al tocar, pantalla nueva «Asistencia» con
  un sello por sesión, mes a mes (`/comunica/asistencia`).
- **Solo cuentan las sesiones acabadas y con lista pasada.** De las demás no se dice nada: desaparece «Sin registrar» del calendario, de su
  leyenda y de la sesión.
- **La inscripción ya no enseña el porcentaje del CRM**, que no sale de las sesiones con lista y quedaba muy por debajo; ahora dice «9 de 11 sesiones».
- En el calendario de un hijo pone «Vino» y «No vino» en vez de «Asististe». Solo JS.

## 2027-01-01 12:33 — Temporizador de oración: el final no puede acabar en silencio

Con el móvil bloqueado el rato podía acabar sin campana y sin aviso sonoro, y al volver ya salía «terminado».

- **La app creía que la campana iba a sonar cuando no.** Si iOS paraba el audio (una llamada, Siri, otra app), `ctx.state` seguía diciendo
  `running`: no se intentaba recuperar y se quitaba el aviso de fin. Ahora se mira si el reloj del audio avanza (`services/prayerTimer/audio.ts`).
- **Otra app con sonido ya no nos quita el audio**: se mezclan (`mixWithOthers`). Si tenías música puesta al empezar, sigue sonando.
- **El aviso de fin ya no se borra justo al salir**, y si la campana falla en los últimos segundos, sale en el momento.
- **Volumen multimedia casi a cero**: el aviso se queda (va con el volumen del timbre) y en el rato sale «Sube el volumen para oír la campana».
- Cerrar el temporizador, el metrónomo o el afinador ya no apaga el audio de los otros (`services/audioSession.ts`).
- Sentry Logs: «[oración] el rato ha acabado sin campana», con el motivo. Solo JS.

## 2026-12-28 22:50 — Repaso antes de la build 2.8

- **Los cambios de canciones guardados sin red salen solos.** La app decía «se enviará solo en cuanto vuelva», pero solo lo intentaba con el
  editor de canciones abierto. Ahora lo hace al abrir la app, al volver a ella y al recuperar la conexión (`flushOutboxWhenOnline`).
- **Dependencias al día** para una build que dura meses: Expo 58.1.5 y lo que pide (Router 58.1, Worklets 0.13.3), Firebase 13.5,
  Audio API 1.0.3 y los avisos de seguridad que se arreglan sin saltos. `expo-doctor`: 20 de 20. Lleva código nativo.
- **heroui-native 1.1.2** ya trae el arreglo de la web que llevábamos en un parche: el parche se quita.
- `npm run eas:build*` baja antes las canciones de hoy, para que la app recién instalada no salga con las de hace meses.
- **Sentry revisado antes de la build**: «Continuar con Apple» se reintenta si el iPhone aún no estaba listo para enseñarlo (MCMAPP-1X), y
  quitar el temporizador de oración de la pantalla de bloqueo ya no cuenta como fallo (MCMAPP-4E). Audio API 1.0.3 trae el arreglo del cierre
  de la app al cambiar la salida de audio (MCMAPP-3W).

## 2026-12-28 22:21 — Reglas de Firebase: la vigilancia avisa y no las quita

- Si en la hora siguiente a un despliegue se bloquea algo necesario, GitHub avisa y las reglas se quedan puestas. Volver a las de antes
  es siempre cosa de una persona, con el botón. Un despliegue que falla al momento sí deja las que había.
- `comprobar` cuenta lo permitido y lo bloqueado en las últimas 48 horas, y la vigilancia apunta qué zona se bloqueó.
- La app no cambia.

## 2026-12-27 21:31 — Reglas de Firebase desplegadas

- **Puestas en producción el 27/12/2026 a las 21:29.** Los datos de cada persona (`/users`) solo los lee ella, y nadie puede hacerse
  administrador. Las dos banderas de `/_config` están encendidas: el panel sigue igual, menos **Usuarios**, que necesita `FIREBASE_DB_SECRET`
  en Vercel.
- Desde ahora, lo que cambie en `database.rules.json` se despliega solo al entrar en `main`. No se tocan a mano en la consola.
- `/notifications` lleva índice por `createdAt`.
- La app no cambia.

## 2026-12-27 05:10 — Expo Observe en marcha

- `expo-observe` estaba instalado sin usar: ahora mide el arranque, la descarga de las OTA y los crashes nativos, en la pestaña Observe de expo.dev (`utils/observe.ts`, `docs/desarrollo/OBSERVE.md`).
- No mide pantalla por pantalla: mandaría los params de cada ruta, y en Comunica llevan ids de personas. Los errores de JS siguen yendo solo a Sentry.
- EAS CLI 28.5 en los workflows (antes 21.0.2): lo pide la subida de símbolos de `eas.json`.

## 2026-12-27 05:10 — La tarjeta de un monitor enseña lo que su delegación haya abierto

Los datos delicados ya no tienen un «nunca» fijo: cada delegación decide en Comunica Tools. Si abre a los monitores la otra salud, la
dirección, los certificados o los apuntes de otro monitor, llegan en su tarjeta (`more` de `GET /v1/monitors/:id/card`), por apartados.
De partida no hay nada abierto. Nada de esto se guarda en el móvil.

## 2026-12-27 00:40 — Comunica: cada delegación decide quién ve qué

- **La app pinta solo lo que su delegación enseña.** La matriz se edita en Comunica Tools → Privacidad y la aplica el servidor: por cada
  dato (teléfonos, correos, salud, dirección, documento, autorizaciones, avisos) y papel, «No», «Su grupo», «Su etapa» o «Toda la
  delegación». Lo oculto se dice en una línea con candado, sin confundirlo con un dato que falta (`utils/comunica/privacy.ts`).
- **La ficha de un monitor ya no se abre a sus compañeros**: sale una tarjeta con sus grupos y lo que la delegación enseñe
  (`components/comunica/grupos/MonitorCard.tsx`).
- **«Hoy le estoy cubriendo»**, en otro grupo y en sus fichas: abre teléfonos y salud hasta medianoche y queda apuntado (`CoverCard.tsx`).
- Al cambiar la matriz se tiran las fichas guardadas en el móvil (`services/comunica/privacyTag.ts`), y lo abierto solo por hoy no se guarda.
- Con un servidor sin la matriz, todo sigue como antes. Laboratorio: «Privacidad estricta». Solo JS.

## 2026-12-27 00:50 — 2.8: avisos y sugerencias del cantoral, directos al Buzón del editor

- **Avisar de un fallo y sugerir una canción** entran directamente en el Buzón del editor (`services/songReports.ts`), con copia en Firebase.
  Si la web no contesta, van a Firebase con la misma clave: aunque llegue por los dos caminos, es un solo aviso.
- El aviso que da la app sola cuando una canción no se puede leer sale una vez por canción mientras esté abierta, no cada vez que se entra.
- Solo JS, pero sale con la 2.8.

## 2026-12-27 00:11 — Comunica: buscador de eventos, acompañamientos, avisos y pagos

- **Lista de un evento** (y los grupos de actividad): el buscador va por palabras sueltas, sin tildes y en cualquier orden. Nombre y segundo
  apellido ya encuentra a la persona (`matchesQuery`, `utils/comunica/search.ts`).
- **Acompañamientos**: programar después de escribir en «Ya hemos hablado» no borra el texto (la hoja se queda abierta para guardarlo), y el
  botón general programa otro aunque ya haya uno con esa persona, en vez de moverlo.
- **Avisos de comportamiento** que el servidor rechaza: se pueden descartar, no solo reintentar.
- **«Avisos en este móvil»**: salen también la sesión del sábado y los acompañamientos por apuntar, a quien le llegan. Sin interruptor: el
  servidor aún no tiene una preferencia para ellos.
- **Pagos**: el móvil recuerda cada intento por separado (lista en el cajón `payattempt`; lo guardado antes sigue valiendo).
- Solo JS.

## 2026-12-27 00:08 — Las Cloud Functions pasan a Node 22

- `functions/package.json` y `firebase.json`: Google retiró Node 20 el 30/10/2026 y ya no deja desplegar con él. Sin este cambio no se podía
  publicar el arreglo de `cacheCalendarIcs`. La app no cambia.

## 2026-12-26 23:53 — 2.8: coros y playlists, por la web del editor

- **Los coros y las playlists compartidas se leen y se guardan en la web del editor** (`utils/webChoirs.ts`), que las deja también en Firebase
  al momento, y al revés: quien tenga una versión anterior ve lo mismo y puede seguir cambiándolas. Si la web no contesta en 7 segundos se
  hace como siempre contra Firebase, y ella lo recoge después.
- Guardar en el coro es **una sola llamada** (la lista, su sitio en el coro y lo cantado): ya no puede quedarse a medias.
- Las playlists de un coro ya no caducan a los seis meses. Renombrar o borrar un coro se hace en el editor, sección Coros.
- El coro en vivo sigue en Firebase, que avisa al instante. Solo JS, pero sale con la 2.8.

## 2026-12-26 20:24 — Reglas de Firebase: se despliegan con un botón y vuelven atrás solas

- **«Reglas de Firebase»** en GitHub Actions: `comprobar`, `desplegar` o `volver`. Guarda las de antes, enciende las banderas de `/_config`,
  prueba como un móvil y como el panel, y si algo falla vuelve a poner las de antes. Después vigila una hora. El primer despliegue es siempre a
  mano; los siguientes, al fusionar en `main`. Cada noche se comprueba que siguen puestas (`scripts/reglas-firebase.mjs`).
- `npm run test:reglas` ensaya también el despliegue entero en el emulador (`scripts/ensayar-despliegue.mjs`) y cubre lo que hace el editor web.
- Añadida la escritura de **`songs/version`**, con la que el editor web avisa a MCM App 2.8 y Cantoral 1.2 de que hay cambios.
- Guía en `docs/desarrollo/FIREBASE_REGLAS.md`. La app no cambia y **las reglas siguen sin desplegar**.

## 2026-12-26 04:55 — 2.8: el cantoral, directo de la web del editor

- **Las canciones y sus etiquetas se leen de la web del editor** (base de datos), no de Firebase. Se baja **solo la categoría que cambia**
  (`utils/webCatalog.ts`, `hooks/useFirebaseData.ts`). Si la web no contesta, Firebase como hasta ahora. Lo demás de la app no cambia, y las
  versiones anteriores siguen recibiendo todo por GitHub → Firebase.
- **Lo publicado llega al momento con la app abierta**: la web apunta la última versión en `songs/version` (Firebase) y la app lo escucha
  (`components/CatalogBackground.tsx`). Nadie pregunta cada rato. Y **deslizar hacia abajo** actualiza también dentro de cada categoría.
- **El editor guarda en la web, no en el NAS** (`services/songEditorService.ts`), y lo publicado se ve al momento. Ya no se lee `songs/editor/url`.
- **Una canción que cambia de número o de categoría ya no desaparece** de «Tu selección», las playlists del coro, su historial ni los enlaces:
  se busca por su nombre sin el número (`utils/songRef.ts`, `components/playlist/SelectionKeeper.tsx`). Con dos del mismo nombre no se adivina.
- La semilla se saca también de la web (`scripts/snapshot-cantoral.mjs`).
- La web del editor es ahora `cantoraladmin.movimientoconsolacion.com` (`utils/webEditor.ts`). La de antes sigue funcionando.
- Si el control antirrobots de Vercel corta un guardado, el cambio se queda en la cola del móvil y se envía después; antes se descartaba.
- **De dónde salen las canciones**, en el Laboratorio Alpha (siete toques en la versión): «Neon · versión N» o «Neon no contesta».
- Versión y `runtimeVersion` 2.8.0: va en build nativa.

## 2026-12-26 04:40 — Reglas de Firebase: completas, sin desplegar

- `database.rules.json` no cubría **`/tecnica`** (el área técnica de MCM Cantoral entera) ni la escritura de **`songs/cantoralConfig`** (Navidad
  y Revisión del panel): desplegarlas las habría dejado sin funcionar. Añadidas.
- **`npm run test:reglas`**: prueba las reglas con el emulador de Firebase, también lo que hacen las versiones antiguas desde la 2.0.0.
- El proyecto del despliegue era el equivocado (`mcmapp-39b71`, sin base de datos): ahora `mcmappconsolacion`. El workflow **solo se lanza a
  mano** y se para si `/_config` no está sembrado.
- La app no cambia. Las reglas de verdad siguen como estaban.

## 2026-12-25 22:25 — Caza de bugs (6): lo que quedaba de Comunica

- **Pagar «en el navegador»** ya funciona: la hoja de la app cargaba a la vez la dirección del banco, que es de un solo uso
  (`components/comunica/pagos/PayScreen.tsx`).
- **Pasar lista**: las marcas descartadas ya no vuelven al abrir la lista, dos listas guardadas a la vez no se pisan el borrador, una lista
  recién subida no se vuelve a anunciar ni pisa lo leído, y «Sin registro» no sale como «Pasada» en la portada.
- **«Mis datos»**: lo escrito mientras se guarda no se pierde, y guardar no deshace lo que otra persona cambió en otros campos.
- **Eventos**: «Deshacer» un reparto de habitaciones funciona también con la pantalla cerrada.
- **Coordinación**: un monitor recién vinculado no vuelve a salir «Sin grupo»; un doble toque no crea dos seguimientos ni dos reuniones; al
  dejar de invitar a alguien, el mensaje habla de la anulación; el aviso de listas sin subir distingue las rechazadas.
- **Calendario y documentos**: una sesión que falla al cargar se puede reintentar, el calendario se pone al día al apuntarse, «Compartir» vale
  tras volver a la app y las copias de los archivos se borran del móvil. La precarga de fichas se repite si se cortó.
- **Cantoral**: «cuándo se cantó» cuenta la playlist recién guardada en el coro, y volver a tocar la categoría al ordenar canciones no deshace
  lo movido.
- Solo JS.

## 2026-12-25 22:11 — Limpieza: fuera lo que ya nadie usaba

- **`utils/pendingCloudPlaylist.ts` borrado**, con el efecto de `CategoriesScreen` que lo leía: los enlaces de playlists y del coro van
  directos a «Tu selección» desde hace tiempo y nadie dejaba ya nada pendiente. En MCM Cantoral se sigue usando.
- Fuera funciones sin uso (o que solo usaba su propio test) y unos 55 estilos huérfanos. En la zona espejo (`arrangements`,
  `chordNotation`, `songEditor`, `songTags`) se quita lo mismo en MCM Cantoral.
- La app se comporta igual. Comunica no se ha tocado. Solo JS.

## 2026-12-25 21:55 — Caza de bugs (5): pagos, inscripciones, exportación de Contigo y calendarios

- **Pagos**: «Ya tienes tu plaza» salía en otra inscripción sin pagar o en la de otro hijo, y al volver del banco sin red decía «Pago hecho»
  aunque se hubiera rechazado. Ahora el aviso es solo de lo que se estaba pagando y, sin respuesta, se dice que se está esperando.
- **Guardar tras un corte de red**: si se corregía algo (el IBAN, datos, un documento), la app decía «guardado» y quedaba lo primero. El
  `clientId` cambia si cambia el contenido (`hooks/comunica/useClientId.ts`).
- **Inscribir a dos hijos**: lo escrito para uno ya no pasa al otro al cambiar de persona.
- **Documentos**: las fotos se suben a 2.000 px de ancho (iban a 800 y la letra pequeña no se leía), y elegir un segundo archivo que no vale ya
  no estropea el primero.
- **Lo pendiente de Comunica** no se pierde si se guarda algo nada más abrir. Tras un «no tienes permiso» (403) la app espera 5 minutos antes
  de volver a pedirlo sola.
- **Contigo**: la exportación trae las revisiones de la cuenta que el móvil no tiene, y avisa si no ha podido; «Añadir hora» funciona cerca de
  medianoche; un día sin frase no deja sin frase a los demás avisos.
- **Agenda**: una página de error o el portal de una wifi ya no la vacían. En la Cloud Function `cacheCalendarIcs`, también:
  **pendiente de desplegar** (`functions/src/calendarFeed.ts`).
- **Lecturas**: si Vida Nueva no trae el evangelio, se queda el de Dominicos (`scraper-lecturas/`).
- **Cantoral**: borrar una playlist de la nube no borra la de otro coro si el código se ha vuelto a dar, y el metrónomo no arranca solo después
  de pararlo. El globo de avisos ya no cuenta los borrados.
- La app, solo JS.

## 2026-12-25 22:05 — Rendimiento: arranque, listas, directo y datos

- **Arranque**: cada módulo se ejecuta la primera vez que se usa, no al abrir la app (`inlineRequires`, `metro.config.js`). Lo que tiene que
  correr al arrancar va en `utils/arranque.ts`; lo vigila `__tests__/arranqueImports.test.ts`. En web (móvil simulado), de 5,6 a 5,4 s.
- **Web**: los bundles con hash ya guardados no se vuelven a pedir en cada visita (`public/sw.js`).
- **Directo**: cada móvil que sigue late cada 30 s, y cada latido repintaba el directo entero en todos. Ahora los latidos se aplican como
  mucho cada 15 s y lo demás (canción, avisos, quién entra) al momento (`utils/liveSessionDiff.ts`).
- **Lista de canciones**: «mi coro» se lee del móvil una vez para toda la app, no una por canción (`hooks/useMyChoir.ts`).
- **Contigo**: la portada pedía dos veces las lecturas del día; ahora una (`hooks/useDailyReadings.ts`).
- Solo JS.

## 2026-12-25 21:20 — Caza de bugs (4): pañuelo, Comunica y editor de canciones

- **Pañuelo**: un intercambio ya no pierde piezas si se corta la red al proponer o si se ofrece otra antes de recoger la anterior
  (`hooks/usePanueloTrade.ts`). Dato nuevo en el móvil: `owner` en `@panuelo_state`; al entrar otra cuenta, lo de la anterior se aparta en vez de
  subirse a la suya. Elegir color en un móvil nuevo ya no descose el pañuelo.
- **Carismochito**: atrapar uno sin red en un móvil nuevo bajaba el contador de la nube, y la colección se mezclaba entre cuentas
  (`contexts/CarismochitoHuntContext.tsx`).
- **Comunica, gestor de evento**: corregir la forma de pago ya no cambia lo cobrado, la caja no cuenta como dentro a quien no lo está y juntar a
  varios en una habitación no cuenta dos veces a quien ya dormía en ella.
- **Comunica, sesión**: en el texto del aviso se pueden poner espacios; el aviso dice bien «hoy» o «mañana» y sigue al título y al día si se
  corrigen; una hora a medio escribir avisa en vez de perder ese momento; con una sola parte no se manda una actividad que no se ve.
- **Comunica, pasar lista**: «Sin registro» se lleva las marcas, y una lectura antigua no pisa lo recién guardado. Un seguimiento a medio
  escribir sobrevive a volver a la app sin cobertura.
- **Cantoral**: los cambios de canciones sin enviar se perdían con la sesión caducada y sin red; cambiar el tono con un corchete raro (`[la-]`) daba
  la pantalla de error; el editor repetía la cabecera; «Fadd9» y «CM7» se leían mal. Mismos arreglos que en MCM Cantoral.
- Solo JS.

## 2026-12-25 21:15 — Comunica: acompañamientos programados

- **«Nuevo acompañamiento»**, arriba en la portada de quien acompaña, en «Mis acompañados» y en la ficha (sustituye a «Apuntar un
  momento»). Una hoja con «Ya hemos hablado» y **«Programar»**: día, hora, lugar, de qué quieres hablar e invitación.
- **En el CRM es un seguimiento «Programado»**, y escribir lo hablado completa ese mismo («Realizado»); quitarlo lo deja en «No realizado».
- Lista **«Programados»** y pastilla en cada acompañado: azul, programado; violeta, hoy; ámbar, por apuntar. Un programado no cuenta como
  momento hasta que se escribe lo hablado (40 letras o más).
- **Aviso al día siguiente** (`accompaniment_due`) que abre la ficha con la hoja de ese día (`?apuntar=`). Se prueba en el Laboratorio.
- **Invitación de calendario por correo** para quien lo programa y, si se quiere, para la otra persona, con o sin app.
- Servidor: `/v1/accompaniment/plans` (comunicaMiddleware). Sin él desplegado (y su migración), la app solo ofrece
  apuntar lo ya hablado. Solo JS.

## 2026-12-25 20:15 — Comunica: los documentos y las fotos vuelven a subir desde el móvil

- Documentos, certificados y foto de perfil no llegaban a salir del móvil: desde Expo 58 el `fetch` de la app no admite la forma
  `{ uri, name, type }` de React Native, y se leía «Sin conexión con el servidor». Ahora se manda el contenido del archivo con su nombre
  (`localFilePart`, `services/comunica/localFiles.ts`). En web no cambia nada. Guardarraíl: `__tests__/comunica/fileUploadBody.test.ts`.
- Solo JS.

## 2026-12-25 17:45 — Cantoral: acordes de paso, `[(Em)]`

- Un acorde entre paréntesis es un acorde de paso (la forma de ChordPro): en Do Re Mi se lee «(mim)» y «(FA)», cuando antes salía «(em)» y «(F)»
  (`passingChord` y `convertChord`, `utils/chordNotation.ts`). El editor ya no lo marca como error y traduce «(lam)». Mismo cambio que en MCM
  Cantoral. Solo JS.

## 2026-12-25 17:10 — Caza de bugs (3): playlists y coro en vivo del cantoral

- **Relevo del coro**: si otra persona tomaba el mando, quien dirigía seguía publicando a la vez y, al salir, cerraba el directo de todos. Ahora
  pasa a seguir (`contexts/ChoirSessionContext.tsx`).
- **Tras pasar los cantos del domingo a «Tu selección»**, seguía enlazada a la playlist anterior (la del coro o la de «Mis playlists») y
  ofrecía actualizarla: se podía machacar. Y «Subir a mi coro» desde ahí no abría la hoja (`hooks/usePlaylistLink.ts`, `SundaySongsScreen`).
- **Abrir un `.mcm`** conserva tonos, cejillas y orden, y si abre la app no lo pisa la lista guardada (`hooks/useIncomingPlaylist.ts`,
  `contexts/SelectedSongsContext.tsx`).
- **QR sin conexión**: con dos canciones con el mismo número en una categoría llegaba la otra (`utils/offlinePlaylist.ts`).
- **Sin red**, avisar de un error, sugerir una canción, subir o actualizar una playlist y ponerse a dirigir lo dicen al momento. El enlace de un
  directo ya cerrado también.
- Solo JS.

## 2026-12-25 16:05 — Caza de bugs (2): avisos, agenda, cuenta y encuestas

- **Tocar una notificación con la app cerrada abría Inicio**, no el aviso: ese toque llega antes que el listener y no se pedía
  (`notifications/usePushNotifications.ts`). Espera a que haya navegador (bienvenida, mantenimiento, actualizar).
- **Cancelar al «Eliminar cuenta» borraba igualmente los datos de la nube**: ahora se vuelve a entrar antes de borrar nada, y solo se borra la
  cuenta pedida (`contexts/AuthContext.tsx`).
- **Agenda**: un error de Google ya no la vacía, cambiar de delegación no deja la de la anterior, lo que acaba a medianoche no sale al día
  siguiente, los eventos de Outlook y Apple ya no se descartan y **los que se repiten salen todos los días** (`RRULE`, `EXDATE` y sesiones
  movidas o canceladas; `utils/icsParser.ts`). El nodo precacheado no cambia de forma, pero no trae las repeticiones hasta que se despliegue
  la Cloud Function, que usa este mismo fichero.
- **Encuestas, evaluaciones, muro y sugerencias sin red**: avisan en vez de quedarse en «Enviando…» (`assertOnline`, `services/firebaseWrites.ts`).
- **Con la app abierta de un día para otro, Inicio y el Calendario seguían en ayer**: hook nuevo `hooks/useToday.ts`.
- **Un evento restringido se quedaba en «comprobando»** si su regla llegaba durante otra comprobación (`contexts/EventAccessContext.tsx`).
- **Al cerrar sesión se quedaba el nombre de la cuenta** y la siguiente persona firmaba con él.
- **«Avisar de un error» en una canción con puntos en el título** no se mandaba (`components/ReportBugsModal.tsx`).
- Solo JS.

## 2026-12-25 15:01 — Cantoral: editar una canción en la web

- **«Editar en la web»** en el menú de la canción, debajo de «Editar canción»
  (administradores): abre esa canción en el editor web del cantoral. En el
  móvil y el iPad, en el navegador del sistema dentro de la app, no en un
  `WebView`, porque Google no deja iniciar sesión ahí; en web, en otra
  pestaña. El editor de la app no cambia (`utils/webEditor.ts`).
- Solo JS.

## 2026-12-25 11:13 — Contigo: caza de bugs (lo marcado, lo subrayado y el cambio de día)

- **Lo marcado con mala red se desmarcaba solo**: la copia de la nube se fundía con lo leído antes de descargarla y la portada releía el disco
  con un guardado a medias (`contexts/ContigoHabitsContext.tsx`).
- **Con la app abierta de un día para otro, Contigo seguía en ayer**: «hoy» se revisa a medianoche y al volver a primer plano.
- **Al pasar de día se quedaban las lecturas del anterior** (y «Guardar» las archivaba con la fecha nueva): `hooks/useDailyReadings.ts`.
- **Lo subrayado sin red se borraba al reabrir con sesión**. Dato nuevo y opcional: `updatedAt` en `users/<uid>/contigo/bookmarks/<fecha>`; gana
  la copia más reciente y se sube lo pendiente. Lo subrayado en un día futuro se recoloca por su frase cuando cambia el texto.
- **«Tu año» en enero**: quien no tenía nada del año anterior se quedaba en él sin poder pasar al nuevo.
- **Temporizador (Android)**: pausar desde la pantalla de bloqueo quita el aviso de fin, y reanudar lo pone a la hora nueva.
- **Examen del día**: pasar a otro día nada más guardar ya no cierra la pantalla.
- Solo JS.

## 2026-12-25 10:56 — Cantoral: cambiar el tono de una canción con `{key: Aadd9}`

- **Una canción con un acorde en `{key:}`** («Aadd9») daba la hoja de error al cambiarle el tono (Sentry MCMAPP-4C). `parseChordPro` se queda
  con la nota («A»; sin nota, la canción va sin tono) y `transposeKey` ya sabe transportar «Aadd9». Test: `__tests__/songDocumentRareKey.test.ts`.
- Solo JS.

## 2026-12-25 02:20 — Cantoral, canción nueva: la foto vuelve a llegar a la IA, y también un PDF

- **La foto no llegaba a salir del móvil**: desde Expo 58 el `fetch` de la app es el de Expo, que no admite la forma `{ uri, name, type }`
  de React Native. Lanzaba antes de enviar nada y se leía «El cantoral no contesta». Ahora se manda el archivo de `expo-file-system`
  (`services/songEditorService.ts`), y el motivo de verdad de un fallo queda en el registro. Guardarraíl: `__tests__/songEditorUpload.test.ts`.
- **«Elegir un PDF»** en «Canción nueva» (el servidor ya los leía; la app no dejaba elegirlos). Se espera a la IA hasta 8 minutos.
- Solo JS.

## 2026-12-24 22:30 — Cantoral: lo que le faltaba de MCM Cantoral (hoja, coro, sin conexión, playlists)

- **Coro en vivo**: empezar, cerrar o caducar una sesión **ya no borra los apuntes** que quien dirige dejó en el coro desde MCM
  Cantoral (`services/choirSessionService.ts` escribe con `update` en las claves de coro, nunca con `set`).
- **Hoja de canción**: si el sistema mata el WebView, se vuelve a montar sola (normal y pantalla completa); se maqueta una vez al abrir
  y no tres; abcjs solo arranca al abrir una partitura; el último acorde ya no se corta por la derecha; los arreglos van más grandes y
  pegados a la sección que anuncian; un estribillo plegado se despliega si el original no está a la vista.
- **Siempre el título** de la canción, nunca el nombre del archivo (`utils/songTitle.ts`, guardarraíl `__tests__/songTitle.test.ts`).
- **Sin conexión desde la primera vez**: la app lleva dentro una copia del cantoral (`assets/cantoral/semilla.json`, solo iOS y Android)
  que se usa mientras no haya una más nueva guardada. La rehacen los workflows antes de cada OTA y build. Ver `docs/desarrollo/OTA.md`.
- **Avisar de un fallo desde la línea**: mantener pulsada una línea abre el aviso con la línea citada y «Acorde · Letra · Otra cosa». En
  `songs/fallitos` llegan además `line`, `lineText` y `kind`.
- **Administradores**: mantener pulsado un arreglo lo cambia o lo quita, y desde «Tono» se guarda el tono en el cantoral. Los dos se
  guardan por el editor de canciones (`saveSongContent`), ya no en `songs/ediciones`.
- **Mis playlists**: varias playlists guardadas con nombre en el móvil, desde el menú ⋯ de «Tu selección».
- Solo JS.

## 2026-12-24 17:50 — Cantoral web: las listas vuelven a hacer scroll con el dedo

- En el móvil, por web, «Tu selección» (las dos pestañas) y las listas de canciones no se desplazaban: cada fila deslizable
  (`ReanimatedSwipeable`) quedaba con `touch-action: none` y se comía el dedo. react-native-gesture-handler 3.3.0 pierde el
  `touchAction="pan-y"` de su propio detector al aplicar la config del gesto. Parche `patches/react-native-gesture-handler+3.3.0.patch`
  (`touchAction: 'pan-y'` en la config del pan) y guardarraíl `__tests__/swipeableWebTouchAction.test.ts`.
- Deslizar para quitar sigue funcionando. En nativo no cambia nada.

## 2026-12-24 11:10 — Comunica: abrir la app ya no lo pide todo dos veces

- Al abrir la app, las consultas del área **esperan a saber quién ha entrado y a recuperar lo guardado** (unos milisegundos;
  `IsRestoringProvider` en `ComunicaAreaProvider`). Antes salía una tanda sin sesión, otra al entrar y otra más al vaciar la caché de
  «la persona anterior»: unas 17 peticiones, y lo guardado hace un minuto no se aprovechaba. Era casi todo el gasto de CPU en Vercel.
- Quién eres y tus grupos valen **una hora** al abrir (`STALE.identity`); lo de hoy y las listas, igual que antes (5 min y 30 s). Tirar
  para refrescar lo relee siempre.
- «¿A quién ves?»: tocar a un hijo antes de que termine de cargar quién eres ya no se pierde.
- Solo JS.

## 2026-12-24 00:40 — Listas: descartar tus cambios y ver siempre lo que marcan los demás

- **Un borrador olvidado ya no tapa la lista** que otra persona ha guardado: lo que no has tocado sigue al servidor y lo tuyo se queda
  encima, sin guardar. Vale para la lista de un grupo, la de monitores (sábados y reuniones) y la de un evento.
- **«Descartar mis cambios»** en la barra de guardar y al salir. Si la lista ha cambiado desde que empezaste, la barra lo dice.
- Arreglado: con la lista abierta, si otra persona la cambiaba salía «Cambios sin guardar» sin haber tocado nada, y guardar pisaba lo suyo.
- Una subida rechazada (no solo la atascada) también se puede descartar, y en eventos ahora también.
- Las listas se releen al abrirlas si tienen más de 30 s (antes 5 min).

## 2026-12-23 02:20 — Comunica: acompañamiento de monitores, de arriba abajo

- **Portada propia para quien solo acompaña**: entra y ve a sus acompañados y cómo van, sin «Pasar lista» ni grupos. Quien además es
  monitor o coordina tiene el bloque «Acompañamiento» en su portada.
- **Pantalla «Acompañamiento»** (`coordinacion/acompanados`) con «Mis acompañados» y «Todos»: quién acompaña a quién, cuántos lleva y si se
  llega a los **3 momentos por curso** (días con un seguimiento de acompañamiento). Ruta nueva `coordinacion/acompanante/[id]`.
- **Nombrar acompañantes** (crea la relación en el CRM) y **asignar a quién acompaña cada uno**, desde la app. Coordinación sin
  acompañamiento no lo ve.
- **Ficha del monitor para quien acompaña**: contacto, momentos y notas, cómo le va en su tarea y, al final, el papeleo; «Apuntar un momento».
- Servidor: `/v1/accompaniment…` (comunicaMiddleware, ya en producción). Solo JS.

## 2026-12-22 11:25 — «Mis acompañados»: anterior/siguiente solo entre los elegidos

- La ficha de un monitor abierta desde «Mis acompañados» (`?desde=acompanados`) pasa con anterior/siguiente solo por
  los monitores que has elegido, en bucle (del último al primero). Antes recorría todo «Tu equipo».
- `neighborsOf(list, id, wrap)` en `utils/comunica/team.ts`; con dos elegidos solo sale «Siguiente».

## 2026-12-21 07:45 — Comunica: pantalla de inscripción / respuesta más ordenada

- La cabecera del alta corta (y del «Sí, vamos / No podemos ir») es ahora **una tarjeta**: cápsula de fecha, «Inscribes a Carla en», el
  nombre del evento y sus fechas, y una fila «Ver la actividad». **Ya no se pinta la descripción** del evento: venía del cuerpo de la web
  en texto plano, repetía nombre y plazo y se cortaba a media frase.
- Las preguntas abiertas y «Comentarios» van juntas en una tarjeta («Tus respuestas» / «Algo más», `AnswersSection`), también al
  modificar una inscripción. Si el evento ya pregunta por alergias, el ejemplo de «Comentarios» no lo repite.

## 2026-12-20 23:50 — Partituras plegadas por defecto (y recuerda tu instrumento)

- Las partituras ABC de la hoja salen **plegadas** tras una barra «▸ PARTITURA · Trompeta» (44 pt de alto) y se abren con un toque;
  cerradas, abcjs no las pinta hasta que se abren.
- **Recuerda el instrumento sin preguntar**: abrir la de flauta hace que la próxima canción traiga abiertas las de flauta (y las demás
  plegadas); plegarla la vuelve a dejar plegada. Abrir una abre todas las de ese instrumento en la canción. Se guarda en AsyncStorage
  (`@mcm_abc_scores_open_v1`, `utils/abcFoldPref.ts`); la hoja avisa con `{ type: 'abc-fold', key, open }` y lo recoge `SongDisplay`.
- El PDF de playlists y la vista previa del admin (`mcm-sheet.js`) siguen con las partituras a la vista (sin `abcFold`).
- MCM Cantoral no cambia: ya tenía su propio plegado de partituras (`abc-folded`, por canción). Solo JS.

## 2026-12-20 22:30 — Acceso por DNI: elegir a qué correo de la familia se manda

- Quien entra con el DNI de alguien **sin correo propio** (un hijo) y cuya familia tiene **varios correos distintos** ve «¿A qué correo te lo mando?»
  con los correos tapados y el nombre recortado de quien lo lleva; el código solo se manda al elegido, y «Reenviar» va al mismo. Con un solo
  correo posible, se manda directo como antes. Quien tiene correo propio lo recibe siempre en el suyo.
- Depende del middleware (`canChoose` / `pick` en `POST /v1/auth/code`): sin él desplegado, la app no pregunta (el servidor antiguo
  no devuelve `choose`). Solo JS.

## 2026-12-20 21:07 — Check-in del gestor: tarjeta en la puerta y nueva ordenación

- **Cobro en la puerta con tarjeta** (datáfono), además de Bizum y efectivo.
  La cabecera suma también lo cobrado con tarjeta.
- **Ordenación**: de base, **por delegación y curso** (cada delegación aparte,
  la que más gente lleva arriba; dentro, por apellido). En «Filtros», también
  Curso, **Delegación y grupo**, Grupo, Todos juntos (alfabético), Edad,
  Delegación, Papel y Habitación. Por delegación, la más grande arriba.
- Menos texto en la hoja de cobro, en la del precio y al pie de la lista.

## 2026-12-20 20:25 — Comunica: personas de fuera y «Eventos que gestionas» al final

- **Personas de fuera**: el contrato (`ManagedRegistration`, `EventPerson`)
  trae `external: true` para quien en el CRM solo tiene el papel «Externo»
  (comunicaMiddleware PR 46). En el check-in de un evento que gestionas van en
  su sección «De fuera» (menos agrupando por habitación) y en la lista del
  autobús en su bloque «De fuera», antes de los monitores.
- **«Eventos que gestionas»** baja al final de la portada (equipo y familia)
  cuando ya no hay ninguno hoy ni por venir y el último acabó hace 2 días o
  más (`managedEntryLate`).

## 2026-12-20 20:00 — Acceso: el DNI de un hijo sin correo llega al correo de su familia

- Con el DNI de alguien **sin correo propio** (un hijo), el middleware ya no contesta `no_email` si su madre, padre o tutor/a vigentes tienen correo: manda el acceso a ese buzón y se entra en la ficha del familiar (donde está el selector de hijos). Mismo arreglo que la web (comunicaAreaPrivada, mismo día). `sentTo` enseña el correo del familiar tapado.
- El aviso de `no_email` pasa a «…no tenemos un correo tuyo ni de tu familia…». Solo JS (el cambio de fondo está en comunicaMiddleware).

## 2026-12-20 13:40 — Sentry: hojas que iOS no puede abrir, enlaces de Fotos y menos ruido

- **Hojas (`BottomSheet`)**: si iOS no tiene aún quién la presente («No
  presenting view controller found», Sentry MCMAPP-48), se reintenta una vez
  a los 350 ms; si tampoco, se da por cerrada con `onClose` para que la
  pantalla no la crea abierta sin verse y se pueda volver a tocar. Helper puro
  `utils/presentWithRetry.ts`, el mismo que usa MCM Cantoral.
- **Fotos**: los enlaces de álbum `http(s)` se abren sin preguntar antes a
  `Linking.canOpenURL`, que con Google Photos decía que no en algunos iPhone
  y salía «Enlace no válido» (MCMAPP-44).
- **`isOfflineError`**: un error con `name` `TimeoutError` o `AbortError`
  (un `fetch` con plazo o cortado) cuenta como sin red, y `filterEvent` lo
  descarta aunque el mensaje no lo diga. Igual que en MCM Cantoral, que copia
  `utils/networkErrors.ts` y `utils/sentryFilter.ts`.
- **Menos issues que no son fallos de la app**: «sesiones del sábado» y
  «mandar la sesión» ya no repiten lo que el cliente de Comunica avisa
  (403, 5xx, plazo) ni avisan de sin red o de sesión cambiada
  (`utils/comunica/worthWarning.ts`); las Live Activities que iOS no deja
  empezar con la app en segundo plano, en aparatos sin ellas o ya quitadas
  van a `logger.info` (`utils/liveActivity/expectedErrors.ts`); Google Books
  / Open Library sin respuesta van a los Logs de Sentry (`logger.observe`).
- Triage de Sentry del 20/12/2026 en `docs/desarrollo/SENTRY.md`.

## 2026-12-16 19:15 — Contigo: la rueda de emociones, a pantalla completa como el prototipo A

- La rueda sale de la página: en «Mi rato de oración» y al final del
  temporizador queda una tarjeta («Elige en la rueda» o las palabras
  elegidas + «Cambiar») que abre la rueda a pantalla completa, de noche:
  buscador, familia en grande con su brillo, nube de burbujas que flotan,
  rueda enorme asomando desde abajo, hoja «Me siento así» y «Hoy te
  llevas…». Sigue el prototipo A del lienzo «Ruleta emocional».
- Arreglado que el giro «se liara»: el gesto iba en la vista que gira
  (coordenadas que giraban con ella), se recreaba en cada render y en web
  medía contra el trozo de SVG tocado. Ahora va en un contenedor quieto,
  con coordenadas absolutas, inercia y el resaltado en el hilo de UI.
- Ficheros nuevos: `components/contigo/emotion-wheel/EmotionWheelScreen.tsx`,
  `EmotionWheelSheets.tsx` y `WheelDial.tsx`. Detalle en
  `docs/funcionalidades/RUEDA_EMOCIONES.md`.

## 2026-12-16 00:25 — Contigo: rueda de emociones después de rezar

- **«¿Qué te llevas de tu oración?»** sustituye a las cinco emociones de
  «¿Cómo ha ido tu oración?», en «Mi rato de oración» y al final del
  temporizador. Rueda de siete familias que se gira con el dedo, nube de
  burbujas con sus emociones y tarjeta para afinar el matiz, con la frase bajo
  una «i». Buscador en las tres capas desde el primer día. Hasta **tres**
  palabras; la primera es la principal.
- Vocabulario: la rueda de Alma Serra en tres niveles, con **Consuelo**
  (Cercanía de Dios, Alivio) y **Desolación** (Sequedad, Lejanía de Dios) y los
  retoques votados (Desafío, Evitación, Descontrol…). Las familias pasan a
  llamarse **Ira** y **Asco** y se suman **Sorpresa** y **Calma**.
- **Datos:** campo nuevo `prayerFeelings` (ids) en el registro del día;
  `prayerEmotion` se queda con la familia de la principal y admite `surprise`
  y `calm`. Lo guardado antes sigue valiendo; `setPrayerDone` recibe las
  palabras como 5.º argumento opcional.
- Paleta pastel nueva de las familias (`PRAYER_EMOTIONS`), también en el
  calendario de oración y en «Tu mes» de la portada.
- Decisiones, compatibilidad y lo pendiente (la pregunta ignaciana, aparcada):
  `docs/funcionalidades/RUEDA_EMOCIONES.md`.

## 2026-12-13 12:15 — Check-in del gestor: cobrar en la puerta y agrupar por grupo y edad

- **Cobro en la puerta en el check-in**: si quien llega debe algo (lo pendiente
  en el CRM o el **precio en la puerta** del evento, botón «Cobro»), «Llega»
  abre una hoja con **Bizum / Efectivo / Entra sin pagar**: un toque y queda la
  llegada y el cobro. Quien entra sin pagar queda con «Debe» en rojo; la
  cabecera suma lo cobrado; filtro «Pago»; fila «Pago» en la ficha. Cola nueva
  `checkin-pay`; rutas `POST /v1/managed-events/:id/pay` y `/door` del
  middleware. Nada va al CRM (Supabase, junto al check-in).
- **Agrupar por Grupo** (COM-LC o MIC/COM, los más jóvenes primero) **y por
  Edad**. Un evento local con grupos empieza agrupado por grupo.
- Ver `docs/funcionalidades/comunica/GESTOR_DE_EVENTO.md`.

## 2026-12-13 12:30 — Contigo: fondo «Naturaleza», días por aviso y «pedir perdón» en el examen

Tres peticiones de una usuaria:

- **Temporizador de oración:** el fondo «Lluvia» (ruido rosa constante, se
  hacía demasiado fuerte) se sustituye por **«Naturaleza»**: un arroyo suave
  con burbujas y pajarillos lejanos, sintetizado como todo lo demás
  (`utils/prayerSounds.ts`). Quien tenía «lluvia» guardada pasa sola a
  «naturaleza» (`RETIRED_AMBIENTS` en `normalizeTimerConfig`).
- **Recordatorios:** cada hora tiene **sus propios días** (p. ej. 6:15 de
  lunes a viernes y 7:30 el fin de semana). Campo nuevo `timeDays` en
  `HabitReminder`; `days` pasa a ser la unión. El plan solo programa las horas
  de cada día y la primera de ese día es el «1.º» aviso. Lo guardado de antes
  sigue sonando igual. Ver `docs/funcionalidades/RECORDATORIOS_CONTIGO.md`.
- **Examen del día:** después de agradecer se elige **Revisar, Pedir perdón o
  Las dos** (se recuerda para la próxima vez, `@contigo_revision_focus`). El
  registro de la revisión (local y `users/{uid}/contigo/revisions`) gana
  `grateful.perdon` y `grateful.focus`; lo viejo se lee como «revisar». La
  exportación de Contigo incluye «Pido perdón».

## 2026-12-12 21:15 — Comunica: «Forma de pago» (cambiar la cuenta domiciliada)

- Pantalla nueva `comunica/pagos/forma`: quien ha entrado (un familiar
  también, aunque esté viendo a un hijo) elige domiciliación, transferencia o
  Bizum y cambia el IBAN y el titular. El IBAN se comprueba en la app (módulo 97) y en el servidor (además, país SEPA). La cuenta nunca vuelve entera y lo
  escrito no toca el disco ni la cola.
- Se llega desde la fila «Forma de pago» al final de Pagos y desde «Cambiar la
  cuenta» en el alta cuando ya hay una cuenta guardada. Hasta ahora la app no
  tenía forma de cambiarla: el servidor (`/v1/profiles/:pid/payment-method`)
  estaba hecho desde el 5/11 sin pantalla.
- La cuenta nueva llega sola a los recibos domiciliados que aún no se han
  cobrado. Test: `__tests__/comunica/payAccount.test.ts`.

## 2026-12-12 11:40 — Estrofas que no se cantan, plegadas

- Una estrofa (o varias) puede marcarse como «Otras estrofas»: sale plegada en
  la hoja y se abre al tocarla. En el `.cho` es una `{start_of_verse:
  label="…"}` estándar con la marca `{x_mcm_collapsed}` (las directivas `x_`
  las ignoran los demás lectores ChordPro). Portado de MCM Cantoral
  (`utils/songFold.ts`); sin botón nuevo en el editor.

## 2026-12-10 23:05 — Carismochito: claves distintas para las chispas y la viñeta

- Al atraparlo, las chispas y la viñeta de la captura nacían en el mismo
  milisegundo con la misma `key` (`Date.now()`) y React avisaba de claves
  repetidas entre hermanas (y podía duplicar u omitir una). Ahora llevan
  prefijo (`sparks-…`, `card-…`). Test: `__tests__/carismochitoCatchOnce.test.tsx`.

## 2026-12-10 21:17 — Partituras: en lo que suena, con la cejilla

- Las partituras ABC se guardan en el **tono de los acordes** (el `{key:}`,
  sin cejilla). La hoja las pinta ahora en **lo que suena**: tono + cejilla
  (Do con cejilla 2 → Re), como las tocan violín, flauta o trompeta
  (`abcTransposeFor`, `utils/songDocument.ts`, zona espejo con MCM Cantoral;
  también el PDF de la playlist). En MCM Cantoral se puede elegir «Como los
  acordes» para un teclado que transporta; aquí van siempre en lo que suena.

## 2026-12-10 21:05 — Carismochito: la asomada ya no se ve difuminada

- La mascota que se asoma se dibuja a 2,25× y se encoge con `scale`, así que al crecer (tamaño sorteado y salto de la captura) nunca se amplía por encima de su tamaño real. Se quita en iOS la sombra de capa de la asomada, que se pintaba fuera de pantalla y difuminaba el dibujo al girar y crecer (en web sigue el `drop-shadow`).

## 2026-12-10 20:41 — Carismochito: captura sin duplicar, dibujos nítidos y completar colección

- **La captura salía doble**: al acabar el salto, la estrella y la viñeta cambiaban de sitio en el árbol y React las montaba otra vez. Ahora el árbol tiene siempre la misma forma.
- **Ya no se ven borrosos**: dibujos a 1024 px de alto (antes 600) y `allowDownscaling={false}` en `CarismochitoMascot`, que crece con `scale` en la asomada y la captura.
- Laboratorio Alpha: **«Empezar de cero»** pide un segundo toque en vez de un `Alert` (que no salía desde el `Modal`) y **«Completar la colección»** con la contraseña fija «coco» (`completeCollection` en `CarismochitoHuntContext`, con test).

## 2026-12-10 19:55 — Carismochito: asomadas al azar y la colección en grande

- **Asomadas mucho más aleatorias** (`utils/carismochitoPeek.ts`, con tests): ya no va de un lateral al otro a media altura cada 45-90 s. Cada vez se sortean el borde (también abajo y arriba, boca abajo), el punto, la inclinación, el tamaño, cuánto se queda y cuánto tarda en volver, con alguna vuelta casi inmediata. Con la caza no repite el mismo Carismochito dos veces seguidas.
- **La colección se ve en grande**: al tocar uno encontrado se abre su ficha de cómic con el dibujo a todo lo ancho, rareza, pista, veces atrapado y fecha del primero (`components/CarismochitoBigView.tsx`). Las tarjetas también son algo más grandes.

## 2026-12-10 19:30 — Carismochito en estilo cómic y «Ver colección» al atrapar

- **Rediseño completo del modo en estilo cómic** (tinta, sombras duras, estrellas con onomatopeyas, líneas de manga, tramas de puntos; sin neón ni degradados): cuenta atrás, despertar, aviso «¡Activado!», medidor de carga, captura y los tres diálogos (explicación, salir e icono). Piezas en `components/CarismochitoComic.tsx`; colores nuevos `CarismoColors.ink`, `paper` y `pow`. Sin librerías nuevas.
- **Al atrapar uno** sale una viñeta (nuevo o repetido, rareza, cuántos llevas) con **«Ver colección»**; tocarla abre la colección en `/carismochito?nuevo=<id>`, que baja hasta ese Carismochito y lo marca con «¡NUEVO!» (`components/CarismochitoCatchCard.tsx`). Sustituye al toast de captura.
- Docs: `docs/funcionalidades/CARISMOCHITO.md`.

## 2026-12-10 19:20 — Carismochito: 19 variantes dibujadas en la colección

- La colección pasa de 8 recoloreados a **19 Carismochitos dibujados** (`assets/carismochitos/`, enlazados en `constants/carismochitoArt.ts`): común (el de siempre, MIC, pañuelo verde y amarillo), poco común (campista, playero, músico, navideño), raro (esquiador, Rey Mago, petardero, peregrino, de Pascua), **muy raro** (rareza nueva: baturro, danzante de Villacañas, chulapo, huertano, magdalenero) y legendario (superhéroe).
- Se quitan las variantes de paleta (de campo, celeste, COM, LC, nocturno, dorado). Las capturas viejas de esos ids se conservan en los datos pero ya no salen en la colección. La silueta de «sin encontrar» es el dibujo teñido de gris.
- Docs: `docs/funcionalidades/CARISMOCHITO.md`.

## 2026-12-10 19:05 — Carismochito: animaciones nuevas, icono preguntado y colección en el perfil

- **Animaciones renovadas** del modo: medidor de carga (segmentos con fogonazo, la mascota se despierta con cada sacudida), cuenta atrás con rayos que giran, una onda de choque por segundo y la mascota temblando cada vez más, **despertar** al llegar a cero (el fondo estalla, Carismochito sale hacia la cámara) y explosión de partículas propia (`components/CarismochitoFx.tsx`, Reanimated en el hilo de UI; sustituye a `react-native-confetti-cannon` en el modo). La **captura** también: salto, remolino, onda y chispas con los colores de la variante (más si es rara). Con «Reducir movimiento», solo fundidos.
- **El icono de la app ya no cambia solo**: al activar el modo se pregunta «¿Cambiar también el icono de la app?» (con los dos iconos). La respuesta se guarda (`@carismochito_icon`) y se cambia desde la explicación del modo. Sin icono alternativo (web, build vieja) no se pregunta.
- **«Mis Carismochitos»** en Ajustes → Perfil, debajo de «Mi pañuelo», con cuántos llevas; solo con el interruptor de Carismochito abierto.
- Docs: `docs/funcionalidades/CARISMOCHITO.md`.

## 2026-12-10 17:55 — «Mis acompañados» (pantalla de acompañante)

- Nueva pantalla `comunica/coordinacion/acompanados`, con su fila en Acompañamiento (solo papel `accompaniment`). Cada acompañante elige, de los monitores de su alcance, a quién acompaña; solo él ve y cambia su lista (coordinación no la asigna, decisión del usuario del 10/12/2026). Cada fila dice lo que hay que mirar (racha de faltas, % bajo, lista del último sábado sin pasar) o el resumen del trimestre, y abre la ficha.
- Contrato: `GET` y `PUT /v1/me/accompanied` (`AccompaniedResponse`, `AccompaniedWrite`) en `contract.ts`, `client.ts`, `session.ts` y el servidor falso. Guardar necesita conexión (no va por la cola). Middleware: tabla `comunica_mw.accompanied`.
- `accompaniedLine` en `utils/comunica/trimester.ts`, con tests.

## 2026-12-10 17:15 — Cantoral: Navidad (fase 1) y tiempos, igual que MCM Cantoral

- **Marcado de la letra**: `<i>` (2ª voz), `<u>` y `<b>` y las anotaciones `[*CLAP]` se pintan en la hoja (antes se veían como texto) y las anotaciones no se transportan. `filterSongsData` usa `contentMarkup` como `content` cuando la canción lo trae. Hoja, maquetación, partituras ABC y PDF puestos al día con los de MCM Cantoral (`songSheet`, `songSheetLayout`, `songSheetAbc`, `songDisplayBridge`, `chordProLint`, `playlistPdfHtml`).
- **Subcategorías y «también en»** (`utils/songCategories.ts`, nuevo): una categoría con `subcategories` (Navidad) se agrupa con cabeceras (emoji, título, nº) y chips de filtro que se recuerdan por categoría; las canciones prestadas por `alsoIn` salen en su sitio con «↗ Himnos», sin número, y se abren/editan con su categoría de casa. Fuera de su categoría (búsqueda, etiquetas) la canción lleva la insignia con las siglas de su subcategoría.
- **Duración**: la `duration` (`m:ss`) de la canción sale en la cabecera de la hoja, y «Tu selección» enseña el total («9 canciones · ~32 min») con la duración publicada o, si no la hay, una estimación por la letra (`utils/songDuration.ts`: líneas × 6 s, estribillo tras cada estrofa, `{tempo}`; manda `{duration}`).
- El editor de texto no marca como error lo que va dentro de `{start_of_abc}`; el deslizar entre canciones del detalle no monta y desmonta la hoja (`songSheetRemountGuard`).
- Pendiente de este lado: avisar al repo del cantoral para poner `APP_MARKUP = True` (`scripts/chordpro.py`) y regenerar `mcm-sheet.js` del admin (`npm run build:sheet-bundle`).

## 2026-12-10 17:15 — Ficha del monitor: resumen del trimestre

- Nueva tarjeta «Este trimestre» arriba de «Cómo va este curso» (la ven coordinación y acompañamiento): sábados (%), reuniones (fracción) y listas de su grupo, solo del trimestre actual (1.º sep-dic, 2.º ene-mar, 3.º abr-ago). Se calcula en la app con los cuadraditos de `GET /v1/monitors/:id`; sin endpoint nuevo. `utils/comunica/trimester.ts`.

## 2026-12-10 11:50 — 2.7.1: paquetes de Expo al día y runtimeVersion 2.7.1

- Parches de Expo SDK 58 que pedía `expo install --check`: `expo` 58.1.2, `react-native` 0.88.2, `react-native-screens` 4.31.0, `expo-router` 58.0.35, `expo-widgets` 58.0.32, `@expo/ui` 58.1.1, `expo-file-system` 58.0.17, `expo-observe` 58.1.1, `expo-secure-store` 58.0.4 y `expo-status-bar` 58.0.6.
- Fuera `patches/react-native-screens+4.30.1.patch` (MCMAPP-X, «Collection was mutated» en la cabecera de iOS): la 4.31 ya trae el arreglo. `__tests__/screensHeaderPatch.test.ts` sigue comprobando que el código nativo itera sobre una copia y que no queda un parche para otra versión.
- **`runtimeVersion` 2.7.1** (corrige la entrada de las 11:15): con módulos nativos nuevos, las OTA de `main` ya no pueden ir a la 2.7.0. Por decisión del usuario, no habrá más OTA para la 2.7.0: quien no actualice desde la tienda se queda con lo que tiene. Lleva `[skip-ota]`.

## 2026-12-10 11:15 — Versión 2.7.1 para la App Store (sin tocar la runtimeVersion)

- `version` 2.7.1 en `app.json`: App Store Connect ya tiene la 2.7.1 en preparación y una build 2.7.0 no puede ir ahí (la 2.7 está publicada). La `runtimeVersion` se queda en 2.7.0 a propósito: la 2.7 de las tiendas y la 2.7.1 siguen recibiendo las mismas OTA (el JS ya comprueba si el binario tiene los módulos nativos nuevos, como la OTA en segundo plano). Hace falta build nueva.

## 2026-12-10 09:30 — «Tu pañuelo»: más sitio, cabecera limpia y el troncho se toca

- **Visor**: el pañuelo sube un poco en pantalla (`VIEW_LIFT`) para que no se coma lo que cuelga (llaveros, chapas) la hoja de abajo. **El troncho ahora se toca en el pañuelo** como cualquier pieza (antes solo desde la colección): gira, se acerca y abre su ficha con «Verla de cerca». Visor regenerado.
- **Pantalla** (`app/panuelo.tsx`): compartir pasa a la cabecera, junto al «?»; «Decorar» es solo un icono, en la misma fila que el color; el color ya no lleva su nombre (basta el punto), solo la etapa.
- **Ficha de la pieza** más baja: origen en una línea con la fecha corta a la derecha (`9/12/2026`) y la descripción plegada a una línea, que se abre al tocarla.

## 2026-12-10 03:35 — Capturas de las tiendas: hechas con la 2.7.0 (iPhone, iPad, móvil y tableta Android)

- Capturas reales en `store-assets/public/screenshots/`: iPhone 6,9" y móvil Android con las 6 pantallas; iPad 13" y tableta Android con 5 (en el iPad la app no enseña Fotos y en el emulador de la tableta Fotos lo congela).
- Flujo de Maestro afinado para iOS (botones por su etiqueta de accesibilidad, diálogo «Open» de cada enlace, aviso de localidad, Fotos por Inicio) y para la tableta (Fotos al final, tope de 20 min, más RAM).
- `store-assets/carrusel/importar.py` copia las capturas de los artefactos; el generador se salta las pantallas sin captura, coloca las píldoras por diapositiva y rehace las tabletas apaisadas. Zip por hueco con `empaquetar.py`. Guía actualizada: `docs/desarrollo/CAPTURAS_TIENDAS.md`. Ningún cambio en el código de la app.

## 2026-12-10 03:00 — Pañuelo: el troncho se acerca de verdad

- Al tocar el troncho, el visor gira el pañuelo y ahora lo acerca ×2,2 (antes ×1,35, apenas se notaba). El pellizco sigue funcionando después. Visor regenerado (`npm run build:panuelo`).

## 2026-12-10 00:55 — Eventos restringidos a los inscritos (puerta, acceso y entrada automática en Comunica)

- **Nuevo**: un evento puede ser solo para inscritos con `activities/<id>/_meta.access = { mode: 'open' | 'notice' | 'strict', family, message }` (lo pone el panel; sin `access` o sin `mode`, todo como siempre). Los eventos del CRM se enlazan al evento de la app desde Comunica Tools («Evento de la MCM App»); la app pregunta a `GET /v1/me/event-access?events=<appEventId>` del middleware (`linked`, `self`, `child`).
- Estados (`utils/eventAccess.ts`, puro): `open` (sin regla o admin de la app), `granted`, `checking`, `needs-comunica`, `not-enrolled`, `unavailable`. Modo con aviso: el evento se ve y la puerta explica; modo invisible: solo se ve con acceso (pestaña, botón y banners de la Home, «Evalúa», «Más» y «Eventos pasados») y, por enlace o notificación, una pantalla neutra.
- **Puerta** `components/events/EventGate.tsx` en el `screenLayout` de las dos pilas de evento (`withEventGate`): cubre el hub y todas las subpantallas.
- `contexts/EventAccessContext.tsx` (raíz): comprueba al arrancar, al cambiar la sesión de Comunica, al volver a primer plano (máx. cada 5 min) y con «Comprobar otra vez». **Sin eventos con regla no hace ninguna llamada nueva.** Caché `@eventAccess/v1` por ficha (concedido 21 días, no 10 min, stale-if-error 60 días), borrada al salir de Comunica. Suscribe sola al tema `event-<id>` al conceder.
- **Entrada automática en Comunica** solo por un evento restringido (`autoEnterForRestrictedEvent`): cuenta de la app sin correo oculto de Apple, sin «salí a propósito», como mucho cada 6 h (24 h tras `no_match`). Varias fichas → «Elige quién eres». Tras entrar desde la puerta, vuelve al evento (`returnTo`, solo `/visitapapa…` y `/mas/…`).
- **Arreglo**: `useCurrentEvent` devuelve el evento con el `_meta` del panel aplicado (antes, el registro en crudo).
- Contrato: `EventAccess` y `getEventAccess` en `services/comunica/contract.ts`, `client.ts`, `session.ts` y el servidor falso (ids `sin-enlace…`, `no-inscrito…`, `hijo…`). `useAdminStatus(enabled)`.
- Plan archivado: `docs/planes/archivo/PLAN_EVENTOS_RESTRINGIDOS.md`. Doc: `EVENTOS.md` § «Eventos restringidos».

## 2026-12-10 00:40 — Capturas y creatividades de las tiendas (montaje, copiado de MCM Cantoral)

- Workflows `Capturas App Store` (macOS, iPhone 6,9" + iPad 13") y `Capturas Google Play` (Linux con KVM, Pixel 7 + Pixel Tablet) con Maestro: barra de estado limpia y pasos compartidos en `.maestro/screenshots/pasos.yaml`. iOS compila la build de simulador en el runner si no hay URL de EAS.
- `store-assets/` (raíz del monorepo): editor del carrusel (skill ParthJadhav/app-store-screenshots, MIT) con tema `mcm-app`, generador del carrusel con el estilo del reel (`carrusel/generar.js`), creatividades de la App Store y gráfico de funciones de Play (`creatividades/generar.js`) y empaquetador que comprueba medidas y alfa (`carrusel/empaquetar.py`). Fuera de la app: no lo ven ESLint, oxfmt, Jest, Metro ni Tailwind, y va en `.easignore`.
- Guía paso a paso para la 2.7.0: `docs/desarrollo/CAPTURAS_TIENDAS.md`. Ningún cambio en el código de la app.

## 2026-12-10 00:25 — Reglas Firebase: índice por `status` en /scheduledNotifications

- `.indexOn: ["status"]` para que el panel pida solo las programadas (`orderBy="status"&equalTo="scheduled"`) sin bajar todo el nodo. Se despliega al mergear a `production`.

## 2026-12-09 23:58 — Laboratorio Alpha: fuera la prueba de medallas en 3D

- Borrado `MedallasLabPanel`, la lista `LAB_MEDALS` (`labMedals.ts`) y las dos miniaturas de `assets/images/medallas/`. Las medallas son ahora piezas del pañuelo.
- Se queda el visor (`components/medallas/`, lo usa la ficha del pañuelo) y `medallas-3d/` (los `.glb` los descarga la app por jsDelivr). El tipo `LabMedal` pasa a `Medalla3DModal.tsx`.

## 2026-12-10 00:10 — Pañuelo: el selector Pequeño/Gigante del llavero (y el filtro de la colección) se ven bien

- `SegmentedControl` usaba `flex: 1` en la pista: en una columna sin alto fijo
  (ficha de la pieza, filtro de la colección) colapsaba a 0 de alto y se veía
  solo una barra azul sin etiquetas, en iOS y Android. Ahora `flexGrow/flexShrink`
  con base automática; en fila (cabeceras) sigue rellenando el ancho.

## 2026-12-09 23:51 — Comunica: la precarga pide las fichas de cada grupo de una vez

- Ruta nueva del contrato, `groupPeople` (`GET /v1/groups/:id/people` →
  `GroupPeople`): las fichas de un grupo en una sola petición. La precarga de
  Grupos (`prefetchMyFichas`) la usa para las fichas que faltan o tienen más
  de 12 h, y las guarda una a una como la ficha suelta. Si el servidor no
  tiene la ruta o falla, las pide sueltas como antes. El servidor falso la
  implementa. Contrato: `docs/contratos/COMUNICA_API.md`.

## 2026-12-09 23:42 — Comunica: lecturas de 30 s y sin reintentos en ráfaga con el servidor caído

- **`STALE.fresh` (30 s)** en lo que antes tenía `staleTime: 0` y se volvía a
  pedir en cada montaje y en cada vuelta a la app: ficha de datos y salud del
  perfil, salud y datos personales de Grupos y del gestor de eventos,
  seguimientos y documentos. Pagos, inscripción y formulario de inscripción
  siguen a 0 («es dinero»). Tras una escritura se invalidan como siempre.
- **Reintentos** (`areaRetry` / `areaRetryDelay`, `hooks/comunica/useAreaQuery.ts`):
  con el servidor caído (5xx, `crm_unavailable`) UNA vez y a los 5 s (o el
  `retryAfter` que diga, tope 30 s); apagado a propósito (`switched_off`),
  ninguna. La red, dos como antes. Antes eran dos inmediatos por consulta: unas
  12 llamadas en la portada con un 503. El error con «Reintentar» sale a los
  ~5 s.

## 2026-12-09 23:55 — OTA en segundo plano con la app cerrada (preparado, sin mergear)

Rama `claude/project-thread-m836a8`. Nueva tarea `expo-background-task`
(`services/backgroundOta.ts`) que cada ~6 h (a criterio del sistema) comprueba
y descarga la OTA sin aplicarla, para que al abrir la app ya esté lista.
Dependencias nuevas `expo-background-task` y `expo-task-manager` (nativas): no
va por OTA, hace falta build nativo y `[skip-ota]` al mergear. Pendiente en
`TODO.md`.

## 2026-12-09 23:27 — Comunica: menos peticiones al middleware en segundo plano

Para bajar la CPU activa del middleware en Vercel (junto con la memoria
corta por instancia de `comunicaMiddleware`, del mismo día):

- **Precarga de fichas de Grupos** (`prefetchMyFichasThrottled`,
  `hooks/comunica/useGrupos.ts`): como mucho una vez cada 6 h por persona
  (la hora va en el cajón nuevo `prefetch` de `services/comunica/storage.ts`,
  que se borra al salir). Y la ficha precargada vale 12 h (`STALE.structure`)
  en vez de 5 min: antes cada vuelta a Grupos pasados 5 min volvía a pedir
  `GET /v1/people/:id` de cada chaval. Al abrir una ficha se refresca como
  siempre.
- **«Mis sesiones del sábado»** (`ComunicaBackground`): al volver a la app se
  piden como mucho cada 15 min (`utils/comunica/sessionPlansPace.ts`); al
  arrancar y al llegar un aviso de sesión, al momento.

## 2026-12-09 13:30 — Pañuelo: fuera las piezas de muestra, color que espera a Comunica y volver donde estabas tras una OTA

- **Laboratorio Alpha sin pañuelo:** se quita `PanueloLabPanel` y el
  parámetro `?demo=` de `/panuelo`. Ya nadie puede regalarse todo el catálogo.
  `mcm-app/scripts/panuelo-limpiar-demo.js` limpia a quienes ya lo hicieron
  (`via: "demo"`, ≥ 5 piezas): se quedan con Chapa OG + troncho y lo
  conseguido de verdad se respeta. Simulacro por defecto, `--apply` guarda
  copia. Hace falta credencial de administrador de Firebase.
- **Colores del pañuelo:** hasta que Comunica contestaba (dos peticiones
  seguidas) los colores parecían elegibles y luego se bloqueaban. Ahora
  esperan (`usePanueloScarfStatus`, tope de 6 s) y se ven atenuados.
- **OTA: vuelve a la pantalla donde estabas.** Antes de recargar se anota la
  ruta (`utils/otaResume.ts`); al arrancar, si la nota tiene < 3 min, se
  vuelve a ella. Los enlaces de un solo uso (`codigo`, `intercambio`) no se
  repiten. Lo escrito a medias en un campo se pierde igual.

## 2026-12-08 12:40 — Pañuelo: al tocar el troncho, el pañuelo gira para enseñarlo

- El troncho va por delante, sobre el nudo, y el pañuelo se mira por detrás:
  al elegirlo en la colección no pasaba nada (el visor solo sabía traer
  delante piezas cosidas). Ahora el visor gira el pañuelo de frente y acerca
  un poco la cámara; al cerrar la ficha vuelve. `PanueloViewerState` lleva
  `tronchoId` para saber qué id es el troncho.

## 2026-12-08 12:00 — Pañuelo: cada persona elige si su llavero es pequeño o gigante

- La ficha de un llavero propio lleva un selector «Pequeño / Gigante». Lo
  elegido se guarda en `users/{uid}/panuelo/tallas/{id}` y viaja con la
  colocación (gana el `layoutAt` más nuevo). Sin elegir, vale el
  `look.talla` del catálogo.
- `llaveroTalla` y `setLlaveroTalla` en `utils/panuelo.ts`; `setTalla` en
  `usePanuelo`. Contrato y `PANUELO.md` actualizados.

## 2026-12-07 01:36 — Formato: Prettier → oxfmt

- El formateador es **oxfmt** (`mcm-app/.oxfmtrc.json`, mismas opciones que
  el `.prettierrc`). Fuera `prettier` y `eslint-plugin-prettier`: el formato
  ya no va dentro de ESLint, lo comprueba `npm run lint` al final con
  `oxfmt --check`. `npm run format`, `lint-staged` (raíz) y `build:abcjs`
  usan oxfmt. Lo mismo que en MCM Cantoral (su DIV-027).
- Reformateados ~35 ficheros, casi todo tipos de unión uno por línea, sin
  cambios de comportamiento.

## 2026-12-07 00:57 — Sesión del sábado: la Live Activity ya no enseña el horario entero

Solo JS: el diseño de la Live Activity viaja en el bundle.

- Antes, con la app cerrada, al llegar cada momento la actividad caducaba y pasaba a la «campanita»: «Es la hora» con todo lo que quedaba de tarde y sus horas. Por eso «de vez en cuando» salía el horario completo.
- Ahora solo se ve la fase en grande, «quedan» con la cuenta atrás grande, «para X · hh:mm» y la barra por tramos. Al caducar pasa sola a la fase siguiente con el mismo aspecto, con su propia cuenta atrás (`then*` en `sesionLiveUpdate`).
- La notificación fija programada de Android ya no lleva el horario: solo a qué hora empieza.
- Para que la tarde entera avance con la app cerrada hacen falta pushes de ActivityKit desde el servidor (fase 2 de `PLAN_LIVE_ACTIVITIES.md`).

## 2026-12-06 22:31 — Comunica: eventos de «sí / no» (con y sin precio)

Solo JS.

- **Un evento de sí / no ya no se pinta como inscripción.** Con `yesNo` en la ficha (`EventDetail`) la acción dice «Responder si vienes» / «Responder si viene Lucía» (`utils/comunica/eventSignup.ts`). En el alta (`SignupScreen`) el botón es «Sí, vamos» (el alta de siempre: preguntas y, con precio, el pago; con la domiciliación guardada basta un toque) y debajo va «No podemos ir», que pide confirmación, anota el no sin cobrar nada y vuelve.
- **El «no» queda guardado** (`useDeclineEvent` → `POST /v1/profiles/:pid/events/:eventId/decline` del middleware, que lo anota como «No participa»). Al volver a entrar sale «Anotado: no puedes venir» y solo queda el «sí»: si se apunta, el middleware aprovecha esa inscripción en vez de crear otra. Con precio y plaza no hay «no» suelto: se cancela la inscripción.
- Contrato: `SignupForm.yesNo`, `EventDetail.yesNo` (los dos con valor por defecto: un middleware de antes sigue valiendo), `DeclineWrite` / `DeclineResult` y la ruta `declineEvent`. El servidor falso lo imita (`yesNo` en `FakeEvent`). Pruebas en `registrationsScreen.test.tsx` y `activityLogic.test.ts`.
- Es lo mismo que la web desde el 06/12/2026 (comunicaAreaPrivada #252, #256) y necesita comunicaMiddleware #41.

## 2026-12-05 20:52 — Android: la barra de pestañas ya no se traga los toques de alrededor

Solo JS.

- **Lo que asomaba justo encima de la barra (y a sus lados) no se podía pulsar en Android.** `CompactTabBar` le pasa `pointerEvents="box-none"` a la vista nativa, pero en Android no llega: la vista de Expo no implementa `ReactPointerEventsView` y React Native la toma por destino de todo toque dentro de su rectángulo. La vista iba a lo ancho de la pantalla, así que la franja transparente de ~20dp encima de la cápsula y los ~30dp de cada lado eran zona muerta: filas de listas, botones o tarjetas que pasaban por ahí no respondían. Ahora en Android la vista mide justo la cápsula expandida (`compactTabBarFrame`, `utils/tabRoutes.ts`), con `expandedHorizontalInset = -18` para que la cápsula conserve su ancho y su sitio. El contenedor de `AndroidTabsLayout` lleva `collapsable={false}` para que no se recorte la sombra. En iOS no cambia nada (ahí `box-none` sí funciona).
- Guardarraíl en `__tests__/tabBarAndroidModals.test.ts`: replica la geometría del Kotlin de `expo-native-compact-tabs`, comprueba que la cápsula llena su vista y queda donde estaba, y falla si una versión nueva de la librería cambia esas medidas. `__tests__/CompactTabBar.test.tsx` comprueba las props por plataforma.

## 2026-12-05 13:50 — Barra de Android en su sitio y Live Activity de la sesión rehecha (con «campanita»)

Solo JS.

- **Android: la barra de pestañas flotaba demasiado alta y tapaba botones** (el «Empezar» del rato de oración, y en general lo pegado a la barra). La vista nativa de `expo-native-compact-tabs` ya aparta la cápsula de la barra de navegación del sistema (`stableInsetBottom`), y `CompactTabBar` levantaba además la vista `insets.bottom`: con los tres botones de Android la barra se contaba dos veces (~48dp de más) y la parte de arriba de la cápsula se salía de su vista (ni se podía pulsar). Ahora la vista va pegada abajo y crece lo que mide la barra de navegación (`compactTabBarFrame`, `utils/tabRoutes.ts`).
- **Android: la barra ya no se queda encima de los modales de una pestaña.** En Android la barra es una capa sobre el navegador y un `fullScreenModal`/`formSheet` del stack se pinta debajo (en iOS el modal la tapa). Solo estaba resuelto para la canción a pantalla completa; ahora también el editor de canciones, ordenar, el afinador y las hojas de Comunica (subir un documento, sesión del calendario). Lista única `ANDROID_TABLESS_ROUTES` y guardarraíl `__tests__/tabBarAndroidModals.test.ts`: un modal nuevo dentro de una pestaña que no esté en la lista lo pone en rojo.
- **Live Activity de la sesión del sábado** (`widgets/SesionHoyActivity.tsx`):
  - Isla compacta discreta: el reloj lleva ancho fijo (sin él SwiftUI le daba todo el ancho y la isla salía estirada con un hueco enorme).
  - El reloj enseña las horas solo si quedan («27:57», nunca «0:27:57»): `Text` con `dateStyle: 'timer'`.
  - Pantalla de bloqueo: fuera la pastilla blanca estirada; la cuenta atrás va grande a la derecha («empieza en» / «quedan»).
  - **La campanita**: a la hora de lo siguiente (`staleDate`, sin que la app esté abierta) el icono se transforma en una campana y dice «Es la hora» y lo que toca, con lo que queda detrás y sus horas (props `ringKicker`, `ringClock`, `ringLabel`, `ringAfter` de `sesionLiveUpdate`). Al acabar la tarde, «Sesión terminada».
- La Live Activity del **horario de un evento** tenía la misma pastilla estirada: mismo reloj con ancho justo.
- Tests: `tabBarAndroidModals.test.ts`, `sesionActivityRender.test.ts` (evalúa el layout compilado con solo los globales de la extensión, en todos sus estados) y la campanita en `comunica/sessionPlans.test.ts`.

## 2026-12-05 14:02 — Reglas: la contraseña de edición de MCM Cantoral, desde el panel

Sin cambios en la app. Solo reglas (sin desplegar).

- Dos nodos nuevos bajo `/_config/cantoral` para que mcmpanel ponga la contraseña de edición de MCM Cantoral con fecha de caducidad: `adminCodes/<id>` (nombre y caducidad; el panel lo lee y lo escribe con la bandera `legacyPanelWrites`) y `adminCodeHashes/<id>` (solo la huella SHA-256 de 64 hex; el panel la escribe pero **nadie la lee**). El resto de `/_config` sigue cerrado. La comparación la hace la Cloud Function `claimCantoralAdmin` del repo `mcmcantoral`.
- Tests en `__tests__/databaseRules.test.ts`; detalle en `docs/SEGURIDAD.md` §3.1.ter.

## 2026-12-04 12:50 — Coro en vivo: se entra por el coro, banner nuevo y la Live Activity abre la canción

Solo JS.

- **Entrar es darle a tu coro.** El icono del coro de la cabecera del cantoral lleva un punto rojo mientras alguien dirige tu coro; tocarlo te une (o, si ya estás dentro, te lleva a la canción que suena). En la hoja del coro, con alguien dirigiendo, lo destacado es «Seguir a Juan» con la canción que suena. En «Elige tu coro», los coros en directo salen marcados y elegirlos ya te une.
- Nuevo `subscribeChoirLiveStatus` (`services/choirSessionService.ts`) + `hooks/useChoirLiveStatus.ts`: escucha solo `master` y `expiresAt` de `/choirSessions/{id}`, no la sesión entera (que trae la letra). Sin cambios en Firebase ni en las reglas.
- **Banner del coro rehecho**: discreto (cristal en iOS, tarjeta en Android/web), con el punto de «en directo», quién dirige, el nombre del coro (antes salía su id, `coro-consolacion-castellon-np5k`) y el tono. Fuera el QR y compartir. Quien dirige confirma antes de cerrar (cierra el coro para todos).
- Una sesión de coro ya no ofrece QR en el menú ⋯: solo las sueltas por código.
- **La Live Activity y la notificación fija del coro abren la canción que suena** (`/coro?ahora=1` → «Tu selección» con `?ahora=1`), dentro de tu lista si está en ella. Antes llevaban a la portada del cantoral.
- Nuevo token `LiveColors` / `liveDotColor` (rojo de sistema de Apple), que sustituye al verde escrito a mano de la hoja del coro.
- Tests: `choirLiveStatus.test.ts`, `choirSessionBanner.test.tsx`.

## 2026-12-04 13:50 — Sesión del sábado: «Y también a», acceso desde la portada y «Mis actividades»

Solo JS. Servidor desplegado el mismo día (`comunicaMiddleware` en `main`, Vercel) y columna `person_ids` aplicada en `comunica_mw.session_plans`.

- **Preparar la sesión → «Y también a»**: «Mandármela a mí también» y «Añadir a alguien del equipo» (hoja `ExtraPeopleSheet`: buscador; primero Apoyo, Sin grupo y De otros grupos, luego por etapa). A esas personas les llega **la sesión entera**, con todas las partes. Así llega a monitores de apoyo o de refuerzo que no llevan grupo. Como mucho, `PLAN_EXTRA_MAX` = 30.
- Contrato: `PlanBody.extraPersonIds` (opcional) y `PlanReader.extra`. El servidor solo acepta a quien prepara la sesión o a monitores con relación vigente en la delegación (`403 person_out_of_scope`). En el detalle, quien se añadió a mano sale como «Añadido a mano».
- **Portada de Comunica** (coordinación): fila «Sesión del sábado» justo debajo de «Tu equipo», con el estado de la próxima sesión («Mañana · 3 de 8 la han leído», «sale mañana a las 9:00»…; `coordinationPlanLine`). Antes había que entrar por Tu equipo → Coordinación.
- La parte de participante, dentro de la portada de un monitor, se llama ahora **«Mis actividades»** y va separada por una línea fina de lo de monitores.

## 2026-12-04 12:45 — Coro: el banner ya no se monta sobre la barra de estado en iOS

Solo JS.

- En iOS la cabecera del cantoral es transparente y la letra empieza en y=0. El banner del coro iba en el flujo arriba del todo: se pintaba encima de la hora y la batería, y además empujaba la letra (dejaba un hueco en blanco antes del título).
- En la letra (`SongDetailScreen`), en iOS el banner flota justo debajo de la cabecera y la letra suma su alto al `topInset`. En Android y web la cabecera es sólida y sigue en el flujo.
- En «Tu selección» vacía, el banner va dentro del scroll, que ya deja el hueco de la cabecera.
- Test: `__tests__/choirSessionBanner.test.tsx`.

## 2026-12-04 12:40 — Inicio: el aviso de «Novedades» ya no empuja la pantalla al cargar

Solo JS.

- `NotificationsContext` guarda en disco las 20 notificaciones más recientes (`@notifications_snapshot_v1`) y las pinta al arrancar, antes de que responda Firebase: la tarjeta de «Novedades» está desde el primer momento. Si Firebase llega antes que el disco, manda Firebase.
- Nuevo `pending` en el contexto: mientras no hay ni copia ni respuesta (primer arranque), Inicio reserva el hueco con un skeleton con la forma y medidas de la tarjeta. Sin red, deja de reservarlo a los 4 s. Tests en `__tests__/notificationsContext.test.tsx`.

## 2026-12-04 12:20 — Dependencias al día para la build nativa (expo-doctor en verde)

Requiere build nativa (commit con `[skip-ota]`).

- Alineadas con lo que pide `expo doctor` para el SDK 58: `expo` 58.1.1, `@expo/ui` 58.1.0, `expo-observe` 58.1.0 y parches de `expo-dev-client`, `expo-file-system`, `expo-glass-effect`, `expo-image`, `expo-network`, `expo-notifications`, `expo-router`, `expo-sharing`, `expo-splash-screen`, `expo-updates` y `expo-widgets`.
- Subidas menores dentro de su rango: `@lodev09/react-native-true-sheet` 4.2.0, `react-native-audio-api` 1.0.2, `react-native-qrcode-svg` 6.3.57, `uniwind` 1.14.0 y herramientas de desarrollo (babel, prettier, tipos, sharp…).
- No se tocan los paquetes que fija Expo (react, reanimated, gesture-handler, svg, sentry…) ni los saltos de versión mayor (google-signin 17, eslint 10, TypeScript 7, babel 8, three 0.187, expo-alternate-app-icons 11): llevan cambios incompatibles y van aparte.

## 2026-12-04 13:20 — Hoja: partituras ABC (portado de MCM Cantoral)

Solo JS. Zona espejo (DIV-011).

- `{start_of_abc: Etiqueta}` … `{end_of_abc}` se pinta como partitura con abcjs 6.7.3 en línea (`utils/songSheetAbc.ts`, `utils/songSheetAbcjs.ts` generado con `npm run build:abcjs`) y sigue el tono (`visualTranspose`).
- abcjs y su CSS solo entran en el HTML si la canción trae ABC: una canción sin ABC da exactamente el mismo HTML (lo comprueba `__tests__/songSheetAbc.test.ts`). Hoy ninguna canción trae ABC.
- Dependencia de desarrollo: `abcjs` 6.7.3 (exacta).

## 2026-12-04 13:10 — Crash de cabecera en iOS (react-native-screens) y source maps de las OTA

**Requiere build nativo** (parche de `react-native-screens`, commit con `[skip-ota]` si va solo). Los workflows son infraestructura.

- **MCMAPP-X (iOS 26, 4+ personas en la 2.6.0)**: `NSGenericException: Collection was mutated while being enumerated` en `RNSScreenStackHeaderConfig updateHeaderStateInShadowTreeInContextOfNavigationBar:`. `react-native-screens` 4.30.1 es la última estable y no lo arregla; la 4.31 (nightly) itera sobre una copia de `reactSubviews` (upstream #4811). Parche equivalente en `patches/react-native-screens+4.30.1.patch`, con test-guardarraíl `__tests__/screensHeaderPatch.test.ts`. Al subir a una versión que ya lo traiga, se borra el parche.
- `package.json`: `react-native-screens` `~4.30.0` → `~4.30.1` (lo que pide Expo 58 y lo que ya había instalado; sin cambio real).
- **OTA → Sentry**: el paso «Subir source maps» de `ota-preview.yml`/`ota-production.yml` no encontraba `dist` (`eas update` exporta por dentro y no lo deja). Ahora se exporta antes con `expo export --source-maps` y `eas update --skip-bundler --input-dir dist` publica esa misma carpeta: bundle y mapa llevan el mismo debug ID (comprobado en local).

## 2026-12-04 12:30 — Sentry: solo errores reales, títulos legibles y sin datos personales

Solo JS (más los workflows de OTA). Criterio completo en `docs/desarrollo/SENTRY.md`.

- **Ruido fuera** (`utils/sentryFilter.ts`): sin red (también los mensajes de iOS en español y catalán), exp.host 5xx, FCM `TOO_MANY_REGISTRATIONS`/`SERVICE_NOT_AVAILABLE`, TLS de wifi con portal. Ni desde el `logger` ni sin capturar (`beforeSend`).
- **Títulos y agrupación**: los `logger.warn` ya no llevan pila (`attachStacktrace: false`) y se agrupan por el texto sin ids. Se acabaron los «anonymous», «useEffect$argument_0», «setReporter$argument_0.warn».
- **Source maps de cada OTA**: `metro.config.js` con `getSentryExpoConfig` (debug ID en cada bundle) y los workflows `ota-preview`/`ota-production` suben el mapa con `sentry-expo-upload-sourcemaps`. Necesita el secret de GitHub `SENTRY_AUTH_TOKEN`; sin él la OTA sale igual con un aviso.
- **Datos personales**: se quita la query de las URLs en mensajes, excepciones y breadcrumbs. El formulario del CRM se abría con nombre, email, teléfono y DNI en la URL y llegaba a Sentry al fallar `Linking.openURL`.
- **Lentitud a «Logs», no issues**: `logger.observe` (nuevo). Comunica sin respuesta a tiempo → `[comunica] lento` con ruta y método; el splash soltado por el tope → `[splash] …`. Los 403 y 5xx de Comunica siguen como issue, uno por ruta y móvil cada 10 min.
- **Abrir un `.mcm` desde WhatsApp en Android** (Sentry MCMAPP-V): `useIncomingPlaylist` lee con la API nueva de `expo-file-system`, que entiende `content://`. Lo que no es una lista (Android ofrece la app para casi cualquier archivo) se ignora sin avisar.
- **Canción sin letra**: aviso `[cantoral] canción sin letra: <fichero>` en vez de un error sin pistas.

## 2026-12-04 11:10 — Fix: Android se cerraba al abrir si el permiso de notificaciones estaba denegado

Solo JS. Sentry MCMAPP-2T (SIGABRT en un Galaxy S24, Android 16, 2.6.0).

- **Causa**: al volver a primer plano, `usePushNotifications` reintentaba el registro del token **pidiendo el permiso**. En Android pedirlo abre una actividad del sistema aunque esté denegado para siempre: la app se pausa y vuelve al instante, el listener lo volvía a pedir… ~25 veces por segundo (cada vuelta, además, intentaba mandar Aptabase y reportar a Sentry) hasta que Android mataba la app. Le pasa a quien deniega las notificaciones en Android 13+.
- **Arreglo**: el permiso solo se pide al arrancar, una vez por sesión y si el sistema aún deja preguntar (`canAskAgain`); al volver a primer plano nunca (`prompt: false`) y no se repite si el token ya se guardó en la sesión. Registro de una sola vuelta a la vez. Canales de Android: una vez por sesión. Guardarraíl: `__tests__/pushRegistrationLoop.test.ts`.
- **Ruido de Sentry fuera**: los fallos pasajeros al pedir el token (mensajes de iOS sin red traducidos al español/catalán, 5xx de exp.host, `TOO_MANY_REGISTRATIONS` de los móviles de prueba de Google Play) ya no se reportan (`isTransientPushTokenError`, `utils/networkErrors.ts`).
- **Aptabase**: la App Key se recorta (`trim()`). Un salto de línea en el secreto hace que OkHttp rechace la cabecera en Android y no llegue ningún evento («Unexpected char … in header value», visto en el mismo crash).

## 2026-12-04 11:00 — Sesión del sábado para monitores (Comunica + pantalla de bloqueo)

Solo JS (OTA a los binarios 2.7). Necesita el middleware nuevo (`comunicaMiddleware`, rama `claude/sesion-monitores`, migración `20261204_comunica_mw_sesiones.sql`). Detalle en `docs/funcionalidades/SESION_MONITORES.md`.

- **Coordinación → «Sesión del sábado»** (rutas nuevas `coordinacion/sesiones`, `nueva-sesion`, `sesion/[planId]`, `horarios`): preparar la sesión con una o varias partes por grupos (atajos por etapa/curso o grupos sueltos), actividad, nota y hasta 4 documentos por parte; aviso ahora / el día antes / ese día, con Live Activity o solo aviso, textos predefinidos variados; quién la ha leído, recordar, corregir y retirar. Horarios de la tarde editables (el de siempre y hasta 6 especiales; se puede cambiar solo para un día).
- **Monitor**: pantalla `comunica/sesion/[planId]` con su parte, documentos, horario con «Ahora» y «Ya la he leído» (cola `plan-read`); tarjeta en la portada de Comunica; aviso `session_plan`.
- **Live Activity nueva `SesionHoyActivity`** (superficie `sesion`): «sin leer» con cuenta atrás hasta que se lee, y desde las 15:45 en qué punto de la tarde están, lo siguiente y una barra por tramos. Con la app cerrada: aviso local (iOS) o notificación fija programada (Android) a la hora del directo. Push-to-start queda para la fase 2.

## 2026-12-04 10:30 — Temporizador: el final suena aunque otra app se quede con el audio; Live Activities más cuidadas

Solo JS: llega por OTA a los binarios 2.7 (el diseño de las Live Activities viaja en el bundle).

- **Campana final**: antes de quitar el aviso de fin con la app en el fondo, se comprueba que el audio está sonando de verdad (`bellAudioState`, `utils/prayerCapabilities.ts`; `isRunning`/`lag`/`wake` en `services/prayerTimer/audio.ts`). Si otra app, una llamada o Siri se quedó con el audio, se intenta reanudar, se reprograman las campanas y el aviso se queda. Antes se quitaba sin mirar y el final podía no sonar.
- **Live Activities** (`widgets/*.tsx`): rato de oración con reloj grande redondeado en degradado de vela, cabecera en versalitas, frase entre comillas y un anillo que se llena solo en la Dynamic Island; en pausa la barra ya no sigue avanzando. Horario y coro con cabecera en versalitas, pastillas («AHORA», la cuenta atrás, «3/12») y líneas que no se parten.
- `preview` recibe ya `main` (2.7.0): una OTA con runtime 2.7.0 solo la reciben los binarios 2.7. `production` sigue esperando a que la 2.7 esté en las tiendas.

## 2026-12-04 07:40 — Pasada Emil, tanda 3: Agenda y el resto público

Solo JS (OTA). Plan: `docs/planes/PLAN_PASADA_EMIL.md`.

- **Calendario, vista de mes**: como mucho 3 rayas de evento por día (primero las de varios días). Un día con 11 eventos apilaba 11 rayas y estiraba la semana entera.
- **Detalle de evento**: la descripción se puede seleccionar y copiar (direcciones, teléfonos, horarios).
- **Notificaciones**: el título de un aviso puede ocupar dos líneas (con una, «Cambio de sala para la reu…» se comía lo importante).
- **Datos de prueba**: con `EXPO_PUBLIC_FIREBASE_FIXTURES` la Agenda usa eventos de prueba (`calendarEvents`: normal, peor caso con 11 eventos en un día y títulos larguísimos, y vacío) en vez de descargar los ICS de Google; y las secciones del Jubileo y la Visita del Papa (horario, contactos, grupos, materiales, visitas, profundiza, apps, evaluación) salen de `firebase-seed/eventos`. Antes se quedaban en el esqueleto y no se podían mirar. El import de los datos de prueba es perezoso: no entran en producción.
- CLS medido a 0 en calendario, fotos, más, avisos, contactos, apps, evento y encuesta.

## 2026-12-04 02:10 — Pasada Emil, tanda 4: Comunica

Solo JS (OTA). Plan: `docs/planes/PLAN_PASADA_EMIL.md`.

- **Peor caso del servidor falso**: con `EXPO_PUBLIC_FIREBASE_FIXTURES=worst` el falso de Comunica pone nombres compuestos con dos apellidos largos, grupos y eventos con nombres larguísimos, correos largos e importes de cuatro cifras (`services/comunica/fake/worst.ts`, test `worstFake`).
- **Pagos y Actividades**: «Pagar con tarjeta» e «Inscribirme» ya no van dentro del botón que abre la tarjeta (era HTML inválido en web y, en el móvil, el lector de pantalla no llegaba al botón de dentro). Lo vigila un test.
- **Portada del equipo**: ya no salta al cargar (CLS 0,44 → 0 en monitor, 0,41 → 0 en coordinación). Espera a los eventos de hoy y a «Eventos que gestionas» antes de pintarse; lo de familia y el pie, detrás. `useManagedEvents` admite `enabled`.
- Nombres de grupo y de hijos a dos líneas; sin autocorrector en los números de documento.
- **Momento «uff»**: el ✓ de «Pago hecho» rebota y suelta una onda (sin confeti; nada con «reducir movimiento»).

## 2026-12-04 00:10 — Pasada Emil, tanda 2: Contigo

Solo JS (OTA). Plan: `docs/planes/PLAN_PASADA_EMIL.md`.

- **Datos de prueba**: las lecturas del día (`seccion_oracion/lecturas`) también tienen fixture en desarrollo (`useDailyReadings`): normales, peor caso (citas y fiesta larguísimas) y vacío.
- **Portada de Contigo sin saltos**: espera a saber qué lleva arriba (hábitos, sesión, lecturas y frases; `useDailyPhraseState` en `hooks/useDailyPhrase.ts`) como mucho 0,8 s y entra con un fundido corto. CLS 0,31 → 0.
- **Huecos y vacíos**: la cita larga del evangelio ya no parte el título; sin lecturas, la tarjeta lo dice; «Tu año» no se anuncia con el año vacío y cada mes cabe en una fila; sin «Volver a hoy» cuando ya es hoy.
- **Animaciones**: el brillo de «Tu año» solo corre con Contigo en pantalla; respiración y fundidos de la revisión con tokens; `noLooseMotion` 41 → 39.
- **Momento «uff»**: al acabar un rato de oración con el temporizador, el ✓ rebota y suelta una onda dorada.

## 2026-12-03 21:50 — Pasada Emil, tanda 1: base, Inicio y Cancionero

Solo JS (OTA). Plan: `docs/planes/PLAN_PASADA_EMIL.md` (cinco skills, un commit cada una).

- **Datos de prueba del peor caso** (solo desarrollo): `EXPO_PUBLIC_FIREBASE_FIXTURES` acepta `worst`, `empty`, `one` y `huge` además de `1`/`demo` (`utils/devFirebaseFixtures.ts`, `devFixtureMode()`). Títulos larguísimos, catalán/gallego/euskera, una categoría vacía, una con una sola canción y 1.284 canciones.
- **Cancionero**: los títulos de canción y de categoría ocupan hasta 2 líneas (3 con letra grande) en vez de cortarse en una; una categoría sin canciones dice «Aún no hay canciones aquí».
- **Web, sin saltos al cargar**: el arranque espera a las fuentes de iconos (máx. 1,5 s; `iconFontsReady()` en `components/ui/icons.web.ts`), que además se precargan desde `+html.tsx`; la etiqueta «NUEVO» de Inicio reserva su hueco mientras se comprueba. CLS de Inicio 0,017 → 0.
- **Web/PWA**: la barra del navegador toma el color de la cabecera de cada sección también en Android y en las subpáginas (`hooks/useStatusBarTheme.ts`); sin rebote del documento, sin resaltado gris al tocar y sin retraso de doble toque; el teclado redimensiona la página.
- **Animaciones**: cambiar de canción con las flechas del teclado ya no anima; el aviso de notificaciones de Inicio late 3 veces al llegar (antes, sin fin) y nada con «reducir movimiento»; tokens nuevos `durations.pressIn/pressOut` y `springs.pop`; `noLooseMotion` 50 → 41.
- **Momento «uff»**: el ✓ de «Añadir a tu selección» entra con rebote; enviar un aviso o una sugerencia confirma con háptica.

## 2026-12-03 20:30 — Versión 2.7.0 en `main`: Live Activities y audio en segundo plano

Requiere build nativo (`runtimeVersion` 2.7.0). Mergeada la rama `native/2.7.0` (PR #405).

- iOS: Live Activities del rato de oración, del horario del evento y del coro en vivo (`expo-widgets`, `widgets/*Activity.tsx`, `services/liveActivity/*.ios.ts`); Android: notificación fija del temporizador.
- Audio en segundo plano (`react-native-audio-api`): las campanas suenan con el móvil bloqueado; el aviso final usa la campana elegida (`assets/sounds/oracion_*.wav`).
- `heroui-native` 1.1: las hojas inferiores son la hoja nativa del sistema (TrueSheet), ver `components/BottomSheet.tsx`.
- La 2.6.0 recibió su última OTA el 3/12. **Hasta que la 2.7 esté en las tiendas, `main` no se empuja a `production`**: una OTA con runtime 2.7.0 solo la reciben los binarios 2.7.

## 2026-12-03 19:40 — Temporizador de oración: volumen, vibración de verdad y campanas algo más cortas

Solo JS (OTA).

- **Volumen de la campana** (Suave / Medio / Fuerte, de serie Medio) en la preparación; suena al cambiarlo. Campo nuevo `volume` en `PrayerTimerConfig` (los ajustes guardados sin él toman «Medio»).
- **Vibración**: ahora vibra de verdad con la vibración del sistema (`utils/prayerVibration.ts`; antes era el háptico, casi imperceptible). Solo con la app delante.
- **Campanas un 25 % más cortas** (siguen siendo largas).
- **«Pantalla encendida»** solo sale donde hace falta: binarios de antes de la 2.7 o con «Vibración» (`utils/prayerCapabilities.ts`, según `runtimeVersion`).
- Fuera los textos de introducción y de pie («Elige cuánto tiempo…», «Al terminar, los minutos…»); el botón «Empezar» baja hasta la barra de pestañas. La frase del día sigue saliendo en el rato.

## 2026-12-03 19:17 — Contigo: la frase del día, apagada en la portada hasta que haya frases de María Rosa Molas

- La tarjeta «Palabra para hoy» de la portada de Contigo **no sale** hasta que el nodo `/frases` tenga alguna frase; entonces vuelve sola. Pendiente cambiarle el sitio y el diseño (ver `docs/funcionalidades/FRASE_DEL_DIA.md`). El temporizador y el aviso de la mañana siguen usando la frase.
- iOS: la insignia litúrgica («Adviento») de la cabecera de Contigo va sin el cristal de iOS 26 alrededor (`hidesSharedBackground`, como el logo de Inicio).

## 2026-12-01 19:30 — Evaluación de evento: no desaparece al archivar, sale en la página del evento y el panel elige dónde

Solo JS (OTA). Motivo: al archivar el Congreso M+C su evaluación desapareció de la Home (el aviso exigía el evento activo y sin archivar).

- **Home**: un aviso «Evalúa …» por cada evento con evaluación abierta (`components/home/EventEvaluationCta.tsx`), **aunque el evento esté archivado o ya no sea el activo** (de un evento que no es el activo se entra por «Más»: `goToEventScreen` con otro `eventId`). Por defecto, solo a quien sigue el evento (campanita).
- **Página del evento**: `components/evaluation/EventEvaluationHubCard.tsx` debajo del héroe: «Evaluar» mientras está abierta y **«Evaluación enviada»** a quien ya la hizo (también tras cerrarse). Sustituye a la tarjeta «Evalúa la actividad» de la rejilla de Visita Papa.
- **Campo nuevo `data.showIn`** en `activities/<evento>/evaluacion` (lo escribe el panel): `home: 'subscribed' | 'all' | 'off'` y `event: boolean`. Sin él, `subscribed` + `true`. Decisión pura en `eventEvaluationPlacement` (`constants/evaluation.ts`, tests en `__tests__/eventEvaluationPlacement.test.ts`); estado en `hooks/useEventEvaluation.ts`.
- **«Hecha»** ya no es solo el flag local: si falta, se pregunta una vez por sesión a Firebase (respuesta de este móvil o marcador de la cuenta) — `utils/eventEvaluation.ts`, compartido con `EvaluacionScreen`.
- Un evento **sin evaluación** (ni en Firebase ni propia en código) ya no pide «Evalúa la actividad» por caer en la genérica abierta por defecto (`hasEventEvaluation`).
- Datos: en Firebase, las preguntas del Congreso son el espejo VIEJO del panel (se guardaron al mover el cierre) y mandan sobre las del código. Arreglo en el panel («Usar las de la app»); ver `docs/funcionalidades/ENCUESTAS.md` §9.

## 2026-12-01 19:15 — Comunica: apuntarse con la domiciliación ya puesta, preguntas abiertas y comentarios

Solo JS (sale por OTA). Necesita el middleware del mismo día; con uno de antes, todo sigue como estaba (los campos nuevos del contrato llevan valor por defecto).

- **Domiciliación por defecto**: si quien paga (o la persona que se inscribe) ya tiene la domiciliación y la cuenta en el CRM, «¿Cómo pagas?» sale con la domiciliación elegida y la cuenta tapada, sin pedir el IBAN (lo pone el servidor). Los demás medios, bajo «Pagar de otra forma». Sin cuenta guardada, como siempre (`savedAccount`, `initialDraft`, `usesSavedAccount` en `utils/comunica/signupForm.ts`).
- **Bizum y transferencia** también se ofrecen al apuntarse (el middleware los activa por defecto), con su icono.
- **Preguntas abiertas** del evento (sin opciones): cuadro de texto opcional al apuntarse y al modificar (`textQuestions`, `texts`); la ficha enseña la respuesta con su pregunta (`answerPrompts`).
- **Comentarios** en lugar de «Necesidades especiales» sí/no + descripción: un solo cuadro; con texto, «sí» y el texto (`commentsToSpecialNeeds`).
- **Un trozo de la información** del evento en su tarjeta de Eventos (`excerpt`, dos líneas) y al apuntarse.

## 2026-12-01 16:57 — Las hojas inferiores pasan a ser las nativas del sistema (heroui 1.1 + TrueSheet)

> Rama `native/2.7.0` (build nativa). Módulo nativo nuevo: commit con `[skip-ota]`. No toca `runtimeVersion` (ya es 2.7.0 en esta rama).

- **`heroui-native` 1.0.11 → 1.1.1** y **`@lodev09/react-native-true-sheet` 4.1** (módulo nativo). Para web, `@radix-ui/react-dialog` y `@radix-ui/react-presence` (peers opcionales de TrueSheet, solo JS). Fuera `@gorhom/bottom-sheet`, que solo usaba el `BottomSheet` antiguo de heroui.
- **`components/BottomSheet.tsx` reescrita por dentro sobre el `BottomSheet` de heroui**, que es la hoja NATIVA (el sheet de iOS, el de Android; un cajón de Radix en web). La usan casi 50 hojas y **su interfaz no cambia** (`visible`, `onClose`, `title`, `headerLeft/Right`, `onCloseComplete`, `height`, `safeAreaBottom`). Se van 650 líneas de hoja hecha a mano (`Modal` transparente, `Animated`, `PanResponder`, teclado a mano) y con ellas su colección de fallos. El arrastre, el teclado, la zona segura, el ancho máximo en pantalla ancha (`sheetMaxWidth`) y apilar hojas los pone el sistema. `onCloseComplete` sigue llegando una vez y con red de seguridad por tiempo; `onClose` solo cuando cierra el usuario. El contenido solo se monta mientras la hoja está abierta o cerrándose, como antes.
- **`SheetScrollView`** (exportado por la hoja): el `ScrollView` de una hoja se registra como `scrollableRef` de TrueSheet, que sin él no coordina scroll, teclado ni altura. Cambiado en las 24 hojas con scroll. Guardarraíl: `__tests__/sheetScrollViewGuard.test.ts`.
- Fuera la prop `dragFromContent` (ahora se arrastra desde cualquier sitio, como en el sistema).
- **Parche `patches/heroui-native+1.1.1.patch`:** heroui 1.1.1 lee `Platform.constants.reactNativeVersion` al cargar y en web `Platform.constants` no existe: **toda la web se caía** en el render de servidor. Guardarraíl: `__tests__/herouiWebPlatformConstants.test.ts`.
- Tests: mocks oficiales de TrueSheet en `jest.setup.js`; `bottomSheetLifecycle` reescrito para la hoja nueva; los tests que montan hojas llevan `HeroUINativeProvider` (como la app). Warnings del linter 33 → 28.
- **Falta probarlo en iOS y Android** (build de desarrollo): en web abre, scrollea, cierra con Escape, tocando fuera y navegando, y vuelve a abrir.

## 2026-12-01 11:25 — Android: el horario del evento y el coro en vivo en la pantalla de bloqueo

Solo JS (sale por OTA). La parte de iOS (Live Activities) sigue en la rama `native/2.7.0`.

- **Horario**: botón «Ver en la pantalla de bloqueo» bajo los días del horario. En Android, una notificación fija y silenciosa con lo que toca ahora y lo siguiente; se recalcula al abrir la app, al volver y cada minuto, y se quita sola al acabar el evento (`utils/liveActivity/horarioNowNext.ts`, `services/liveActivity/horarioLive.ts`, `components/HorarioLiveButton.tsx`).
- **Coro en vivo**: mientras hay sesión, la canción que suena, tono, «3/12» y la siguiente en la notificación fija; sale sola al entrar y se quita al salir (`utils/liveActivity/choirLive.ts`, `components/LiveSurfacesBackground.tsx`).
- Canal de Android nuevo, **`pantalla-bloqueo`** (importancia baja, sin sonido). Al tocar la notificación se abre su pantalla (rutas de lista cerrada, `isLiveSurfaceData`).
- En iOS, con el binario 2.6, el botón no sale (no hay nada que hacer sin `expo-widgets`).

## 2026-11-30 23:06 — Rama `native/2.7.0`: el horario del evento y el coro en vivo en la pantalla de bloqueo

Solo en `native/2.7.0` (build 2.7). **No sale por OTA.**

- **Horario del evento**: botón «Ver en la pantalla de bloqueo» en el horario. Live Activity con el color del evento: «ahora», lo siguiente con cuenta atrás y la lista; si se queda vieja, solo horas, sin mentir. Se recalcula al abrir la app, al volver y cada minuto; se quita sola al acabar el evento.
- **Coro en vivo**: mientras hay sesión, la canción que suena, tono, «3/12» y la siguiente, con el amarillo del cantoral. Sale sola al entrar en el coro.
- **Android**: notificación fija y silenciosa para las dos, en un canal nuevo, **`pantalla-bloqueo`** (importancia baja). Al tocarla, a su pantalla (rutas de lista cerrada).
- El rato de oración en la pantalla de bloqueo lleva ahora su fondo de noche fijo (en modo claro no se leía).
- Detalle: `docs/planes/PLAN_LIVE_ACTIVITIES.md` §5 y §5-ter.

## 2026-11-30 22:49 — Rato de oración: luz de vela, «+1′», racha y «Empezar» siempre a mano

- Durante el rato, el halo pasa a ser una **luz de vela** (degradado radial con `react-native-svg`, `CandleGlow`) que respira; el anillo de puntos, más legible.
- **«+1′»**: un minuto más al rato en marcha (`extendSession`, solo esta vez; no cambia lo guardado).
- Al terminar, el contenido va centrado y sale la **racha de oración** («N días seguidos rezando»).
- Preparación: los sonidos en **rejilla de tres** con su icono; **«Empezar · N minutos» flota abajo**, siempre a mano; el interruptor de «pantalla encendida» se veía en blanco (el `Switch` de heroui) y pasa al del sistema.

## 2026-11-30 21:53 — Rama `native/2.7.0`: el rato de oración con el móvil bloqueado y primera Live Activity

Solo en la rama `native/2.7.0` (build 2.7, `runtimeVersion` 2.7.0). **No sale por OTA.**

- **Live Activity del rato de oración** (iOS): cuenta atrás, barra de progreso y frase del día en la pantalla de bloqueo y en la Dynamic Island; avanza sola y se congela en pausa (`widgets/PrayerTimerActivity.tsx`, `services/liveActivity/prayerLive.ios.ts`). Es la **base nativa de Live Activities** (Fase 0 de `PLAN_LIVE_ACTIVITIES.md`): `expo-widgets` y `@expo/ui` `~58.0.30`, extensión `ExpoWidgetsTarget` y App Group `group.com.familiaconsolacion.mcmapp`.
- **Android**: notificación de reproducción con progreso y «pausa / seguir» (`PlaybackNotificationManager` de `react-native-audio-api`), que arranca el servicio en primer plano `mediaPlayback`.
- **Campanas con el móvil bloqueado**: `react-native-audio-api` con `iosBackgroundMode` y servicio en primer plano en Android. El aviso de fin suena con el gong elegido (`assets/sounds/oracion_<sonido>.wav`) y se quita solo si la app sigue despierta.
- Nuevas dependencias: `expo-widgets`, `@expo/ui`. Permisos Android: `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`.
- **Antes de compilar**: crear el App Group en Apple Developer y el identificador de la extensión (pasos en `PLAN_LIVE_ACTIVITIES.md` §5-bis).

## 2026-11-30 21:37 — Contigo: rato de oración con gong, frase del día y «Lecturas para seguir creciendo»

Ideas de Ade. Todo es JS (sale por OTA); lo de la pantalla bloqueada y la Live Activity va en la rama nativa `native/2.7.0`.

- **Temporizador de oración** (`app/(tabs)/contigo/temporizador.tsx`, entrada en la portada de Contigo y en «Mi rato de oración»): duración de 1 a 120 min, cinco sonidos (cuenco, gong, campana, cristal, vibración) **sintetizados en el móvil** (`utils/prayerSounds.ts`, sin ficheros de audio), fondos de brisa o lluvia, preparación de 0/10/30 s, campana a mitad cada 5/10/15 min y pantalla encendida. Durante el rato, pantalla de noche con un halo que respira, el anillo de Contigo y la frase del día. Al terminar (o al cortarlo), los minutos **se suman solos** a la oración de hoy y se pregunta «¿cómo ha ido?». Si la app se va al fondo, aviso local al acabar (`services/prayerTimer/notice.ts`). El rato en curso se retoma si la app se cierra. Detalle: `docs/funcionalidades/TEMPORIZADOR_ORACION.md`.
- **Frase del día** arriba en Contigo (`utils/dailyPhrase.ts`): un versículo del evangelio del día (lo que dice Jesús, de tamaño de un vistazo) o una frase de Santa María Rosa Molas del nodo nuevo **`/frases`** (vacío: se cargarán; alternan un día cada una). En el recordatorio del evangelio hay una opción nueva, **«La frase del día»** (la de serie al activarlo): el primer aviso lleva la frase de ese día. Sin recordatorio activado no llega nada. Detalle: `docs/funcionalidades/FRASE_DEL_DIA.md`.
- **Lecturas para seguir creciendo** (balda en la portada de Contigo + `lecturas`, `lectura`, `proponer-lectura`): estantería del MCM y «propuestas que nos llegan». Cualquiera con sesión propone (con buscador de libros: Google Books y Open Library) y sale al momento; los admin de la app editan, quitan y suben a la estantería desde la ficha («Reseña de Ade» en pequeño). «Me gusta» y «lo he leído», en vivo. Nodo nuevo **`/recursos`** con su bloque de reglas en `database.rules.json` (y tests), pensado para abrirse a películas o series (`tipo`). Detalle: `docs/funcionalidades/LECTURAS.md`.
- Tokens nuevos: `PRAYER_NIGHT`, `PRAYER_EMOTIONS` (salen de `oracion.tsx`), `BOOK_COVERS` en `components/contigo/theme.ts`; `durations.breath`.
- Firebase: nodos **`/frases`** (plantilla en `firebase-seed/frases.json`) y **`/recursos`**. No hay que crear nada para que funcione: vacíos, la frase es del evangelio y la estantería invita a proponer.

## 2026-11-29 15:30 — Pañuelo: llaveros de corcho (clase nueva `llavero`) y el «Despierta»

- **Clase nueva `llavero`** (`types/panuelo.ts`, saneado en `utils/panuelo.ts`, visor en `panuelo-3d/src/items.ts` y dibujo plano en `PanueloItemArt`): un óvalo de corcho con su cara grabada colgando de un cordón trenzado, un casquillo y una anilla de dos vueltas. Cuelga y se balancea como una medalla. No se intercambia salvo `tradeable: true`.
- **`look.talla`** la elige el catálogo: `pequena` (por defecto, lo que una chapa mediana) o `gigante` (lo que dos chapas grandes en fila). No es el `size`.
- **Pieza `despierta-llavero`** («Despierta», Congreso M+C) en `firebase-seed/panuelo.json`, canjeable con código (solo el hash). Modelo `piezas-3d/despierta-llavero.glb` y cara `piezas-3d/caras/despierta-llavero.webp`, sacados del logo original. Para que salga en la app hay que añadirla también en `/panuelo/items` de Firebase.
- Una app sin este cambio descarta la pieza (clase desconocida): no rompe nada.

## 2026-11-29 12:00 — Pañuelo: lanzado para todos (sin tocar Firebase)

- `global.panuelo` ausente (o con un valor raro) pasa de `alpha` a **`all`** (`utils/panueloGate.ts`): «Mi pañuelo» sale en Ajustes a todo el mundo con la build 2.6.0. `alpha` y `off` siguen funcionando como antes. Seed y docs al día.

## 2026-11-28 22:30 — Encuestas: slider para escalas amplias y la edad en la evaluación del Congreso

- **Nuevo modo `display: 'slider'` para las preguntas `scale`** (`components/evaluation/SliderInput.tsx`, con `unit` y `step` opcionales): cifra gigante, pista arrastrable con degradado del color del evento, tic háptico por valor, globo mientras se arrastra, − / + para afinar y acciones de accesibilidad «adjustable». Hasta que se toca no cuenta como contestada. Una app sin este cambio pinta la escala como botones, así que el panel puede usarlo sin romper a nadie. Contrato en `ENCUESTAS_CONTRATO.md` §3.
- **Evaluación del Congreso**: nueva pregunta obligatoria `edad` (12–60, slider, bloque «Sobre ti») justo después de `curso`, en las dos rutas. Seed del panel regenerado. Firebase sigue sin `questions`: manda el código, así que va con la OTA.

## 2026-11-28 17:18 — Los enlaces de playlist llegan siempre a «Tu selección», y los de la propia app se abren dentro

- **`/playlist?p=…` y `/coro?c=…`** (`app/playlist.tsx`, `app/coro.tsx`) van directos a «Tu selección» con el parámetro, sobre las categorías (`withAnchor`, como `app/cancion.tsx`). Antes dejaban un «pendiente» que `CategoriesScreen` solo leía al montarse: si ya se había entrado al cantoral en esa sesión, se llegaba sin importar nada y sin aviso.
- **«Tu selección»** importa una vez **por enlace** (pestillo por `p`/`coro`/`c`/`d` + `t`), no una vez en la vida de la pantalla: un enlace nuevo con la pantalla ya abierta también importa.
- **Enlaces a la propia app escritos como URL** (`https://mcm.expo.app/…`, `mcmapp://…`; `utils/appLinks.ts`): los botones «externos» de las notificaciones (detalle e Inicio) y los `[url=…]`/`[btn-primary=…]` de materiales y Profundiza navegan dentro de la app en vez de pasar por `Linking.openURL`. Así el panel puede mandar `https://mcm.expo.app/playlist?p=3751` como botón externo (no acepta `/playlist?…` como ruta interna).

## 2026-11-28 20:30 — Evaluación del Congreso: preguntas abiertas en el Despierta y la pantalla ya no se queda cargando

- **Ruta Curso Despierta** (`CONGRESO_MC_EVALUATION`): tras «¿ha valido la pena?» sale `dp_valio_porque` (por qué, obligatoria). El cierre opcional queda en `dp_participacion`, `dp_equipo_despierta` (al equipo del Despierta), `dp_equipo_mcm` (al equipo del MCM: logística, comidas, acogida, oraciones) y `dp_otra` (otros comentarios); `dp_mejora` desaparece. Esta ruta pasa a tener 10 preguntas; Pre-monitores sigue con 8. Seed del panel regenerado.
- **Wizard**: la comprobación de «ya respondida» en Firebase tiene un tope de 5 s. Sin red no contestaba nunca y la pantalla se quedaba en el spinner.
- Escalas de hasta 8 valores en una sola fila; la bienvenida no repite la duración si la intro ya la dice.

## 2026-11-27 13:00 — Pañuelo: nace vacío y pregunta el color la primera vez

- `firebase-seed/panuelo.json`: todas las piezas pasan de `grant: all` a `manual`; el pañuelo ya no se llena solo al abrir. (Si el nodo `panuelo` de Firebase existe, manda ese catálogo: hay que revisar ahí también los `grant`.)
- Sin color de Comunica ni guardado, sale la hoja «¿De qué color es tu pañuelo?» (`PanueloFirstColorSheet`, `usePanueloStage`). No es cambio de etapa.

## 2026-11-27 12:00 — Pañuelo: entrada desde Ajustes

- Nueva fila «Mi pañuelo» en Ajustes, dentro de «Tu perfil en MCM» (`components/SettingsBottomSheet.tsx`). Abre `/panuelo`. Solo aparece si `usePanueloAvailable()` lo permite (misma palanca `global.panuelo`: hoy `alpha` → solo con el Laboratorio Alpha). Cuando se ponga `all`, saldrá a todo el mundo sin build ni OTA.

## 2026-11-27 08:59 — Gestor de un evento: habitaciones, check-in más claro y ficha como la de Grupos

- **Contrato** (copia de `comunicaMiddleware:src/contract-managed-events.ts`): `POST /v1/managed-events/:id/room` (habitación de una o varias; 422 `room_not_in_event`), `ManagedEventDetail.roomExtras` (lo puesto a mano en Comunica Tools, cuenta en la ocupación), `ManagedPerson.monitor` y `GET …/people/:pid/personal` (datos personales con documento, **nunca** en el móvil). `roomExtras` y `monitor` con valor por defecto en la app. Rutas nuevas en `ROUTES` (`managedRoom`, `managedPersonal`).
- **Habitaciones** (`utils/comunica/rooms.ts`): orden natural por casa, planta y código; ocupación con los extras; selector en hoja (`gestor/RoomSheet`) con la última usada arriba, luego con hueco y, plegadas, las llenas; búsqueda por código o planta. Cambio por la cola (`checkin-room`, por tandas, sin cobertura también) con «Deshacer» en un aviso. Desde la etiqueta de cada fila, a varios a la vez, «Habitación al llegar» (preferencia del móvil, `useBoolPreference`) y la ficha.
- **Pantalla nueva** `/comunica/gestion/[eventId]/habitaciones` (`gestor/RoomsScreen`): sin habitación primero, luego por casa y planta con su gente, lo puesto a mano y la ocupación.
- **Check-in**: agrupar y los filtros raros pasan a la hoja «Filtros» (con número); chips de llegada sin «Con nota»; la habitación como etiqueta con el color de su ocupación, que se toca; nombres enteros.
- **Ficha del inscrito** con las piezas de la de Grupos: en el evento (llegada, habitación con «Cambiar», nota) → a tener en cuenta → botones al tutor → contacto → **Monitor/a** desplegado (`monitorSummary`) → autorizaciones y datos personales plegados.
- **Lista de eventos que gestionas**: los pasados, abajo y plegados.
- `services/comunica/client.ts` pasa de 1.000 líneas: exento como el contrato (`WARNINGS.md` §3). Solo JS.

## 2026-11-27 02:20 — Compartiendo rehecha: arreglo del «+», tarjeta en el hub, compositor e historias

- **Fallo arreglado:** el «+» de arriba en Compartiendo no abría nada y apilaba otra copia idéntica de la pantalla a cada toque (navegaba a la misma ruta con `openFormNonce`; la copia nueva nacía con el nonce ya puesto). Ahora el layout pide el compositor con `requestReflexionComposer()` (`utils/reflexionesComposerRequests.ts`) y lo abre la pantalla **enfocada**, sin navegar. Guardarraíl: `__tests__/reflexionesComposerRequests.test.ts`. El «+» pasa a tinta neutra (el verde sobre el cristal claro no se veía).
- **Hub del evento:** tarjeta «Compartiendo» bajo el héroe (`components/reflexiones/CompartiendoHubCard.tsx`): cuántas hay, la última frase, caras de quien ha escrito, «Escribir» (abre el muro con el compositor, param `openComposer: '1'`) y «Ver el muro». Respeta `hidden` del nodo. Antes al muro solo se llegaba desde las sub-pantallas.
- **Pantalla nueva** (`app/screens/ReflexionesScreen.tsx` + `components/reflexiones/`): escenario con el degradado del evento (pulso del muro, últimas reflexiones rotando, personas, botón Historias), invitación a escribir con arranques, muro agrupado por días con **carteles** (frases cortas, fondo de color, letra grande) y **notas**. Sincroniza cada 20 s mientras se mira (solo `updatedAt`) y con pull-to-refresh; lo que llega nuevo entra con fundido.
- **Compositor a pantalla completa:** se escribe sobre la propia tarjeta, con su color (seis tonos del logo), firma del perfil editable y día Hoy/Ayer/anteayer (sustituye al selector de fecha). El borrador no se pierde al cerrar; el error de red sale dentro.
- **Historias:** las reflexiones a pantalla completa una tras otra (tocar para avanzar/volver, mantener para pausar), copiar y **compartir como imagen** 1080×1920 (`utils/reflexionCard.ts`, motor de tarjetas de Contigo, sin paquetes nuevos). Al final, «¿Y tú?» invita a escribir.
- **Datos:** campo nuevo **opcional** `tono` en cada reflexión (clave de `REFLEXION_TONES`); las antiguas cogen uno estable por id. Sin el formulario de título (las antiguas lo siguen mostrando). Misma escritura atómica de antes. Modelo puro en `utils/reflexiones.ts`, tests en `reflexiones.test.ts`. Doc: `docs/funcionalidades/COMPARTIENDO.md`.
- Trinquetes bajados (colores 113/245, `fontSize` 64/155): la paleta de doce hex sueltos de la pantalla vieja se va. Solo JS.

## 2026-11-27 10:30 — Fix: secciones ocultas desde el panel seguían saliendo en el hub del evento

- **Bug:** `useFirebaseData` ignoraba el flag `hidden` cuando el nodo no tenía `data` (sección creada en el panel solo con `hidden: true`, como Apps/Materiales sin contenido en el Congreso M+C). La tarjeta seguía visible. Ahora el flag se aplica aunque no haya datos. Test en `useFirebaseDataEdges.test.ts`.
- Las secciones que se quieran ver tienen que tener `hidden` en `false` (o sin el campo) en `activities/<evento>/<sección>`.

## 2026-11-26 23:15 — Reglas: nodo `/surveyReports` (informes públicos del panel)

- **Firebase:** nodo nuevo `surveyReports/<slug>` que escribe el panel (pestaña «Informe» de Encuestas): una foto ya agregada de los resultados para enlaces públicos `/informe/<slug>` del panel. La app **no** lo usa. Reglas preparadas en `database.rules.json`: `$slug` legible por cualquiera, la raíz solo con `legacyPanelWrites` (no se lista). Tests en `databaseRules.test.ts`. Contrato: `mcmpanel/docs/INFORMES.md` y §10 de `ENCUESTAS_CONTRATO.md`.
- El panel ya entiende `ratings`, `maxSelect`, `section` y `showIf`, y espeja las preguntas de evaluación que viven en código (Congreso M+C incluido). Sin cambios en la app.

## 2026-11-26 16:02 — Comunica: «Eventos que gestionas» (check-in de un evento desde la app)

- **Nuevo (plan 18, `docs/planes/area-nativa/18-gestor-de-evento.md`)**: quien Comunica Tools nombra **gestor/a** de un evento (`Me.managesEvents`, sin necesidad de papel de equipo) ve en la portada del área «Eventos que gestionas» y hace el **check-in**: todos los inscritos del evento (de cualquier delegación), sus fichas, notas y quién ha llegado. Se guarda en el mismo sitio que el check-in de Comunica Tools (Supabase, por comunicaMiddleware): **nada va al CRM** y no es la asistencia por días de «Pasar lista en un evento».
- **Pantallas nuevas**: `comunica/gestion` (lista: hoy, próximos y pasados con «llegados/inscritos»), `comunica/gestion/[eventId]` (cifra grande con barra, buscador sin tildes y por trozos, agrupar por nombre, delegación, curso, papel o habitación, chips Todos/Faltan/Están/No vienen/Con nota, «Llega» con deshacer, marcar a varios) y `comunica/gestion/[eventId]/persona/[personId]` (llegada, nota, salud aparte, contacto de la persona y su familia, autorizaciones).
- **Datos**: contrato copiado del middleware (`managedEvents`, `managedEvent`, `managedCheckins`, `managedCheckin`, `managedNote`, `managedPerson`, `managedHealth`); el evento y la ficha se guardan en el móvil, la salud nunca. Marcar y anotar van por la **cola** (kinds `checkin` y `checkin-note`, con la hora en que se marcó); con la pantalla abierta y la app delante, **sondeo cada 4,5 s** de `checkins?since=` para ver lo que marcan otros. Estas rutas no llevan la delegación de trabajo.
- Servidor falso con un encuentro de ECE de ejemplo (gestionan `coordination` y `memberNoKids`) y mando `othersCheckIn`. La hoja de salud admite `eventId`. Iconos nuevos en `IconSymbol` (deshacer, nota, habitación, lista, check-in).

## 2026-11-26 13:00 — Evaluación del Congreso M+C con dos rutas (Pre-monitores / Despierta)

- **Evaluación propia del Congreso** (`CONGRESO_MC_EVALUATION`): 14 preguntas, cada persona ve 8 según conteste «¿En qué parte del Congreso has participado?». Pre-monitores: valoración 1-8, «con qué te quedas», «qué te ha faltado», formato preferido y MAT Consolación (verano de 2027). Despierta: expectativas 1-8, «¿valió la pena?» y hasta 3 momentos favoritos del horario. Las dos: aspectos prácticos y cierre opcional. Título «Evalúa el Congreso M+C».
- **Wizard con tipos nuevos** (`EvalQuestion`): `showIf` (rutas condicionales), `section` (rótulo del bloque), `maxSelect` (tope en `multi`) y el tipo `ratings` (varias valoraciones de 1-5 estrellas en una pantalla, respuesta = objeto). Lógica pura y testeada en `constants/evaluation.ts` (`visibleQuestions`, `isQuestionAnswered`, `cleanAnswers`); también sirve a las encuestas genéricas. Contrato para el panel actualizado en `ENCUESTAS_CONTRATO.md` y copia de referencia en `firebase-seed/eventos/congresomc26-evaluacion.json`.
- **Por evento:** `getEventEvaluationDefault(event.id)` (Home y pantalla); el resto de eventos conservan la genérica.
- **Firebase:** `activities/congresomc26/evaluacion/data` lleva solo la programación (abre dom 29-nov 10:00, cierra mar 1-dic 00:00). Las preguntas salen del código: **necesita OTA a `production` antes del domingo 10:00.** Solo JS.

## 2026-11-26 11:00 — Evaluación del Congreso: programada y solo para quien tiene la campanita

- `DEFAULT_EVENT_EVALUATION` pasa a `status: 'scheduled'` con ventana: abre el dom 29-nov-2026 a las 10:00 y se oculta desde el mar 1-dic a las 00:00 (hora de Madrid). Lo que haya en `activities/<evento>/evaluacion/data` sigue mandando sobre esto.
- El banner «Evalúa la actividad» de la Home solo sale si el evento tiene la campanita activa (`useEventSubscriptions().isSubscribed`). Entrar al evento la activa sola; quien la apaga no lo ve.

## 2026-11-26 10:00 — Evaluación del evento: el botón ya no queda tapado por la barra

- `EvaluationWizard` acepta `underTabBar`: la evaluación del evento (`EvaluacionScreen`, que vive dentro de un tab) sube el pie lo que ocupa la barra flotante. La evaluación de la app y las encuestas (ruta raíz, sin barra) no cambian. Solo JS.

## 2026-11-25 00:50 — Versión 2.6.0: dependencias al día, build de tienda y onboarding

- **`version` y `runtimeVersion` a 2.6.0** (`app.json`). Cambian módulos nativos, así que es build de tienda: las 2.5.x dejan de recibir OTA. Cuando la 2.6.0 esté aprobada en App Store y Play, subir la **versión mínima** del Panel a `2.6.0`. Commit con `[skip-ota]`.
- **Dependencias:** todos los paquetes de Expo a lo último del SDK 58 (`expo` 58.0.26, `expo-router` 58.0.32, `expo-notifications` 58.1.9, `expo-web-browser` 58.1.0…), `react-native-safe-area-context` 5.11.1, `firebase` 13.4, `@tanstack/react-query` 5.108, `react-native-audio-api` 1.0.1, `react-native-nfc-manager` 4.3, `react-native-qrcode-svg`, `react-native-reorderable-list`, `tailwindcss` 4.3.5, `prettier` 3.10. **Se quedan a propósito:** `heroui-native` en 1.0.11 (la 1.1 rehace `BottomSheet` sobre un módulo nativo nuevo, `@lodev09/react-native-true-sheet`, y quita `Portal`/`Overlay`: son 10 pantallas que hay que migrar y probar en el móvil), y las mayores que el SDK 58 no admite o cambian la API (Google Sign-In 17, AsyncStorage 3, `expo-alternate-app-icons` 11, ESLint 10, Reanimated 4.8 / Worklets 0.14).
- **Onboarding:**
  - **«No soy del MCM»** en vez de «Otros» en «¿Quién eres?», con «Vienes a un encuentro, eres amigo del movimiento o solo quieres echar un vistazo»; el subtítulo dice «No hace falta ser del MCM». Por dentro sigue siendo `miembro` + `mcm-espana`.
  - En teléfonos pequeños la **bienvenida cortaba el logo arriba** y en el paso de iniciar sesión **«Entrar sin iniciar sesión» se montaba sobre el botón de Apple**: las dos columnas hacen scroll si no caben (si caben, quedan igual).
  - El «Continuar» de la localidad era rojo MIC con texto blanco (3,55:1, no llega a AA): ahora azul, como el resto de pasos.
  - En web, el aviso «Añade esta app a tu pantalla de inicio» ya no sale durante el onboarding (tapaba el «Continuar»).

## 2026-11-25 00:14 — Pantallas de evento: nada tapado arriba y repaso de accesibilidad

- **iOS: Material, Comida y el visor web de Comida ya no salen cortados arriba.** El stack del evento pone `headerTransparent` en iOS (lo necesitan las pantallas con hero propio), y estas tres usan la barra de color con título sin reservar su altura: el título de cada página de Material quedaba debajo de la barra. La rama con título de `eventScreenOptions` fuerza `headerTransparent: false` en iOS. Su texto, además, sigue el tema (era `#1a1a1a` fijo: invisible en modo oscuro).
- **iOS: el hub del evento abierto desde «Más» o «Eventos pasados»** reserva la altura de la cabecera transparente (`useHeaderHeight`): el logo y la campana quedaban bajo la barra.
- **Los botones flotantes del evento (Compartiendo + Ajustes) ya no tapan la ✕ de la Evaluación** ni el «abrir fuera» del visor web: los layouts usan `EVENT_ACTION_SLUGS` (`utils/eventRoutes.ts`) en vez de todas las sub-pantallas. El icono «abrir fuera» era blanco fijo (invisible en iOS claro).
- **Grupos: el «Atrás» del sistema sube un nivel** (grupo → categoría → Grupos) en vez de sacarte de la pantalla (`usePreventRemove`).
- **Apps:** decía «Para el Jubileo» en cualquier evento; la fila era un botón con otro botón dentro (HTML inválido en web, error en rojo); la última app quedaba bajo la barra de pestañas.
- **Contactos:** la caja de búsqueda es la de Grupos (`components/grupos/SearchBar`); el `SearchField` de heroui salía sin caja en web.
- **Eventos pasados:** la cabecera es la de «Más» (heredaba la barra gris `#78909C` en Android y web) y el final del scroll respeta la barra flotante.
- Hub: las tarjetas llevan un chevron (o «abrir fuera» si son un enlace) en vez de repetir su icono en pequeño; iconos de sección con `tintedGlyph`; campana de 44 pt con `PressableFeedback`.
- Accesibilidad (pasada con las skills de `.agents/skills`): días del `DateSelector` con nombre y estado elegido, acordeón de Profundiza con `expanded`, botones de mapa de Visitas con rol; el temblor/latido del último día del Horario se para con «reducir movimiento» y cuando la pantalla no está a la vista.
- Test guardarraíl: `__tests__/eventHeaderOverlap.test.ts`.

## 2026-11-22 09:16 — Onboarding: se puede saltar desde la bienvenida y la OTA ya no lo interrumpe

- **La OTA espera al onboarding.** Una actualización que quedaba lista con alguien a mitad del onboarding recargaba la app con el «un momentín» y le borraba lo elegido (perfil, localidad): volvía a la bienvenida. Ahora `OTAContext` admite retenciones (`holdAutoApply` / hook `useHoldOTAAutoApply`): el onboarding retiene en cuanto se pasa de la bienvenida, y al terminarlo o saltarlo la OTA pendiente se aplica (`trigger: 'released'` en `utils/otaAutoApply.ts`, aunque ya no esté «recién abierta»; el cortafuegos anti-bucle sigue). En la bienvenida no se retiene: no hay nada que perder. **Ojo:** el primer arranque tras instalar ejecuta el JS de la build de tienda, así que esto solo cubre ese caso a partir de la **próxima build nativa**.
- **«Ahora no, entrar directamente» en la bienvenida.** Hasta ahora solo había «Saltar» en perfil y localidad. Hace lo mismo: perfil `miembro`, localidad General, `onboardingCompleted: false`.
- **El banner «En solo 1 minuto» de Inicio se puede cerrar** con una ✕ y no vuelve (`homeProfileBannerClosed` en AsyncStorage). El perfil y la localidad se siguen cambiando desde Ajustes.
- Tests: `otaAutoApply` (retenido / `released`) y `otaContext` (retener y soltar).

## 2026-11-21 18:50 — Cantoral: bugs previos al fork MCM Cantoral

- **Sugerir una canción ya no obliga a todos a re-bajar el cantoral.** `SuggestSongModal` escribía `songs/updatedAt` (en ms, cuando el CI escribe segundos) tras guardar la solicitud: cada móvil bajaba `songs/data` entero. Fuera; test guardarraíl `songsUpdatedAtGuard`: ningún fichero de la app escribe esa marca.
- **`useFirebaseData` compara `updatedAt` como fecha, no como texto** (`utils/updatedAt.ts`): solo descarga si el remoto es **más nuevo**. Normaliza segundos, milisegundos (número o texto) e ISO; con un formato que no entiende vuelve a «distinto = nuevo». Afecta a todos los nodos `{ updatedAt, data }`.
- **Coro en vivo: cambiar de tono o de cejilla ya no deja sin letra a los oyentes.** El detalle publicaba `{filename, transpose, screen}` y el servicio reemplaza `current` entero: el oyente en pantalla completa dejaba de seguir y quien se unía después recibía la canción vacía (el de tono, además, perdía la cejilla). Ahora todo pasa por `choirCurrentForSong` con letra y metadatos.
- Textos del coro en vivo: dura **12 h y se alarga sola** si el líder sigue (decían 24 h), también en el comentario de `database.rules.json`.

## 2026-11-20 22:10 — Cada horario de un evento con su color

- Con varios horarios, cada uno lleva su color y al cambiar de segmento cambian el segmento activo y todos los acentos de la pantalla (día elegido, cabecera del día, horas). El primero es el color del evento; el resto, colores que lo complementan, calculados en **OKLCH** (`utils/colorHarmony.ts`): complementario con 2, complementario dividido con 3 (±150°), repartidos por la rueda con más. Al girar el tono se conserva la luminosidad percibida, así que no salen chillones. Congreso M+C: naranja · verde azulado · azul.
- `meta.color` (#RRGGBB) en un `horarioN` fija su color a mano; el panel tiene el campo (vacío = automático). El sondeo lee ahora `meta` entero (nombre y color).

## 2026-11-20 21:40 — El Horario de un evento usa el color del evento

- El Horario mezclaba cuatro colores sin relación con el evento: el día elegido en rojo MIC (fijo en `DateSelector`), la cabecera del día y las horas en un verde «progresivo» de la época del Jubileo, y el selector de horarios con el naranja del evento y texto negro. Ahora todo sale del `tintColor` del evento (design.md §2, territorio Evento) con `eventAccentColors` (`utils/tintInk.ts`): un relleno del tinte oscurecido lo justo para que el blanco se lea (4,5:1) en el selector y el día elegido; el texto del acento (horas) a 4,5:1 sobre la página, en claro y en oscuro; y la cabecera del día pasa de bloque macizo con sombra a fondo suave del tinte.
- `DateSelector` acepta `accentColor` (por defecto, el rojo de siempre); Materiales también lo usa con el color del evento.

## 2026-11-20 21:15 — Títulos de Apps, Profundiza y Grupos tapados + logo SVG por evento

- **Fix (iOS)**: el título de **Apps**, **Profundiza** y los dos detalles de **Grupos** (categoría y grupo) se pintaba debajo del header transparente nativo, pisado por la hora y la isla dinámica. Les faltaba `floatingHeaderInset` (Materiales, Contactos, Visitas, Horario y Reflexiones ya lo llevaban). Nuevo test guardarraíl `eventScreensHeroInset`: todo `<ScreenHero>` de una pantalla de evento tiene que llevarlo.
- **Logo SVG por evento**: `activities/<id>/_meta.heroSvg` (SVG como texto en Firebase) se pinta en el hub con `react-native-svg` (ya está en el binario). `currentColor` se pinta con la tinta del hero, así un mismo SVG se lee sobre cualquier color. Solo se admite SVG «seguro» (`utils/eventHeroSvg.ts`: sin script/image/use/style/href/on…=/data:, máx. 24 000 car.); si no se puede interpretar, sale el emblema de siempre. Prioridad: imagen subida (`heroImageUrl`) > SVG > `heroImage` del registry > estrellitas.
- El panel tiene el campo «Logo dibujado con código (SVG)» con vista previa y aviso si la app no lo aceptaría.
- Congreso M+C: logo de un amanecer abstracto («Despierta») ya cargado.

## 2026-11-20 20:30 — Arreglo del selector de horarios y logo por evento desde el panel

- **Fix**: el conmutador de horarios no se leía en iOS (solo asomaba una tira gris y la píldora): su `track` es `flex: 1` y dentro de una columna sin alto fijo colapsaba. Ahora va en una fila.
- **Logo del evento configurable**: `activities/<id>/_meta.heroImageUrl` (URL https, PNG/WebP/JPG) sustituye al emblema de estrellitas del hub, sin publicar app. Lo sube el panel desde los metadatos del evento (Firebase Storage, `eventLogos/<id>`). `mergeEventMeta` solo acepta `https://`; un valor inválido se ignora y queda el heroImage del registry o el emblema. SVG no: la `Image` de RN no lo pinta.

## 2026-11-20 18:40 — Varios horarios en un evento (Congreso M+C: Despierta y Pre-monitores)

- **Un evento puede tener varios horarios**: nodos `activities/<evento>/horario1`, `horario2`… (hasta 8), cada uno `{ updatedAt, data: [días], meta: { nombre }, hidden? }`. La pantalla de Horario los descubre sola (`hooks/useEventHorarios.ts`, `utils/eventHorarios.ts`), enseña un conmutador con los nombres y recuerda el último que eligió la persona. Un horario con `hidden: true` no sale. **Sin `horario1`, todo sigue como antes** (`horario` único: Jubileo, Visita del Papa).
- **Congreso M+C** pasa a ser un solo evento con tres horarios: Curso Despierta (vie 27 – dom 29), Pre-monitores 1 y Pre-monitores 2 (sáb 28 y dom 29). Cargados en Firebase desde el guión del congreso y las credenciales.
- **Se retira `congresomc26-premonis`** (evento duplicado, sin datos): la solución de los dos horarios es esta, no dos eventos activos a la vez.
- El panel MCM gestiona los horarios numerados desde Actividades (repo `mcmpanel`).
- Reglas de RTDB: sin cambios (`$section` ya es de lectura pública); el test de reglas cubre ahora `horarioN/{data,meta,updatedAt}`.

## 2026-11-20 18:05 — Congreso M+C: dos actividades, Curso Despierta (naranja) y Pre-monitores (azul)

- **`congresomc26` pasa a ser el Curso Despierta**: naranja `#F07C2B`, subtítulo «Curso Despierta: Despertando Evangelizadores», lema «Despertando evangelizadores» al pie del hub. Horario de viernes 27 a domingo 29.
- **Evento nuevo `congresomc26-premonis`** (`CONGRESO_PREMONIS`): azul `#2F80ED`, horario y plan propios del sábado 28 y domingo 29, datos en `activities/congresomc26-premonis/` (ya creado en Firebase). Las secciones se comparten por código (`seccionesCongreso`), los datos no.
- ~~⚠️ **Solo puede haber UN evento activo a la vez** (`activities/_meta.activeEventId` es un solo id y hay un solo hueco de tab). Activar uno deja el otro sin ningún acceso en la app. Pendiente de decidir cómo se muestran dos a la vez.

## 2026-11-20 17:50 — Congreso M+C (27–29 nov) registrado, listo para activar

- **Evento nuevo `congresomc26`** en el registry (`CONGRESO_MC`, `constants/events.ts`): azul `#2F80ED`, datos en `activities/congresomc26/` (ya creado en Firebase desde el panel), secciones Horario, Materiales, Profundiza, Grupos, Contactos y Apps. No lleva Evaluación todavía.
- **Todavía no se ve en ningún sitio.** Se destaca cuando el panel pone `activities/_meta.activeEventId = "congresomc26"` (Actividades → «Modo evento global»); hasta entonces ni tab, ni banner, ni botón, ni «Eventos pasados» (no está archivado). Para verlo, el perfil tiene que llevar `visitapapa` en `tabs` o `homeButtons` (como con la Visita del Papa).
- **El hueco `visitapapa` es ahora «el tab del evento en curso»**: su layout ya no tiene `visitapapa26` fijo, resuelve el `eventId` del evento activo. Si no, activar el Congreso habría abierto la Visita del Papa. La etiqueta del tab pasa a «Evento» y el botón de la Home toma el nombre y el color del evento activo (la Visita del Papa conserva «Visita Papa» y su amarillo).
- Al terminar el congreso: archivarlo desde el panel (`activities/congresomc26/_meta.status = archived`) o cambiar el evento activo.

## 2026-11-20 16:00 — Monitor solo de grupos que no pasan lista: ya no es monitor

- Quien tiene la relación de monitor pero **todas** sus relaciones vigentes cuelgan de grupos sin la casilla «entra en Pasar Lista» (adultos como Comser, Apoyo para el seguro, gente en formación, o el comodín «POR DEFINIR») deja de recibir el papel `monitor`: no ve fichas de chavales, grupos, listas ni asistencias, ni recibe los avisos de «pasa lista». Coordinación y acompañamiento no cambian. Lo decide el middleware (`computePrincipal`); la misma regla está en el plugin web.
- **Cambio en la app**: esas personas **conservan «Monitor/a»** (antes «Mis datos de monitor») **y el aviso del certificado de delitos sexuales**. `Me.monitorData` (opcional; un servidor viejo no lo manda) y `hasMonitorData()` en `utils/comunica/profiles.ts`. Solo `preview`.
- Ante la duda no se quita nada: sin ningún grupo marcado en la delegación, relación sin enlace a grupo, o solo la marca de la ficha.
- Decisión del propietario (20/11/2026). Detalle en `comunicaAreaPrivada:docs/comunica/PASAR-LISTA-COORDINACION.md` §2.

## 2026-11-20 12:00 — Contigo y el resto de la app: copy repasado con `unslop-ui`

- Solo textos: rayas, subtítulos que repetían el título (Recordatorios, calendario, notificaciones vacías), pistas que contaban cómo funciona por dentro («Se guarda solo», «avisos en tiempo real», «modal»), etiquetas encima de títulos que ya lo decían (bienvenida del onboarding, paneles del Laboratorio) y mayúsculas de título («Mi rato de oración», «Primera lectura»). Errores de carga de Comida, Panel y portal de Comunica con el mismo texto: «No se ha podido cargar. Revisa tu conexión.».
- Caracteres que hacían de icono en Contigo, ahora iconos: «Leer evangelio ›», «✓ Leído», las ✦ de la referencia de la lectura, de los agradecimientos y del día con los 3 momentos.
- Se quedan emojis, bromas, el tono cálido de Contigo, las lecturas y todo lo que viene de Firebase. Wordle no se toca.

## 2026-11-18 22:30 — Comunica: copy repasado con `unslop-ui`

- Solo textos (sin lógica ni estilos): explicaciones de cómo funciona por dentro, subtítulos que repetían el título o el botón, cadenas con «·» que unían dos frases y rellenos («ahora mismo», «automáticamente»). Las tres pantallas de pasar lista dicen igual lo pendiente: «Cambios sin guardar: solo están en tu móvil.». «Esta actividad ya no está disponible» queda sin la frase que adivinaba el motivo (detalle, enlace e inscripción).
- Fuera tres entradillas que narraban la pantalla: la portada de socio («Tu espacio personal. Elige una sección…»), el «Elige a quién quieres ver.» del selector de persona y el «Aquí están las actividades…» de inscripciones (queda «Para ver a cuáles puedes apuntarte, mira la sección Eventos»).
- Caracteres que hacían de icono, ahora `IconSymbol`: ‹ › del mes en el calendario, «✓» de «Ya lo tenemos» en Mis datos (prop nueva `hintIcon` en `FormField`) y «→» de «Revisarlo en Documentos» (`LockedRow`).
- Se quedan, por decisión del usuario: emojis, bromas, chips en mayúsculas del territorio y todo lo de dinero, inscripción y consentimiento. Textos que viven en `utils/comunica/*` (palabras del plugin) no se han tocado.

## 2026-11-18 21:40 — Cantoral: lo del domingo sale de la cabecera de Tu selección y copy más corto

- **Tu selección con canciones**: fuera la fila de chips «Lecturas del domingo / Cantos del domingo / Historial» (`PlaylistDesignTools`, borrado). Se comía una fila (dos con letra grande) encima de las canciones para algo que usa poca gente. Ahora: menú ⋯ → sección **«Domingo»** («Cantos para el domingo», con fecha y fiesta, y «Lecturas del domingo»); el historial sigue en «Mi coro» → «Ver lo cantado por el coro». Con el historial encendido, la cabecera solo enseña la leyenda de los puntos. Con la lista vacía, el botón del domingo sigue a la vista.
- **Copy del cantoral repasado con la skill `unslop-ui`** (solo textos, sin tocar lógica ni estilos): fuera exclamaciones en toasts, cadenas con «·», la etiqueta «FLOTANTE» y las pistas de la hoja de multimedia, descripciones que repetían el título de la opción y explicaciones de cómo funciona por dentro. El título del ⋯ en coro en vivo dice «Diriges sesión coro» / «Sigues sesión coro» (antes «Coro <id> · Maestro/Esclavo»). Se añaden `accessibilityLabel` en los botones de icono del banner del coro y las flechas de reordenar.

## 2026-11-17 19:55 — Comunica: un monitor ya no ve en su calendario las sesiones de los chavales

- El calendario (`GET /v1/profiles/:pid/calendar`, middleware) deja fuera las sesiones de los eventos que el perfil solo LLEVA (inscripción `organizer` o `equipo`), y la banda si eran de un curso con varias sesiones. Las familias siguen viendo sus sesiones con su asistencia. Era lo que ya hacía la web desde el 24/10.
- El nombre de una sesión llega sin « | 04/12/2026 17:30h» ni « · lista del 16/10» (middleware), y la fila del día ya no repite el evento cuando es el mismo que el título (`itemLine`: «17:30 · Asististe»).
- «Próximas actividades» de la portada lista solo los eventos abiertos a inscripción (`upcomingAgendaItems`), como la web: las sesiones están en el calendario.

## 2026-11-17 23:10 — Cantoral: «⋯» nativo en iOS y fotos con la IA en segundo plano

- **«⋯» del cantoral en iOS = menú del sistema** (`Stack.Toolbar.Menu`, UIMenu) con la lupa al lado. Con la hoja propia, Etiquetas, «Cómo ver las canciones» y «Sugerir una canción» abrían OTRA hoja mientras se quitaba la del menú, y iOS a veces no la presentaba nunca. El menú del sistema no es un Modal. Android y web siguen con la hoja.
- **Foto o enlace leídos con la IA en segundo plano**: el cantoral responde al momento con un trabajo y la app pregunta cada 3 s (`/api/app/job/<id>`). En el iPhone una petición se corta a los 60 s y leer una foto pasa a menudo del minuto, así que fallaba aunque el cantoral la leyera bien. Fotos a 2000 px. Necesita el admin del NAS actualizado.

## 2026-11-17 22:45 — Tu selección vacía más compacta y colores de «Tu año» que se leen

- **Tu selección vacía**: mensaje y botones juntos arriba, en vez de mensaje centrado y botones al fondo (media pantalla vacía y el último botón bajo la barra).
- **Tu año**: los cuadritos tenían el escalón de «un momento» casi igual que el vacío, así que un mes con 27 días se veía casi en blanco. Escalones nuevos (`recapLevels` en el tema de Contigo) y una leyenda «1 ▢▢▢ 3 momentos». «1 día», «1 frase» en singular.

## 2026-11-17 22:20 — Editor: tu cambio se ve al momento y la app se pone al día sola

- Al guardar, el cambio se aplica a la caché del catálogo del móvil y se ve ya en todas las pantallas (lista, canción, búsqueda), no solo en la canción. `patchCachedNode` y `revalidateNode` nuevos en `hooks/useFirebaseData.ts`, con aviso a todas las pantallas que pintan ese nodo.
- Durante 6 minutos tras guardar, se mira cada 20 s si el cantoral ya ha publicado (`songs/updatedAt`) y se baja el catálogo nuevo: sin cerrar y abrir la app. También tras canción nueva y ordenar.
- Fuera `utils/songOverrides.ts` (solo valía para la pantalla de la canción).

## 2026-11-17 21:55 — Editor: el título ya no se guarda con el número del fichero

- El catálogo trae el título con el número delante («03. Parenostre», lo pone el generador del cantoral). El editor lo tomaba como título y al guardar acababa en el `.cho` («03. 03. …» en la app y la canción fuera de su sitio). Ahora el editor lo quita (`stripSongNumber`) y el admin del cantoral también, por si acaso.
- La OTA de `preview` falló por el trinquete de duraciones a mano (`noLooseMotion`): un `duration: 7000` del aviso de error. Ahora es una constante con nombre.

## 2026-11-17 21:40 — Editor: las fotos del iPhone se mandan en JPEG

- «Nueva canción» → foto fallaba con vibración de error: el iPhone da las fotos en HEIC, que el cantoral no abre, y enteras pesan varios MB. Ahora se pasan siempre a JPEG y se reducen (lado largo 2400 px) antes de enviarlas (`expo-image-manipulator`, ya instalado). El aviso de error dura más para poder leer el porqué.

## 2026-11-17 23:40 — Editor de canciones: NAS puesto en marcha y todo en `main`

- El usuario ha configurado el NAS (`FIREBASE_URL`), `songs/editor/url` y los administradores. Se borra `docs/NAS_EDITOR_PUESTA_EN_MARCHA.md` (era de un solo uso); lo permanente sigue en `docs/funcionalidades/EDITOR_CANCIONES.md`.
- `batiburrillo` mergeado a `main` en `mcmapp` y en `mcmapp-cantoral`.

## 2026-11-17 23:20 — Editor: las opciones de foto se ven siempre

- En «Nueva canción», «Hacer una foto» y «Elegir fotos» salían solo si el cantoral contestaba y tenía la IA; sin eso no aparecían y parecía que no existían. Ahora se ven siempre y, si no se pueden usar, salen en gris diciendo por qué.

## 2026-11-17 23:00 — Editor: canción nueva desde un enlace de doceacordes, sin IA

- «Nueva canción» → **Desde un enlace** (o pegando la URL en «Pegar el texto»). Los de doceacordes (`doceacordes.es/cancion/<id>`) los convierte el cantoral con su conversor propio, sin IA. Endpoint nuevo `POST /api/app/song/fetch-url` en `mcmapp-cantoral`.

## 2026-11-17 22:30 — Aviso al enviar feedback y sugerencias de canción

- **Feedback de la app** (Inicio y Más): al enviar sale un aviso según el tipo — fallito, sugerencia o felicitación. Antes, desde Más no salía nada, y desde Inicio podía quedar oculto bajo la hoja que se cerraba.
- **Sugerir canción**: el «¡Sugerencia enviada!» sale cuando la hoja ya se ha ido (en iOS quedaba debajo).

## 2026-11-17 21:30 — Toasts deslizables, historial en el menú del coro, compartir arriba y «Tu año» por temporadas

- **Toasts**: se quitan deslizándolos a un lado o hacia abajo; mientras el dedo está encima no se van solos (`AppToastContext`).
- **Historial del coro** también en el «⋯» de Tu selección («Ver lo cantado por el coro»): con la lista vacía no había dónde encenderlo.
- **Compartir como imagen** también en la cabecera del evangelio del día.
- **Tu año en Contigo**: enlace discreto al final de Contigo el resto del año; tarjeta dorada animada arriba la semana antes de Adviento y sus dos primeras, y de la última de Adviento al 21 de enero. Se queda quieta tras tres visitas (`utils/contigoRecapSeason.ts`, `hooks/useRecapSeason.ts`, `components/contigo/RecapTeaser.tsx`).

## 2026-11-17 13:00 — Menús de opciones: scroll y hojas encadenadas en el móvil

- `ContextMenuSheet` (el «⋯» del cantoral y los menús de fila): con muchas opciones (administrador + coro + etiquetas) las últimas quedaban fuera de la hoja — no se veía «Ordenar canciones». Ahora la lista hace scroll.
- La opción que abre otra hoja (p. ej. «Sugerir una canción») espera 250 ms a que la hoja del menú termine de irse en iOS/Android; abrirla en el mismo instante hacía que no apareciera.

## 2026-11-17 12:10 — Editor de canciones: modo texto en colores y con avisos

- El modo **Texto** pinta el ChordPro en colores como el editor del admin del cantoral y marca lo que está mal: corchetes/llaves sin cerrar, estribillos/estrofas sin cerrar o cruzados, corchetes que no son acordes. Lista de avisos con su línea y contador en la pestaña. `utils/chordProLint.ts` (con tests), `components/song-editor/ChordProTextEditor.tsx`, tokens `ChordProColors`.

## 2026-11-17 10:30 — Editor de canciones: todo por el NAS, cola en el móvil, más metadatos y ordenar

- **La app ya no escribe en Firebase al editar**: todo va al admin del cantoral (NAS → commit y push → GitHub Actions → Firebase). Se quita la escritura directa en `songs/data` y la cola `songs/ediciones` desde el editor.
- **Si el NAS no contesta**, el cambio se guarda en el móvil (`@song_editor_outbox`) y se envía solo; aviso en el editor con «Enviar ahora».
- **Quien edita ve su cambio al momento** (`utils/songOverrides.ts`, 48 h, aplicado en `useRouteSong`).
- **Pantalla tras guardar** (`SavedPanel`): «Enviado al cantoral» o «Guardado en este móvil», con qué pasa y cuándo lo ven los demás (al volver a abrir la app).
- **Datos completos**: Spotify, Drive, otros enlaces y etiquetas, además de lo que ya había.
- **Ordenar canciones de una categoría** (Cantoral → ⋯ → Ordenar canciones, `SongReorderScreen`; `POST /api/app/category/reorder` en el cantoral).
- Puesta en marcha del NAS en `docs/NAS_EDITOR_PUESTA_EN_MARCHA.md` (temporal). Deuda anotada en el BACKLOG §2.D: que no dependa del NAS.

## 2026-11-17 06:39 — Arreglo: en iOS los botones de arriba del pañuelo quedaban bajo la cabecera

- **Causa**: la pantalla medía dónde empezaba (`measureInWindow`) solo al maquetarse. Al cerrar el tutorial la cabecera nativa volvía, la pantalla no se re-maquetaba y la medida se quedaba en 0: la pastilla de la etapa, «Decorar» y compartir salían debajo de la cabecera y de la hora.
- **Arreglo**: sin medir. En iOS la cabecera de `/panuelo` es transparente (`headerTransparent`) y la pantalla reserva `useHeaderHeight()`, igual que Fotos y la lista de canciones seleccionadas. De paso, el botón de atrás ya no dice «(tabs)» (`headerBackButtonDisplayMode: 'minimal'`).
- Sin probar en dispositivo desde aquí: hay que verlo en el iPhone con la OTA de `preview`.

## 2026-11-17 19:42 — Tu selección vacía: primero el coro; los cantos del domingo, en un botón

- Se quita la tarjeta «Este domingo» (`SundayPlanCard`) del vacío de Tu selección: estorbaba a lo que hace casi todo el mundo, traerse la playlist del coro. El vacío vuelve a ser el de antes, con **«Traer la playlist de <coro>» como botón principal**, y al final un botón discreto **«Cantos con las lecturas del domingo»** (`SundaySongsButton`) que abre la pantalla de los cantos del domingo.
- Esa pantalla gana **«Leer las lecturas»** (con la cita del evangelio) bajo la cabecera. El porqué de cada canto sale igual en todas partes (`candidateWhy`: «Por las lecturas: …»).
- La fila de Tu selección del cantoral vuelve a «Vacía · añade canciones desde el cantoral».

## 2026-11-17 19:25 — Metrónomo: puede seguir sonando con la hoja cerrada

- Al cerrar la hoja con el metrónomo sonando, pregunta **«¿Dejar el metrónomo sonando?»** (botón «Sí» grande, «No, pararlo» y «No volver a preguntar», que guarda la respuesta; se deshace en la hoja con «Volver a preguntar»).
- Sonando, sale una **píldora flotante** abajo a la izquierda en todo el cantoral (tempo, punto que late, ■ para parar); tocarla abre la hoja en el metrónomo (`?modo=metronomo`). Mientras suena, la pantalla no se apaga.
- El estado pasa de un hook de la hoja a `contexts/MetronomeContext.tsx`, montado en el layout del cantoral. Sin paquetes nuevos. Tests: `metronomeContext.test.tsx`.

## 2026-11-17 19:19 — Cantos para el domingo: dentro de Tu selección y según las lecturas

- **Dónde**: sale del cantoral (se quita la fila «Cantos para el domingo» y `SundaySongsRow`) y pasa a **Tu selección vacía** — lo primero al preparar una misa es vaciarla —. Tarjeta nueva «Este domingo» (`components/playlist/SundayPlanCard.tsx`): fecha, fiesta o tiempo con su color y ciclo, **Leer las lecturas** (la hoja de lecturas, solo lecturas y de ESE domingo) y los cantos propuestos momento a momento con su porqué. «Usar estos cantos» llena la selección (con Deshacer); tocar un canto o «Cambiar alguno u otro domingo» abre la pantalla completa de siempre. Con la lista llena, chip «Cantos del domingo» junto a «Lecturas del domingo». La fila de Tu selección en el cantoral dice «Vacía · cantos para este domingo». La tarjeta de Inicio (viernes a domingo) no cambia.
- **Cómo elige** (`utils/sundaySongs.ts`): ya no es solo «una de la categoría por rotación». Dentro de cada tramo litúrgico (fiesta > tiempo > neutra, igual que antes), van primero las canciones con **palabras en común con las lecturas** de ese domingo (`readingsAffinity`, en `utils/sundayMatch.ts`: sin IA, palabras raras del cantoral pesan más, evangelio y salmo más que las lecturas). El **salmo** se empareja con el salmo del día. La razón sale en la fila («Lecturas: pastor · ovejas»). Sin lecturas (sin red ni caché) se comporta como antes.
- `useSundaySongs` lee las lecturas con `useDailyReadings` (su caché de siempre). «Pasar a Tu selección» desde la pantalla completa vuelve a la Tu selección de debajo (`router.dismissTo`) en vez de apilar otra.
- Sin paquetes nuevos. Tests: `sundaySongs.test.ts` (lecturas), `sundayPlanCard.test.tsx` (nuevo).

## 2026-11-17 09:26 — Pañuelo: el pin de Carismochito

- Pieza nueva en el catálogo (`firebase-seed/panuelo.json`): **Carismochito**, el pin de esmalte de la mascota, troquelado con su silueta (talla mediana, `size: 1.5`, especial e intercambiable, `grant: all` como el resto en pruebas).
- Forma nueva `carismochito` en `constants/panueloGlyphs.ts`: el visor extruye la silueta del muñeco y le pone encima su cara (`piezas-3d/caras/carismochito.webp`). Visor regenerado (`npm run build:panuelo`).
- `piezas-3d/`: modelo `carismochito.glb` (esmalte duro con paredes de metal dorado, trasera rayada, pincho y mariposa) y su miniatura. Sale del dibujo vectorizado de la mascota: `_fuente/carismochito_tintas.py` hace el mapa de tintas y `generar.py` ahora sabe hacer pines troquelados (rastrea el contorno, lo triangula y lo extruye) y sacar el trazado de su forma (`--trazado`).
- Sin paquetes nuevos. Probado en navegador (visor y modelo); sin probar en móvil. La cara y el modelo se sirven por jsDelivr desde `main`.

## 2026-11-17 00:40 — Pañuelo: los pines, por detrás, son metal con su pincho

- Al darle la vuelta a un pin se veía el esmalte (o la foto) del revés. Ahora la trasera es metal liso del color del filo, con el pincho y su cierre (`buildPin` en `panuelo-3d/src/items.ts`). Vale para todos los pines.

## 2026-11-17 00:10 — Pañuelo: en pruebas, todas las piezas se dan solas

- Todas las piezas de `firebase-seed/panuelo.json` pasan a `grant: all`: se consiguen al abrir el pañuelo, sin códigos. Es provisional, para probar; el reparto real (por eventos u otra vía) está por decidir.

## 2026-11-16 23:55 — Pañuelo: el catálogo de pruebas son ya las piezas de verdad

- `firebase-seed/panuelo.json` (el catálogo que lleva la app) pasa a tener **solo piezas reales**: Estoy contigo Samuel, Chapa M+C (1.er año, grande), Pin M+C (3.er año, pequeño), Monitor OG (grande), JMJ Lisboa 2023 (pin rectangular), Jubileo 2025, Chapa OG, COM sonriente, las dos medallas y el **troncho**. Las piezas inventadas quedan en `constants/panueloEjemplo.json` para el tutorial y los tests.
- **Clase nueva `troncho`**: va por delante, sobre el nudo, en sitio fijo; no se arrastra ni se intercambia (`isFixed`, `PanueloViewerState.troncho`, `buildTroncho`).
- Chapas y pines aceptan `glb` («Verla de cerca» con el modelo de `piezas-3d/`) y los pines `image`; forma nueva `card` para pines rectangulares. La colección pinta la foto de la pieza.
- `piezas-3d/`: tres modelos nuevos (`mc-congreso-1`, `monitor-og`, `jmj-lisboa-2023`), `pin-mc` pasa a llamarse `mc-congreso-3`, y carpeta `caras/` con la cara plana de cada pieza.
- Sin paquetes nuevos. Probado en navegador (visor); sin probar en móvil. Las caras se sirven por jsDelivr desde `main`.

## 2026-11-16 23:20 — Pañuelo: modelos 3D de chapas, pin y troncho de verdad

- Carpeta nueva en la raíz, `piezas-3d/`: seis `.glb` hechos a partir de fotos (Estoy contigo Samuel, Pin M+C, Jubileo 2025, Chapa OG, COM sonriente y el troncho), sus miniaturas y la ficha de cada una en `piezas.json` (nombre, talla `pequena`/`mediana`/`grande`). Se generan con `piezas-3d/_fuente/generar.py`.
- **Todavía no se usan en la app**: no hay cambios de código. El troncho pedirá una clase nueva (va delante, encima del nudo, fijo y no intercambiable). Detalle en `piezas-3d/README.md`.

## 2026-11-16 21:45 — Contigo: compartir el evangelio como imagen, exportar lo tuyo y «Tu año»

- **Compartir como imagen** (enlace al final de las lecturas): tu subrayado del día —o el arranque del evangelio— en una tarjeta con cuatro estilos y dos formatos (historia y cuadrada). `utils/shareCard.ts`, `components/contigo/ShareCardSheet.tsx`. La imagen sale de `react-native-svg` (`toDataURL`), sin capturas ni paquetes nuevos.
- **Exportar** (icono en la cabecera de Guardados): frases subrayadas y revisiones del día a PDF o texto. `utils/contigoExport.ts`, `services/contigoExport.ts`, `components/contigo/ExportSheet.tsx`.
- **Tu año en Contigo** (pantalla nueva `/contigo/resumen`, enlace de una línea en la portada): cifras del año, meses con sus días y sus frases subrayadas, y tarjeta para compartir. `utils/contigoRecap.ts`.
- Sin paquetes nuevos. Sin probar en móvil. Detalle en `docs/funcionalidades/CONTIGO_COMPARTIR.md`.

## 2026-11-16 21:00 — Cantoral: editor de canciones para administradores (adiós al panel secreto)

- **Editor nuevo** (`/cancionero/editar`, `SongEditorScreen`): pestañas Acordes (pastillas que se tocan y **se arrastran** sobre la letra), Texto (ChordPro), Datos (título, autor, tono, cejilla, multimedia) y Vista (la hoja real). Entradas: «Editar canción» en el menú de la canción y «Nueva canción» en el «⋯» del cantoral.
- **Solo administradores de verdad**: `users/<uid>/isAdmin` (`useAdminStatus`). **Se elimina `SecretPanelModal` y la contraseña `coco`** del cantoral; los arreglos por pulsación larga pasan también a depender de `useAdminStatus`.
- **Guardado en dos destinos** (`services/songEditorService.ts`): Firebase al momento (`songs/data/...` + `updatedAt`) y el repo del cantoral a través del admin del NAS (`POST /api/app/song/save`, con el pase de Firebase del admin; sin secretos en la app). Si el NAS no contesta, a la cola `songs/ediciones` de siempre.
- **Canción nueva** por el NAS: de una foto (IA del cantoral), de texto pegado o en blanco.
- **Firebase**: nodo nuevo de configuración `songs/editor/url` (URL del admin del cantoral; se pone a mano en la consola).
- **`mcmapp-cantoral`** (rama `batiburrillo`): `/api/app/*` en `scripts/admin/server.py` y `apply_edition` extraído del script de sincronización.
- Sin paquetes nuevos. Sin probar en móvil ni contra el NAS real. Detalle en `docs/funcionalidades/EDITOR_CANCIONES.md`.

## 2026-11-16 20:15 — Playlist: lecturas del domingo con cantos que encajan, e historial de lo cantado por el coro

- **Dos chips en «Tu selección»** (`PlaylistDesignTools`, también con la lista vacía): «Lecturas del domingo» e «Historial».
- **Lecturas del domingo** (`SundayReadingsSheet`): las del próximo domingo (de `seccion_oracion/lecturas`, que el scraper trae con 30 días de adelanto), plegables para leerlas, y debajo los cantos del cantoral con palabras en común, con las palabras que coinciden y un «+» para añadirlos. Sin IA ni servidor: `utils/sundayMatch.ts` (sin tildes, sin palabras vacías, plural recortado, pesa más lo raro en el cantoral y el salmo/evangelio; hacen falta dos palabras en común).
- **Historial del coro** (se enciende y se apaga, se recuerda; solo con coro elegido): en cada fila de la playlist y del cantoral, ocho puntos (las últimas ocho semanas) y «×N» (veces este curso, desde el 1 de septiembre). `utils/choirHistory.ts`, `hooks/useChoirHistory.ts`, `components/playlist/SungDots.tsx`.
- **Firebase**: cada guardado en el coro apunta además `choirs/{id}/log/{AAAAMMDD}-{código} = { at, code, songs: [ficheros] }` (misma escritura multi-path de `upsertChoirPlaylist`; cabe en las reglas actuales de `/choirs/$choirId`). Las playlists anteriores al registro se cuentan leyendo su contenido una vez (caché en el móvil).
- Sin paquetes nuevos. Sin probar en móvil.

## 2026-11-16 19:40 — Cantoral: metrónomo en la hoja del afinador

- **Conmutador «Afinador · Metrónomo»** arriba de la hoja del afinador (`TunerScreen`). No tiene entrada propia en ningún menú: se usa menos. Al pasar al metrónomo se suelta el micrófono.
- **Metrónomo** (`components/tuner/MetronomePanel.tsx`): tempo 40–220 con −/+ (mantener repite) y «Marcar el tempo»; 1, 2, 3, 4 o 6 pulsos por compás con el primero acentuado; puntos que marcan el pulso. Tempo y compás se recuerdan.
- **Sonido sintetizado** (`services/metronome/engine.ts`, un «toc» de madera, sin ficheros de audio) con el `react-native-audio-api` del afinador, programado sobre el reloj del audio. Lógica pura y tests en `utils/metronome.ts` / `metronome.test.ts`.
- Sin paquetes nuevos (sale por OTA en la 2.5.1). Probado en web; sin oír en un móvil. Detalle en `docs/funcionalidades/AFINADOR.md`.

## 2026-11-16 19:21 — Pañuelo: intercambios de piezas (pantalla, servicio y reglas)

- Nueva hoja «Intercambiar» (Laboratorio Alpha): se ofrece una pieza con un código de 6 y su QR, la otra persona lo escribe o lo escanea, elige qué da (o lo regala) y se acepta. Cada móvil aplica su mitad: la pieza recibida queda cosida donde estaba la dada.
- Se pueden cambiar pulseras y chapas comunes; nunca medallas ni piezas únicas (`isTradeable`). Hace falta sesión y red en los dos móviles.
- Firebase: nodo nuevo `/panueloTrades/{code}`, escrito siempre con transacciones (`services/panueloTradeService.ts`). Sus reglas están en `database.rules.json` y **hay que pegarlas a mano en la consola** (`docs/desarrollo/FIREBASE_REGLAS.md` §8); hasta entonces la app avisa de que los intercambios no están activados.
- Recuperación si la app se cierra a mitad (`@panuelo_trade_pending`) y limpieza de los intercambios caducados al abrir el pañuelo (`@panuelo_trade_mine`).
- Fallo arreglado: recuperar una pieza que ya se había dado ya no la hace desaparecer al juntar el móvil con la nube (`mergePanuelo`).
- El escáner de QR lee `…/panuelo?intercambio=` y el enlace abre la hoja. Nueva analítica `panuelo_intercambio`. El tutorial pasa a la versión 4.
- **Sin probar con dos móviles** (lista en `docs/planes/PLAN_PANUELO_INTERCAMBIOS.md` §7).

## 2026-11-16 18:17 — Cantos para el domingo (cantoral + Inicio)

- Pantalla nueva `/cancionero/domingo`: la app propone una misa para el domingo (entrada, salmo, aleluya, ofertorio, santo, comunión, salida) según el día litúrgico. Cambiar, elegir otra o quitar cada momento; lo cambiado se recuerda por fecha en el dispositivo. Entrada: fila «Cantos para el domingo» bajo «Tu selección».
- «Pasar a Tu selección» reemplaza la selección con 10 s de Deshacer; «Subir a mi coro» abre directamente el paso de guardar de la hoja del coro.
- Reglas litúrgicas como filtros: sin Aleluya en Cuaresma ni Semana Santa (el momento pasa a «Aclamación»), sin canciones de otro tiempo o fiesta, sin repetir canción en una misma misa. Misma fecha, misma propuesta en todos los móviles (rotación determinista por semana). El tiempo de cada canción sale de sus etiquetas; `liturgicalTime` solo de respaldo.
- Día litúrgico completo (`utils/liturgicalDay.ts`): domingo N, ciclo A/B/C por año litúrgico (el JSON lo traía mal desde Adviento) y solemnidades fijas que caen en domingo (Todos los Santos, Inmaculada, Asunción…), añadidas al generador del calendario. El badge de Contigo comparte esa lógica.
- Tarjeta «Cantos para el domingo» en Inicio de viernes a domingo, con el id `cantos-domingo` en `homeButtons` del perfil (apagable por perfil; **hay que añadirlo en `/profileConfig` de Firebase y en el Panel para que salga**).
- Sin probar: iOS/Android nativo, y con el cantoral real (falta contar qué canciones llevan etiqueta de tiempo litúrgico, Fase 0 del plan).
- Doc: `docs/funcionalidades/CANTOS_DOMINGO.md`; plan `docs/planes/PLAN_CANTOS_DOMINGO.md` con fases 1-4 hechas (quedan 0, 5 y 6).

## 2026-11-15 22:20 — Comunica: coordinación recuerda a los monitores que pasen lista

- **Campana en la cabecera del Resumen de grupos** (solo coordinación): entra en modo de elegir grupos, con los de la última lista sin pasar ya marcados. Solo se pueden marcar grupos de su alcance y con monitores vinculados. Abajo, «Recordar a N grupos».
- **Hoja «Recordar que pasen lista»** (`RollReminderSheet`): tono Gracioso/Serio (se queda guardado en el móvil), un mensaje al azar de 100 (50 y 50, en `utils/comunica/rollReminders.ts`), «Otro al azar» y el texto editable a mano (120 caracteres, una línea). Lo que se ve es lo que llega.
- **Ruta nueva del middleware** `POST /v1/coordination/roll-reminders` (contrato: `RollReminderWrite` / `RollReminderResult`): manda un aviso `rollcall_due` a todos los móviles de los monitores de esos grupos, **sin mirar el interruptor «¿Has pasado lista?»**; al tocarlo abre la última sesión sin lista. Como mucho un aviso cada 10 minutos por grupo. La respuesta dice a cuántos monitores ha llegado («Aviso enviado a 5 de 7 monitores»).
- No va por la cola (hace falta conexión). Servidor falso incluido. Sin paquetes nuevos. Sin probar en móvil.

## 2026-11-15 11:01 — Pañuelo virtual: el tutorial, rediseñado como una introducción de Apple

- **Una sola acción principal, fija abajo**: «Continuar» y, al final, «Empezar» (≥ 50 pt, sobre el área segura). Fuera «Saltar», «Atrás» y «Siguiente»: se sale con la X de arriba y se vuelve atrás deslizando a la derecha (acción «Paso anterior» para el lector y chevron arriba a la izquierda solo desde el segundo paso).
- **Indicador de páginas** como `UIPageControl` (puntos, el de ahora alargado), ajustable por el lector («Paso 3 de 7»).
- **7 pasos en vez de 10**, sin perder información: Recolocar pasa a Decorarlo, Compartir a Tu colección, Mis pañuelos a Cambiar de etapa. Más aire: título grande, frase de entrada y filas con número o icono. `PANUELO_TUTORIAL_VERSION` pasa a 3: se vuelve a enseñar una vez.
- **Reparto ~45 % visor / ~55 % contenido** y paginado real que sigue al dedo; el visor no se desliza, cambia al asentarse la página. Con «reducir movimiento», «Continuar» salta sin animar. Háptico suave por página y de éxito al empezar.
- Datos del tutorial: nuevo `rows` (icono + título + descripción) junto a `steps`. No toca `types/panuelo.ts` ni el visor. Sin probar en móvil.

## 2026-11-15 10:46 — Pañuelo virtual: tutorial a pantalla completa, «?» en la cabecera y nuevo texto del cambio de pañuelo

- **Tutorial a pantalla completa y paso a paso**: se oculta la cabecera nativa mientras dura y lleva la suya con una X (44 pt, por debajo del notch). Diez pasos (Tu pañuelo, Las piezas, Verlas de cerca, Decorarlo, Recolocar, Canjear un código, Tu colección, Compartir, Cambiar de etapa, Mis pañuelos), con «cómo se hace» en pasos numerados. `PANUELO_TUTORIAL_VERSION` pasa a 2: se vuelve a enseñar una vez.
- **Cada paso ilustra lo que cuenta** con el MISMO visor (sin segundo WebView ni `Modal`): modo decorar con una pieza seleccionada, una medalla enfocada, una pieza que se presenta, la tela que pasa de verde a azul… (`usePanueloTutorialStage`; datos en `constants/panueloTutorial.ts`: `mode`, `select`, `focus`, `reveal`, `toColor`, `steps`). En el ejemplo no se toca nada de lo tuyo.
- **«?» en la cabecera nativa** (iOS `Stack.Toolbar`, Android y web `headerRight`), «Cómo funciona tu pañuelo». Fuera el botón de la esquina del visor.
- **Hoja de cambio de pañuelo**: «Mantener mis chapas y pines» («Siguen cosidas donde están.»), «Empezar de cero la nueva etapa» («Las conservas, pero quedan sin poner.») y el pie «En cualquier caso, tu pañuelo de ahora se guarda en Mis pañuelos.». Igual en «Tienes pañuelo nuevo».
- No toca `types/panuelo.ts`, `panueloGlyphs` ni `panueloPlacement`: no hay que regenerar el visor. Sin probar en móvil.

## 2026-11-15 09:11 — Pañuelo virtual: tutorial, «Recolocar», color desde Comunica y fuera los textos sueltos

- **Fuera los textos de explicación sueltos** (pedido del propietario): la pista y el aviso de sesión sobre/bajo el visor, la ayuda del canje, la de «Mis pañuelos», la frase de relleno de la hoja de cambio, «· solo para ver» y los subtítulos de los vacíos. Las ayudas de accesibilidad se quedan.
- **Tutorial por secciones** (`constants/panueloTutorial.ts`, datos fáciles de ampliar; `PanueloTutorial`): sale solo la primera vez (`@panuelo_tutorial_seen` con versión) y siempre desde el botón de información. El pañuelo de ejemplo es el propio visor con otro estado (un solo WebGL). Va antes que el canje por enlace, las piezas nuevas y el cambio de etapa.
- **Recolocar** (modo decorar): `autoArrange` reparte las piezas cosidas sin pisarse (las grandes primero, rotación 0), con confirmación.
- **El color viene de Comunica** (`hooks/usePanueloScarf.ts`, `usePanueloStage.ts`, `decideScarfStage`): `mcm.scarf` de la ficha de la propia persona (no la de una hija), leído solo al abrir el pañuelo con los servicios del área. Si da un color, no se elige a mano; si cambia, se abre la hoja «Tienes pañuelo nuevo» (recuerdo + confeti; «Luego» no cambia nada); la primera vez se asigna sin preguntar. Sin pañuelo de Comunica, todo como antes.
- No toca `types/panuelo.ts`, `panueloGlyphs` ni `panueloPlacement`: no hay que regenerar el visor por esto. Sin probar en móvil ni contra el Comunica real.

## 2026-11-15 01:40 — Pañuelo virtual: tela simulada, y girarlo ya no vuelve atrás

- **Simulación de tela** (`createClothSim` en `panuelo-3d/src/cloth.ts`): cada vértice de la malla es una partícula con inercia, unida a sus vecinas por hilos que no se estiran (Verlet + restricciones de distancia, ~4.400 partículas). Al girar el pañuelo o inclinar el móvil la tela se retrasa, ondea, hace pliegues y se asienta sola; las piezas cosidas van con ella (`offsetAt`). El cuello y el nudo están fijos y cada punto tiende a su sitio de reposo, que hace de «cuerpo». Cuando se asienta, el visor se duerme. Con «reducir movimiento», quieta.
- La tela es **lisa**: sin textura de trama.
- **Más firme, el cuello cede y el nudo se mueve** (11:30): su sitio tira más fuerte de cada punto y el aire la frena antes; el borde del cuello se deja llevar un poco más y, al girar, se queda un pelín atrás (`NECK_LAG`); el nudo sigue a la tela de las esquinas y las dos puntas cuelgan de él y se mecen con un péndulo firme (`withKnot`).
- **Tela con peso y piezas que pesan** (09:20): la tela acompaña el giro en vez de flotar (`CLOTH_LAG`, `CLOTH_DRAG`, malla más gruesa), y cada pieza cosida añade su peso donde está (`setLoads`, `ITEM_WEIGHT`): una medalla hunde un poco la tela, tarda más en volver y arrastra la de alrededor.
- **iOS**: en `/panuelo` se desactiva el gesto de «atrás» (`gestureEnabled: false`); girar el pañuelo de izquierda a derecha sacaba de la pantalla.

## 2026-11-15 01:35 — Pañuelo virtual: cambio de etapa con despedida, «Mis pañuelos» y filtro de la colección

- **Cambiar de pañuelo ya no es instantáneo.** Es un cambio de etapa: tocar otro color abre la hoja «¿Cambias de pañuelo?» con «Llevarme las piezas», «Empezar con el pañuelo limpio» (las descose todas; vuelven a la colección, no se pierden) y Cancelar. Al cambiar: el giro del visor, confeti del color del pañuelo nuevo (`CelebrationBurst`), háptico de celebración y anuncio para el lector de pantalla; con «reducir movimiento», sin confeti. Hoja en `PanueloStageSheet`.
- **Historial «Mis pañuelos».** Antes de cambiar se guarda el pañuelo de antes, solo si llevaba alguna pieza cosida. No es una imagen: `{ color, at, layout }`, y el visor lo vuelve a pintar. Se ve en el visor principal en solo lectura, con un banner «Estás viendo tu pañuelo rojo de 2026 · Volver». La entrada solo sale si hay algún recuerdo. Lógica pura en `utils/panuelo.ts` (`archivePanuelo`, `changeStage`, saneado y fusión que SUMA los recuerdos, tope de 12).
- **Firebase**: nodo nuevo `users/{uid}/panuelo/history/{at}` (un recuerdo por clave; ver `docs/contratos/PANUELO_CONTRATO.md` §2). `syncPanueloMemory` en `utils/authHelpers.ts`. Las reglas de `users/{uid}` ya lo cubren. `types/panuelo.ts` cambia: **hay que regenerar el visor** (`npm run build:panuelo`) antes de integrar.
- **Filtro en el cajón de la colección**: Todas · Puestas · Sin poner, con un vacío breve. Se recuerda mientras la pantalla está abierta.
- Tests nuevos en `panuelo.test.ts`, `usePanuelo.test.tsx` y `panueloScreen.test.tsx`; el de «cambiar de color desde el radio» ahora comprueba que abre la hoja. Sin probar en un móvil.

## 2026-11-15 00:40 — Pañuelo virtual: liso (sin rollo), cabecera de iOS, accesibilidad y bordados

- **El pañuelo ya no va enrollado** (`panuelo-3d/src/cloth.ts`): el cuello era un tubo con surcos que se veía arrugado. Ahora es lo que es de verdad: **un triángulo entero, atado**. Sin dobladillo ni banda arriba, y **una sola malla, sin corte**: la tela de la espalda sigue por los hombros (`sidePoint`) y se va recogiendo, con sus pliegues, hasta el nudo — nunca un cordel. Las puntas del nudo son tela plana en pico y las arrugas del triángulo bajan a menos de la mitad. Referencia: fotos del propietario (2026-11-15).
- **iOS: los botones de arriba quedaban bajo la cabecera y el notch.** La pantalla mide dónde empieza de verdad y baja lo que la cabecera tape (`useHeaderHeight` + `measureInWindow` en `app/panuelo.tsx`); con cabecera opaca no añade nada.
- **Accesibilidad de la pantalla**: el visor se describe al lector (color, etapa, cuántas piezas), todo lo que se hace tocando el 3D se puede hacer desde la colección —también mover una pieza, con acciones de accesibilidad—, se anuncian la pieza nueva, el modo decorar y los errores del canje; con letra grande la barra envuelve y el panel hace scroll; los colores llegan a 44 pt. Sin probar con VoiceOver/TalkBack reales.
- **Parches que se leen como bordado** (ribete de puntadas, fondo de sarga, dibujo en satén con relieve) y **cinta de gros-grain** con caída y un imperdible de verdad.
- **Móvil nuevo con sesión**: las piezas que ya estaban en la nube se presentaban otra vez como recién conseguidas (la de bienvenida se concedía antes de que contestara la nube). Arreglado en `hooks/usePanuelo.ts`.
- Tests nuevos: `usePanuelo.test.tsx` (42) y `panueloScreen.test.tsx` (21).

## 2026-11-14 23:32 — Pañuelo virtual: no gasta en reposo, más alto y piezas que no se pisan

- **Batería**: el vaivén en reposo pintaba a 60 fps sin parar. Ahora se mece unos 12 s, se va parando y el visor **se duerme** (deja de pedir fotogramas) hasta que alguien toca, inclina el móvil o llega una orden; mientras solo se mece pinta a la mitad de fotogramas. Al volver a la app se mece otro rato.
- **El triángulo es más alto** (`FLAP_HEIGHT` 1,75 → 2,25): en un móvil en vertical el pañuelo ocupaba un tercio de la pantalla y las piezas quedaban pequeñas y apretadas. Las colocaciones guardadas (`u`, `v`) siguen valiendo: son proporciones.
- **Hueco según el tamaño** (`itemReach`, `nextFreeSlot(taken, reach)`): una medalla o una pulsera piden más sitio que un pin, y una pieza grande ya no cae pegada al borde. `placeItem` acepta el catálogo para saberlo. Con el pañuelo lleno, se pisa antes el logo que otra pieza.
- **Las piezas se asientan sobre la tela**: al coser una, el visor palpa la tela a su alrededor, la inclina con ella y la levanta lo justo. Las pulseras y los parches grandes se hundían en los pliegues.
- **Pulseras con cuerpo**: cordón trenzado de sección ovalada en vez de una cinta plana.

## 2026-11-14 23:09 — Comunica: la entrada, rehecha (saludo antes de pulsar y transición de marca)

- **«Entra en Comunica» con cuenta de la app** (`AccountEntry`): la comprobación de fondo ya dice quién eres, así que la pantalla saluda antes de pulsar — avatar con el degradado, «Hola, David» y la delegación, la cuenta de la app con su sello y «Entrar en Comunica». Si el correo es de varias fichas, «Tu correo tiene N fichas» y «Elegir quién eres». «¿No eres tú?» con otro correo o el DNI, abajo.
- **La entrada** (`WelcomeLayer` + `welcome.ts`): un círculo con el degradado crece desde el botón, un anillo blanco se dibuja y cierra con su marca, sube «¡Hola, David!» con la delegación y la capa se abre ya sobre la portada. La capa vive en la puerta (`app/(tabs)/comunica/index.tsx`) para seguir viva cuando el acceso se cambia por la portada; la sesión se guarda cuando la capa avisa de que todo está tapado (con tope por si no avisa) y, como la pila se rehace al entrar, la capa recuerda por dónde iba. Con «Reducir movimiento», sin círculo ni trazo. Es la única pieza fuera de `comun/` con permiso para `BrandGradient` (transición, no bloque).
- **Formulario del código**: correo y DNI en un conmutador arriba (`SegmentedControl`), en vez de un enlace suelto.
- Sustituye a `WelcomeOverlay` (el check con «¡Hola!» sobre blanco).

## 2026-11-14 21:43 — Área privada nativa para todos y acceso nuevo («Entra en Comunica»)

- **La nativa es el área de todo el mundo**: `utils/comunica/router.ts` lee `global.comunicaNativa` ausente, `all` o el `alpha` que quedó en Firebase de las pruebas como **nativa para todos**. Vuelta atrás: `off` (la WebView, deprecada, para todos) o `solo-alpha` (solo el Laboratorio Alpha). Llega a todos con la próxima OTA de `production`, sin tocar el panel. Seed a `all`.
- **Acceso rehecho** (`components/comunica/acceso/`): con cuenta de la app, «Tienes la sesión iniciada con <correo>» y un botón, «Entrar en Comunica» (`AccountEntry`); la comprobación con el middleware sale sola al abrir (`checkAppAccount` en `services/comunica/appAccount.ts`) y al pulsar hay una entrada animada (`WelcomeOverlay`, sin animación con «Reducir movimiento»). Si el correo no está en Comunica, aviso y formulario vacío para otro; el código y el DNI siempre a mano (`CodeRequestForm`). Textos cortos; fuera la línea técnica (`validation · bad_app_token · 422`).
- **`bad_app_token`**: la app pide un pase nuevo a Firebase y repite una vez; en el middleware, las cuentas de Google Workspace ya entran (ver `comunicaMiddleware:docs/ACCESO-APP.md`).
- **La sesión no se pierde**: si el servidor cierra la sesión y la persona no había salido a propósito, se vuelve a entrar sola con la cuenta de la app; la OTA espera a que acabe un refresco en vuelo antes de recargar (`settleSession`); el middleware ya no revoca un refresco que se repite porque la app se recargó a mitad. Arreglada la carrera de «Salir» → la puerta entraba sola 46 ms después.
- **Pantalla del código**: «¿No te llega? Entra con el DNI» vuelve al acceso con el DNI abierto; por DNI dice a qué correo (tapado) se ha mandado.
- Tests: `__tests__/comunica/accessAccount.test.tsx` (nuevo), puerta y enrutador actualizados.

## 2026-11-13 12:40 — Pañuelo virtual en 3D (en el Laboratorio Alpha)

Funcionalidad nueva, escondida tras `global.panuelo` (ausente = `alpha`: solo con el Laboratorio Alpha encendido). Documentación: `docs/funcionalidades/PANUELO.md`; contrato: `docs/contratos/PANUELO_CONTRATO.md`; lo que queda: `docs/planes/PLAN_PANEL_PANUELO.md`.

- **Pantalla nueva** `/panuelo` («Tu pañuelo»): el pañuelo en 3D en sus cuatro colores, con las piezas que se van consiguiendo. Se gira con el dedo, se acerca con dos y se mueve inclinando el móvil. Tocar una pieza la saca del pañuelo para verla de cerca, con su ficha. Modo «Decorar» para mover, girar y quitar piezas. Canje por código, foto para compartir. Entrada: panel «Pañuelo virtual» del Laboratorio Alpha.
- **Seis clases de pieza** —chapa, pin esmaltado, cinta, parche bordado, medalla y pulsera de hilo— que se **dibujan a partir de datos** del catálogo (colores, forma, texto): una pieza nueva es JSON, no una imagen ni una versión de la app.
- **Visor 3D propio** (`panuelo-3d/`, three.js) dentro de un WebView / iframe: sale por OTA y funciona sin red. El pañuelo no es un modelo, se calcula. **Artefacto commiteado**: `panuelo-3d/generated/viewer.bundle.json`, que se regenera con `npm run build:panuelo` (script nuevo). Guardarraíl: `__tests__/panueloViewerBundle.test.ts` reconstruye el bundle y lo compara.
- **Dependencias nuevas, solo de build**: `three` y `@types/three` en `devDependencies`. No entran en el bundle de Metro ni llevan código nativo.
- **Firebase**: nodo nuevo `/panuelo` (catálogo, lectura pública, lo escribe el panel; regla añadida a `database.rules.json`, **sin desplegar**) y `users/{uid}/panuelo` (lo de cada persona; lo cubre la regla de `users/$uid`). Seed: `firebase-seed/panuelo.json`, que es también el catálogo que se usa mientras no haya uno remoto. `global.panuelo` añadido al seed de perfiles y al contrato (`PANEL_PERFILES.md` §1.10-bis).
- **Intercambios**: puesta la base, sin interfaz. `utils/panueloTrade.ts` tiene las reglas de un intercambio cara a cara con código (abrir, contestar, aceptar, aplicar) y el estado apunta lo que se da (`gone`) para que juntar el móvil con la nube no lo resucite.
- **Analítica**: `panuelo_abierto` y `panuelo_pieza_conseguida`.
- Tokens nuevos: `PanueloColors` (tela, tinta de la serigrafía y metales) en `constants/colors.ts`.
- **Sin probar en móvil**: se ha probado en navegador (el visor y la pantalla entera en web). Lista de lo que hay que mirar en un dispositivo, en el plan (Fase 3).

## 2026-11-08 18:39 — Arreglo: deslizar el calendario o el vídeo flotante cerraba la app

- **Causa**: `rubberBand`/`rubberBandClamp` (`utils/gesturePhysics.ts`) tenían `factor = RUBBER_BAND` como valor por defecto. El plugin de worklets mete las constantes de fuera en el cuerpo de la función, y el valor por defecto se evalúa antes: en el hilo de UI `RUBBER_BAND` no existía → `ReferenceError` → crash al arrastrar. Afectaba al calendario mensual, al reproductor flotante y al detalle de canción al tirar más allá de la primera/última. En Jest no se veía (allí el worklet corre como JS normal).
- **Arreglo**: sin valores por defecto en los parámetros (`factor ?? RUBBER_BAND` dentro del cuerpo).
- **Guardarraíl**: `__tests__/workletClosures.test.ts` compila cada fichero con worklets con el preset de Expo y falla si alguno usa una variable de fuera en un valor por defecto.

## 2026-11-08 17:25 — Gestos que se descubren solos: pistas de las primeras veces y acciones que se «arman»

- **Pistas de gesto (`hooks/useGestureHint.ts`)**: un gesto escondido no se descubre solo. Las 3 primeras veces (una por sesión como mucho) se DEMUESTRA el gesto sobre el contenido real, y en cuanto el usuario lo usa no vuelve a salir. Recuento en AsyncStorage (`gestureHint:<clave>`). Si el usuario toca durante la demo, su dedo manda.
  - **Detalle de canción en una lista** (tu selección, una categoría): al entrar, la letra se aparta un poco hacia la canción siguiente, asoma la pastilla «Siguiente · Título» y vuelve. Con «reducir movimiento», la letra no se mueve: solo aparece la pastilla un par de segundos. Clave `cantoral.swipeSong`.
  - **Lista de canciones**: la primera canción sin seleccionar se entreabre sola y enseña su «Añadir» verde, y se cierra (sin añadir nada). No en web (allí hay botón) ni con «reducir movimiento». Clave `cantoral.swipeAdd`.
- **Pastillas «Anterior / Siguiente» (`components/SongSwipePeek.tsx`)**: al arrastrar la letra, asoma por el borde a qué canción se va. Van enlazadas al arrastre (sin animación propia) y, al pasar el umbral en el que soltar ya cambia de canción, se «arman»: crecen un poco, la flecha toma el color de acción y suena un tic.
- **Filas deslizables «armadas»** (cantoral, playlist, notificaciones): al cruzar el punto en el que soltar ya ejecuta la acción, el icono da un pequeño salto y suena un tic (patrón de Mail en iOS). `SwipeActionContent` gana `armAt`/`onArm`.

## 2026-11-08 14:56 — Gestos que siguen al dedo (skill `gestures` de Emil Kowalski)

- **Skill instalada**: `gestures` (`emilkowalski/skills`) en `.agents/skills/gestures`, registrada en `skills-lock.json`.
- **Nuevo `utils/gesturePhysics.ts`**: `rubberBand`/`rubberBandClamp` (resistencia elástica pasado un tope, en vez de un tope seco), `shouldCommitGesture` (al soltar se compromete por distancia **o** velocidad, y no si se suelta volviendo atrás) y `toCoreSpring` (los muelles de token `springs.*` traducidos para `Animated.spring` de core). Tests en `__tests__/gesturePhysics.test.ts`.
- **Detalle de canción — swipe entre canciones**: la letra ahora **sigue al dedo** mientras se arrastra (antes no se movía hasta soltar). Basta distancia (80 px) **o** velocidad (500 px/s): antes hacían falta las dos, y un flick corto o un arrastre lento no cambiaban de canción. En la primera/última canción la letra cede elástica. La salida hereda la velocidad del flick. Pasa de `PanGestureHandler` (API vieja) a `Gesture.Pan()`.
- **BottomSheet (todas las hojas)**: el fondo oscuro se aclara a la par que se arrastra la hoja hacia abajo (valor derivado del arrastre, no animación aparte). Cerrar de un flick hereda la velocidad del dedo (muelle sin rebote) en vez de frenar y arrancar una curva fija. Soltar subiendo con decisión anula el cierre. El muelle de vuelta pasa a `springs.snap`.
- **Calendario mensual**: el mes sale con un muelle sembrado con la velocidad del flick y el nuevo entra heredándola; tope elástico; háptica en el instante del commit. Fuera el muelle a mano y las dos duraciones a mano.
- **Reproductor flotante (PiP)**: ya no se puede sacar de pantalla; pasado el borde cede elástico y al soltar vuelve dentro con muelle.
- Trinquete `noLooseMotion`: acepta `Animated.spring` con `toCoreSpring(springs.…)`; topes bajados a 3 muelles y 50 duraciones.

## 2026-11-08 12:45 — Push: sin red ya no se reporta como error

- Sentry recogía `Error encountered while fetching Expo token: … UnknownHostException: Unable to resolve host "exp.host"`: el móvil abría la app sin conexión y `getExpoPushTokenAsync` no llegaba al servidor de Expo. No es un fallo: el registro se reintenta solo al volver la app al primer plano.
- Nuevo `utils/networkErrors.ts` (`isOfflineError`, puro y con test): reconoce los mensajes de «sin red» de Android, iOS, React Native y Firebase, también dentro de `error.cause`. `registerAndSaveToken` lo usa para dejar esos casos en `logger.debug` y seguir mandando a Sentry el resto.

## 2026-11-08 09:00 — Login de Android: el `INTERNAL_ERROR` (8) cuenta como fallo de configuración

- Sentry recogió en la 2.5.1 (Pixel 8, canal `preview`) un `AuthError: No se pudo iniciar sesión` cuya causa era `INTERNAL_ERROR`, el código 8 de Google Play Services. `utils/authErrors.ts` no lo conocía y lo daba por «desconocido».
- Ahora `8` e `INTERNAL_ERROR` van a `MISCONFIGURED`, como el `DEVELOPER_ERROR` (10): mismo mensaje y mismo arreglo, dar de alta las huellas SHA-1 en Firebase (`docs/funcionalidades/LOGIN.md` §4). El código no arregla el login: lo que falta es esa configuración.

## 2026-11-07 18:00 — «Actualizar en la tienda» llevaba a una ficha que no existe en iOS

- `utils/storeLinks.ts` abría `apps.apple.com/app/id6745557177`, un id que no existe en la App Store. Al subir la versión mínima a 2.5.1, el botón de la pantalla de actualizar decía «no disponible en tu país». El id bueno es **6753905393** (el `ascAppId` de `eas.json`, comprobado contra la API de búsqueda de Apple: «MCM App», `com.familiaconsolacion.mcmapp`, 2.5.1).
- El id roto venía de abril de 2026. Las versiones viejas también lo llevan: la 2.0.0 en `MaintenanceScreen` y la 2.5.0 en `storeLinks`. Para ellas hay ramas de parche con una OTA en su propio `runtimeVersion` (ver `docs/desarrollo/OTA.md`, «OTA a una versión vieja»).
- Las dos ramas de parche llevan además un cartel «Hay una versión nueva» en Inicio (`components/StoreUpdateBanner.tsx`, solo en esas ramas). Lleva a la tienda, se puede cerrar y vuelve a salir a los 3 días. Publicadas el 2026-11-07 con Actions → OTA Production sobre cada rama. Plan: versión mínima en 2.0.0 (nadie bloqueado) y subirla a 2.5.1 en una semana y pico para los rezagados.
- Guardarraíl en `__tests__/storeLinks.test.ts`: el id del enlace tiene que ser el `ascAppId` de `eas.json`, y el id viejo no puede volver a aparecer.

## 2026-11-07 17:05 — Comunica: marca menor «Otras patologías» (TEA, TDAH…)

- **Antes**: solo había una marca de salud, «Alergia o tratamiento». Un chaval con solo «otras patologías» (TEA, TDAH…) no llevaba ninguna, y la ficha enseñaba el texto de alergias/intolerancias pero no el de los tratamientos ni el de las patologías.
- **Contrato**: `badges.healthOther` (opcional) = tiene enfermedades u «otras patologías» (`HEALTH_KINDS_OTHER`). `badges.healthNote` pasa a significar alergias, intolerancias o tratamiento (`HEALTH_KINDS_MAIN`). Pueden ir las dos a la vez. **El servidor real (`mcm-comunica-api`) tiene que mandar `healthOther`**; mientras no lo haga, la app no pinta la marca menor. Detalle en `docs/contratos/COMUNICA_API.md`.
- **App**: pastilla menor «Otras patologías» (más pequeña, en tono celeste, no de aviso) en listas de grupo, sueltos, índice de grupos y Pasar Lista (icono pequeño), con el mismo gesto que la principal: abre la hoja de salud. Sin decir cuál, tampoco al lector de pantalla.
- **Ficha del participante («Lo imprescindible»)**: ahora también enseña el **tratamiento** con su texto y las **otras patologías** con su texto (aviso menor).
- **Servidor falso**: calcula las dos marcas desde la ficha de salud (`utils/comunica/health.ts`) e incluye un caso «TEA y TDAH».

## 2026-11-07 16:55 — Letra grande del sistema en toda la app (segunda tanda) y hoja de canción igual en iOS y Android

Sigue a la entrada de las 14:33. **Con la letra del sistema normal no cambia nada** (salvo la hoja de canción en iOS para quien ya tiene la letra agrandada, ver abajo).

- **Nuevo `components/ui/ScrollWhenLarge.tsx`**: una columna fija y centrada pasa a hacer scroll solo con letra grande (sale del onboarding, que ahora la importa). Se usa en:
  - **«Hay una versión nueva»** (`UpdateRequiredScreen`): sin la escena de 240 px y con scroll. Antes los botones (lo único que se puede tocar ahí) se salían de la pantalla.
  - **Mantenimiento** (`MaintenanceScreen`): el texto del Panel se puede leer entero.
- **Menú de opciones de la canción** (`SongControls`): con letra grande hace scroll dentro de la altura que queda; las opciones de arriba se salían por arriba.
- **Tamaño de letra de la app × escala del sistema**: `appScaledTextCap()` (`hooks/useLargeText.ts`) pone techo al sistema para que el total ronde ×2 y no llegue a ×4. Se aplica en Inicio. Además, `lineHeight` de la notificación de Inicio ya escala con el tamaño de la app; las líneas se montaban desde ×1.4.
- **Inicio**, con letra grande:
  - Accesos rápidos en filas de 3 (antes «Canto/ral» partido).
  - Recuadro de fecha del evento con techo ×1.3.
  - El título del evento, el del evento activo, la notificación y el aviso «Evalúa la actividad» pasan a varias líneas (este último con el botón debajo y sin icono).
- **Más títulos sin cortar con letra grande**: canciones del cantoral (`SongListItem`), categorías, tarjetas de Más, notificaciones (con la hora debajo del título), eventos del calendario (con la etiqueta del calendario debajo).
- **`SegmentedControl`**: con letra grande, etiqueta en dos líneas y sin icono («Sin leer (N)» perdía el número).
- **`AppPrimaryButton`**: la etiqueta encoge y se centra si parte en dos líneas; antes se salía por la derecha.
- **Calendario**: con letra grande, «Volver a hoy» baja de fila y el mes deja de exigir 180 px. El número del día lleva techo ×1.3.
- **Contigo**: las emociones de Oración envuelven si no caben. Las casillas de hábitos admiten dos líneas. La fecha de la cabecera de Revisión lleva techo de cromo.
- **Techo ×1.3 o ×1.5** en controles de tamaño fijo: velocidades y nivel de la pantalla completa de la canción, emoji de las categorías y título de `ScreenHero` (×1.5).
- **Hoja de canción** (`utils/songDocument.ts`, `useSongProcessor`): la escala de letra del sistema la aplica la hoja en su CSS (`html { font-size: N% }`, acotada a 80–200 %) en iOS y Android, y los dos WebViews de la canción van con `textZoom={100}`.
  - Antes solo Android la respetaba, vía el `textZoom` por defecto del WebView.
  - Ahora iOS también la sigue: quien tenga la letra de iOS agrandada verá la hoja más grande.
  - En web no se aplica, y al 100 % la hoja queda igual que antes.
  - Cierra la decisión pendiente `android-webview-textzoom` de `TODO.md`.
- **Pasarela de pago de Comunica** (`CardGatewaySheet`): `textZoom={100}`. El formulario del banco se descolocaba al 200 % en Android.
- Las lecturas de Contigo se quedan como están: son texto de lectura, hacen scroll y no se rompen.
- Tests: `__tests__/largeText.test.tsx` amplía con el techo combinado y con la escala en el CSS de la hoja.

## 2026-11-07 14:33 — Letra grande del sistema: cabecera de Inicio y onboarding

Para quien tiene el zoom de letra alto (gente mayor, sobre todo en Android). **Con la letra normal no cambia nada.**

- **Nuevo `hooks/useLargeText.ts`**: `useLargeText()` es `true` desde ×1.2 de escala de letra del sistema (`LARGE_TEXT_FONT_SCALE`). La normal y la «grande» de Android (1.15) quedan igual; cambia desde «muy grande» (Android 1.3, iOS XXL). También exporta `CHROME_MAX_FONT_SCALE` = 1.3, el techo para texto que vive en una barra de altura fija (el mínimo que permite `design.md` §4).
- **Cabecera de Inicio** (`components/home/HomeBrand.tsx`): «MCM App» (28 pt) lleva `maxFontSizeMultiplier` 1.3. Con la letra al ×2 se iba a 56 pt y no cabía en la barra nativa.
- **Onboarding** (`app/onboarding.tsx`), solo con letra grande:
  - En perfil y localidad, el título y el subtítulo pasan a estar DENTRO de la lista y se van con el scroll (`StepHero`), y se quita el icono de 56 px. Antes ese bloque fijo se comía la pantalla y no se veían las opciones.
  - Las descripciones de perfil y localidad ya no se cortan a 3/2 líneas.
  - Bienvenida y login pasan a hacer scroll (`ScrollWhenLarge`) y quitan el logo; el final quita el icono.
  - Los textos de los botones fijos («Continuar», «Saltar», «Atrás», «Entrar sin iniciar sesión») llevan el techo ×1.3.
- Tests: `__tests__/largeText.test.tsx` (corte y techo de la cabecera) y `__tests__/onboardingLargeText.test.tsx` (título fijo con letra normal, dentro de la lista con letra grande).

## 2026-11-07 11:34 — Comunica: lo atascado se reintenta solo, el refresco de sesión se repite y las caídas llegan a Sentry

Segunda parte de la revisión del 7/11/2026, pensando en el área nativa abierta a todos:

- **Una escritura atascada se sigue intentando SOLA** (`services/comunica/outbox.ts`): tras los 5 fallos seguidos con el servidor caído sigue saliendo como atascada (con «Reintentar» y «Descartar»), pero se vuelve a intentar cada 5 min (`STUCK_RETRY_MS`) y cada vez que la app despierta (primer plano, vuelve la red, se abre una pantalla), con el mismo `clientId`. Antes esperaba a que alguien tocara «Reintentar» y una lista podía quedarse días en el móvil. Sentry recibe UN aviso por lista atascada, no uno por reintento. Lo atascado guardado por versiones anteriores sigue esperando a «Reintentar».
- **Renovar la sesión se repite UNA vez** si falla por red o plazo (`services/comunica/session.ts`, `REFRESH_RETRY_MS` = 2 s). El servidor puede haber cambiado ya el token con la respuesta perdida; repetirlo enseguida cae dentro de su margen (2 min) y no saca a nadie. Un 401 sigue cerrando la sesión al momento, y ahora avisa a Sentry.
- **Las caídas del servidor llegan a Sentry** (`client.ts`): un 5xx o un plazo agotado avisan, uno por tipo cada 10 min y móvil, con la ruta sin ids (`/v1/people/:id/photo`). Antes la caída del 6/11 era invisible desde la app.
- **La portada de familia ya no se queda en blanco** si `/v1/me` falla sin nada guardado: sale «Comunica no responde ahora mismo» con «Reintentar» (`MemberHome`).
- Tests: `outbox.test.ts` (reintento lento, al despertar, un solo aviso, lo viejo sigue manual), `session.test.ts` (refresco repetido una vez, no insiste más, el 401 no se repite), `client.test.ts` (avisos a Sentry con freno y sin ids), `familyScreens.test.tsx` (portada sin `/v1/me`).

## 2026-11-07 10:55 — Comunica: plazo a cada petición, menos reintentos y «Comunica no responde» en vez de «Sin conexión»

Tras la caída del middleware de la noche del 6/11 (`comunicaMiddleware:docs/APRENDIZAJES-MIDDLEWARE.md`), revisión del cliente:

- **Cada petición tiene plazo** (`services/comunica/client.ts`): 20 s las lecturas, 30 s las escrituras y 90 s las subidas de foto o documento. Antes no había ninguno: una petición colgada dejaba la pantalla en el esqueleto para siempre y, si era una escritura, paraba la cola de guardado hasta reiniciar la app. Lo cortado sale como `network` con `reason: 'timeout'` y se reintenta como un corte de red (las escrituras, con el mismo `clientId`: el servidor no las duplica).
- **Un 503/5xx del servidor ya no se repite al momento**: lo reintenta la caché de consultas con espera (1 s, 2 s). Con el servidor caído, cada pantalla hacía 6 peticiones por consulta (2 del cliente × 3 de la caché); ahora 3. El reintento inmediato se queda solo para los cortes de red del móvil.
- **Si falla el servidor, se dice así** (`AreaState`): «Comunica no responde ahora mismo. No es tu conexión…» (sin datos guardados) y «Comunica no responde ahora mismo: estás viendo lo guardado en el móvil» (con datos). Antes decía «Sin conexión» y la gente miraba su wifi y le daba a «Reintentar» sin parar. La falta de cobertura sigue diciendo lo de siempre.
- Tests: `client.test.ts` (plazo de lectura, de escritura y de un cuerpo que no acaba; 503 sin repetir; corte de red repetido una vez).

## 2026-11-06 22:48 — Comunica: las fotos de las fichas salían como iniciales trabajando con otra delegación

- **Bug:** `photoSource` (`services/comunica/client.ts`) pedía la foto sin `X-Comunica-Delegation`. El servidor miraba entonces la delegación de TU ficha, y quien trabaja con otra (coordina Burriana siendo de Castellón) recibía 403 en cada foto (visto en los registros de producción: la ficha daba 200 y su foto 403). Ahora la foto de alguien del equipo (`/v1/people/:id/photo`) lleva la delegación de trabajo, como su ficha; la de un perfil propio (`/v1/profiles/…`) sigue sin ella. Test en `client.test.ts`.
- En el middleware, el mismo día: pool de conexiones a la base (saltaba `ER_USER_LIMIT_REACHED`, el tope de 5 del usuario de lectura del CRM) y limpieza nocturna (`comunicaMiddleware:docs/APRENDIZAJES-MIDDLEWARE.md`).

## 2026-11-06 20:25 — Comunica: guardar una lista ya no espera al CRM (cola del servidor)

- **Guardar una lista (grupo, evento o monitores), un aviso, el pañuelo, poner grupo o «mis datos de monitor» contesta en 2,5 s como mucho.** Si el CRM tarda más, el middleware dice «la tengo» (`202 queued`) y la sube él a su ritmo (`comunicaMiddleware:docs/COLA.md`). Antes el móvil se quedaba en «Guardando…» todo lo que tardara el CRM (decenas de llamadas seguidas por lista).
- **Estado nuevo en la cola del móvil, `queued`** (`services/comunica/outbox.ts`): «Recibida en Comunica · Comunica ya la tiene y la está guardando. Puedes salir: no hace falta esperar.» No gasta intentos ni cuenta como «guardada solo en el móvil» (ni para el aviso de «listas sin subir» ni para el de salir de la cuenta). Se pregunta por ella mandando lo mismo con el mismo `clientId` (3 s, 6 s… hasta 1 min, y al abrir una pantalla o volver la app); cuando el servidor da el resultado, sigue como siempre (`applied`, `onApplied`, la lista releída).
- **El cliente** (`services/comunica/client.ts`) manda `X-Comunica-Queue: 1` en las escrituras (sin ella, el servidor espera como antes: las apps viejas no notan nada) y convierte el 202 en el código `queued`.
- Tests: `outbox.test.ts` (queued, sondeo, sobrevive a cerrar la app), `client.test.ts` (cabecera y 202), `outboxReminder.test.ts`.

## 2026-11-06 18:30 — Comunica (familias): barra «Viendo a» fija, «Ver su ficha» sin cambiar de perfil y dos familias de prueba más

- **«Viendo a · Lucía ▾» va FIJA arriba**, fuera del scroll (`AreaScreen` con la prop `profileBar`, que sustituye al `ActiveProfileBar` suelto de cada pantalla de familia): al bajar, se sigue viendo a quién se está viendo. Solo sale si hay hijos. Debajo de lo del equipo (`MemberHome embedded`) sigue en línea.
- **«Ver su ficha» ya no cambia a quién se ve**: abre `/comunica/datos/<pid>` directamente. Antes hacía `setActive(hijo)` y al volver la portada pasaba a ser la del hijo. Para apuntarle o ver sus documentos se elige en «Viendo a» (el texto del saludo lo dice).
- **El saludo («Hola, …») ya no se puede cerrar** (sin ×); ya no se guarda nada en el cajón `home` para esto (`useGreetingHidden` queda en el código, sin uso en la portada).
- **«Tu cuenta» deja de salir al final de la portada de familia**: es el mismo botón de la cabecera.
- **Textos**: «Sus datos personales…» viendo a un hijo (antes «Tus…»); «Avisos en este móvil» ya no habla de «pasar lista» a una cuenta sin papel de equipo; «Necesidades especiales» no repite su título en el formulario de inscripción.
- **Servidor falso**: `familia-pareja@ejemplo.org` (comparte a Lucía con `familia@…` y tiene a Hugo; paga lo suyo) y `familia-tres@ejemplo.org` (tres hijos). El dinero sigue siendo de quien paga: Marta no ve lo que paga Sergio por Lucía (`fake/fixturesFamilies.ts`, tests en `profilePaymentsFake.test.ts`).
- **Android/web**: las pestañas ocultas ya no se pintan como `null` dentro de `Tabs` (expo-router avisaba «Layout children must be of type Screen» en cada arranque).
- Probado en iPhone 17 Pro (simulador) y en el emulador Android (Pixel API 35).

## 2026-11-06 23:30 — Inicio y Más con cabecera nativa; logo de MCM

- **Inicio con pila propia y cabecera nativa.** Su pantalla se mueve de `app/(tabs)/index.tsx` a `app/(tabs)/(inicio)/index.tsx` con su `_layout.tsx` (un `Stack`), como las demás pestañas. La URL sigue siendo `/`. El id de la pestaña sigue siendo `index` (perfiles, catálogo, enlaces); `routeNameForTab` (`utils/tabRoutes.ts`) lo traduce al nombre de ruta `(inicio)` para `NativeTabs.Trigger`, `Tabs.Screen` y `jumpTo`.
- **Cabecera de Inicio (iOS, `Stack.Toolbar`)**: la «M» y «MCM App» a la izquierda sin cápsula; a la derecha, campana (con el número de sin leer como insignia nativa) y perfil, más los avisos de actualizar (tienda/OTA) cuando toquen. En Android y web, las mismas piezas como vistas (`GlassActionGroup`). Se pierde el pulso animado del punto de la campana.
- **Más**: su portada usa la cabecera nativa del stack («Más» centrado) en lugar de pintar el título a mano.
- **Cabecera transparente en iOS (Inicio y Más)**, como el Cantoral y Contigo: el contenido pasa por debajo y el sistema pone el cristal difuminado al hacer scroll (`components/tabs/transparentHeader.ts`; el scroll lleva `contentInsetAdjustmentBehavior="automatic"`). En Android y web sigue opaca.
- **Logo**: la «M» de MCM (`assets/images/logo-m.png`, recortada de `monochrome-icon.png`) sustituye al icono genérico `device-hub`. Es una silueta que se tiñe: celeste de marca y verde con el modo Carismochito (donde sigue siendo un botón que reabre su explicación). `components/home/HomeLogo.tsx` y `HomeBrand.tsx`.
- **Rutas de notificación**: `/(tabs)/index` (lo que manda el panel para «Inicio») ya no existe como ruta; `normalizeNotificationRoute` lo convierte en `/` (también `index`, `/index` y `/(tabs)`). Contrato sin cambios para el panel.
- **Web (bandeja)**: el botón de deslizar de cada fila ya no declara el rol `button` en web (pintaba un `<button>` dentro de otro y React DOM avisaba).
- Probado en iPhone (simulador), Android (emulador) y web en formato móvil, claro y oscuro: cabecera, campana, perfil, Más y cambio de pestañas.
- Guardarraíl nuevo `__tests__/router/tabsHaveOwnStack.test.ts`: toda pestaña de `TABS_CONFIG` tiene carpeta con `_layout.tsx` que monta un `Stack`. `__tests__/router/inicioGroupRoute.test.tsx` comprueba con el router real que `/`, `/(tabs)` y la ruta normalizada llegan a Inicio.

## 2026-11-06 22:30 — Carismochito bloqueado con un interruptor general; navegación de notificaciones

- **Carismochito, cerrado para todo el mundo hasta 2027** (25.º aniversario). Nuevo flag `global.carismochito` en `/profileConfig` (`"off"` | `"alpha"` | `"all"`; ausente = `"alpha"`), con el mismo patrón que `comunicaNativa`: en `"alpha"` solo existe con el Laboratorio Alpha encendido; `"all"` lo abre a todos sin build ni OTA; `"off"` lo cierra también a los probadores. Cerrado = no se activa agitando, no se asoma y la colección redirige a Inicio; y **se apaga en silencio a quien lo tuviera activo** (tema verde fuera, icono del launcher normal). Lógica en `utils/carismochitoGate.ts` + `hooks/useCarismochitoAvailable.ts`; contrato en `docs/contratos/PANEL_PERFILES.md` §1.10 y plan 2027 en `docs/funcionalidades/CARISMOCHITO.md`.
- **Ya no hay modo escondido**: se retira el interruptor propio de la caza y los 5 toques en el título del Laboratorio Alpha. Con el modo tester encendido, la caza y su panel salen solos. La clave `@carismochito_hunt_enabled` ya no se usa (se borra del móvil).
- **Notificaciones — tarjeta de Inicio**: al tocar la tarjeta de novedades se abre el detalle con una flecha de «volver» (antes quedaba a pantalla completa sin ella). La flecha y el gesto de borde de iOS hacen lo mismo: volver a donde estabas. En la lista de la bandeja, el gesto de borde ya funcionaba y la fila solo reclama el arrastre hacia la izquierda, así que no choca con el de marcar leída.

## 2026-11-06 21:00 — Calendario: header con título, botones y «Calendarios activos»

- **Header (iOS, botones nativos con `Stack.Toolbar`)**: «Calendario» centrado y, a la derecha, suscribirse a los calendarios y **«Calendarios activos»** (este último solo si hay más de un calendario). En Android y web, vistas normales con el título centrado. Vale para la pestaña y para la pantalla apilada de «Más».
- **Selector Mes/Agenda** siempre en el cuerpo, a todo el ancho, justo encima del calendario (antes iba apretado en el título del header en la pestaña).
- **«Calendarios activos»** (`components/calendar/ActiveCalendarsSheet.tsx`): una hoja con un interruptor por calendario que sustituye a la fila de chips que había bajo el mes. Cada toque se guarda en el momento; «Listo» cierra. Se retiran los chips y los estilos de chips y del conmutador del header.
- **Datos de prueba**: `EXPO_PUBLIC_FIREBASE_FIXTURES=1` también trae 3 calendarios (festivos públicos de Google; hace falta red) para ver los botones y la hoja.
- Solo JS: OTA ✅.

## 2026-11-06 19:00 — Bandeja: un gesto que alterna leída/no leída, también en las antiguas, y cabecera en una línea

- **Un solo gesto** (arrastrar a la izquierda y soltar) que ALTERNA: «Leída» en una sin leer, «No leída» en una leída. Se quita el gesto hacia la derecha (en una leída enseñaba «Leída» y al soltar hacía lo contrario) y el botón «No leída» del detalle (ya la estás leyendo).
- **Las notificaciones de más de 60 días ya se pueden devolver a «sin leer»**: antes la app las daba por leídas por antigüedad al instante y solo funcionaba con las recientes. Lo marcado a mano se guarda (`@mcm_notifications_forced_unread`, `getForcedUnreadIds`) y manda sobre la regla de los 60 días, también en el badge (`getUnreadNotificationsCount`).
- **Cabecera de Notificaciones**: título pequeño y centrado en la misma línea que «volver» y el doble tick (sin título grande).
- Tests: `notificationsInbox`, `pushNotificationServiceStorage`. Solo JS: OTA ✅.

## 2026-11-06 17:00 — Comunica: el enlace del correo entra solo, el código pegado con espacio vale, y header de Contigo

- **El enlace del correo no iniciaba sesión** (se abría la app y volvía a «Entra en tu área»). Causa: con la app abierta, `+native-intent` dejaba el enlace en el hueco y devolvía `/(tabs)/comunica`; la puerta hacía `push` a «código» a la vez que el enrutador navegaba a esa portada, y la navegación se comía el `push` (la pantalla del código ni se pintaba). Ahora, para `acceso_app`, `redirectSystemPath` devuelve directamente `/(tabs)/comunica/acceso-codigo?link=<token>` (sin pasar por el hueco). Reproducido y arreglado en el simulador con el servidor falso (`mcmapp://comunica?acceso_app=enlace-valido`). Tests en `__tests__/comunica/links.test.ts`. `CodeScreen` ya no falla con `POP_TO_TOP` si es la única pantalla de la pila.
- **Código pegado con espacio** («123 456», como lo escribe el correo del middleware): el `TextInput` del código tenía `maxLength={6}` y el sistema recortaba a «123 45» antes de limpiar el espacio. Quitado `maxLength` (la limpieza y el corte a 6 cifras ya los hace `onChangeText`). Test nuevo `__tests__/comunica/codeInput.test.tsx`.
- **Contigo, header (iOS)**: «Tiempo ordinario» a la izquierda, «Contigo» centrado y recordatorios + guardados a la derecha, como botones nativos (`Stack.Toolbar`). Los dos de la derecha comparten una cápsula de cristal (iOS 26 junta los botones contiguos; ni `Spacer` ni `hidesSharedBackground` los separan). En Android y web, vistas normales con el título centrado.
- Solo JS: OTA ✅.

## 2026-11-06 15:00 — Bandeja de notificaciones rehecha y datos de prueba de notificaciones

- **Una sola bandeja.** Antes la campana abría una hoja (`NotificationsBottomSheet`) y tocar una push abría la pantalla `/notifications`: dos implementaciones que no hacían lo mismo (la hoja no tenía eliminar ni filtraba las descartadas, el detalle de la hoja no mostraba `bodyLong`…). Ahora `app/notifications/` es una carpeta con `index` (lista) y `[id]` (detalle), con cabecera nativa, y la campana, la tarjeta de Novedades y la push entran por ahí. Borrados `NotificationsBottomSheet`, `NotificationListItem` y `notificationsStyles`.
- **Nada se borra**: se quita «Eliminar». Leer solo baja la notificación de «Nuevas» a «Anteriores». Si hay sin leer se abre en «Sin leer (n)» / «Todas»; si no, directamente todas. Marcar: abrir el detalle, **deslizar y soltar** (se marca al soltar) o el doble tick de la cabecera («Marcar todas», con confirmación). **Marcar como no leída**: arrastrar a la derecha una leída o el botón «No leída» del detalle (`markNotificationAsUnread`; las de más de 60 días no se pueden devolver).
- Lógica en `hooks/useNotificationsInbox.ts` y `utils/notificationsInbox.ts` (tests nuevos). La push abre `/notifications/<id>`.
- **Modo de datos de prueba**: con `EXPO_PUBLIC_FIREBASE_FIXTURES=1`, `subscribeToNotifications` devuelve `devNotificationsFixture()` (11 avisos con todos los casos). Documentado en `docs/desarrollo/PRUEBAS_EN_SIMULADOR.md`.
- Trinquete de `noNewMagicNumbers`: el tope de colores de marca baja de 3 a 1. Solo JS: OTA ✅.

## 2026-11-06 13:00 — «Un momentín» más cuidado y con salida a los 5 s

- **`OTAUpdatingOverlay`** (la pantalla de «un momentín… + frase» mientras se aplica la OTA): ahora el protagonista es el **icono de la app** (respira con un halo suave) con **tres puntos de los colores del logo** que le dan vueltas, en vez del círculo azul con la flecha girando. Título `h1`, barra más ancha. Sin degradados ni colores nuevos (`design.md` §8).
- **«Cerrar y hacer más tarde» a los 5 s** (`LATER_AFTER_MS`): si la actualización tarda (conexión mala), aparece el botón (hueco reservado, no mueve nada) y «atrás» de Android también cierra. La descarga **sigue en segundo plano pero no recarga** la app por debajo de la persona: el update queda listo y se aplica en la próxima vuelta del fondo o con la insignia de Home. Antes de los 5 s no hay salida.
- `OTAContext` gana `dismissApplying`; `useOTAUpdate.applyUpdate` acepta `{ shouldReload }` (si devuelve `false`, descarga pero no recarga y deja `isReady`). Cierre del hueco de que `applyUpdate` no marcaba `isReady` tras descargar por su cuenta.
- Tests: `otaUpdatingOverlay.test.tsx` (nuevo), `otaContext` y `useOTAUpdate`. Detalle en `docs/desarrollo/OTA.md`. Solo JS: OTA ✅.

## 2026-11-06 12:00 — Versión y runtimeVersion: 2.5.1 (afinador, `react-native-audio-api`)

- `version` y `runtimeVersion` de `app.json` pasan de **2.5.0 a 2.5.1**. Motivo: el afinador añadió `react-native-audio-api` (módulo nativo) y el permiso de micrófono, que la 2.5.0 ya publicada no lleva. Un OTA con ese JS sobre un binario 2.5.0 pediría un módulo inexistente.
- Las builds **2.5.0 dejan de recibir OTA** (el `runtimeVersion` ya no coincide). La 2.5.1 se da por compilada.
- Siguiente paso fuera del código: poner **`2.5.1` como versión mínima** en MCM Panel (Sistema → Versión mínima) cuando la build esté publicada en las tiendas. `UpdateRequiredScreen` ya cubre a quien siga en 2.5.0.
- Docs al día: `BUILD_AGOSTO_2026.md` (sección «Por qué 2.5.1»), `AFINADOR.md`, `OTA.md`, `CANAL_PREVIEW.md`, `PANEL_PERFILES.md` y `mcm-app/CLAUDE.md`. Commit con `[skip-ota]`.

## 2026-11-05 22:50 — Cierre de la rama del área nativa: Android, teclado y radios

- **Portada de familia de Comunica vacía tras salir y volver a entrar (Android):** `ActiveProfileProvider` se quedaba sin repintarse y la portada esperaba un perfil ya cargado. Ahora se reinicia por persona (`ProfileScope` en `app/(tabs)/comunica/_layout.tsx`).
- **Teclado en Android (edge-to-edge):** `behavior: 'padding'` en `AccessScreen` y `BottomActionBar`, y `KeyboardAvoidingView` en `PasswordPromptModal`, `ExportPdfModal` y `CantoralOnboarding` (paso del coro), donde el sistema ya no redimensiona la ventana.
- Avatar neutro de Comunica con más contraste en oscuro, icono «@» del aviso de inicio de sesión visible en oscuro, y 20 ficheros con `borderRadius` a mano pasan a `radii.*`.
- `tunerMicrophoneWeb` ya no falla en Node 20 (crea `navigator` si falta). OTA: solo JS.

## 2026-11-05 22:30 — Recordatorios de Contigo (evangelio, oración y revisión del día)

- **Pantalla nueva** `app/(tabs)/contigo/recordatorios.tsx`, con una campanita en la cabecera de Contigo. Por hábito: interruptor, hasta **3 avisos al día** con su hora, días de la semana, y el texto (uno de los predefinidos, o uno propio de hasta 120 caracteres), con una vista previa de cómo llegará. Vienen apagados; al encender el primero se pide el permiso de notificaciones.
- **El 2.º y 3.º aviso solo suenan si aún no has hecho el hábito.** Son avisos locales (`expo-notifications`, sin servidor): se programan los próximos 7 días y se recalculan al abrir la app, al tocar un ajuste y al marcar un hábito como hecho (`ContigoHabitsContext` llama a `syncContigoReminders`). Detalle y límites (64 pendientes en iOS, 7 días sin abrir la app) en `docs/funcionalidades/RECORDATORIOS_CONTIGO.md`.
- **Los textos se editan en un único fichero**, `constants/contigoReminderTexts.ts` (validados por David en el prototipo). Salen por OTA.
- **Al tocar un recordatorio** se abre directamente la pantalla del hábito. Ni los recordatorios entran en la campanita de notificaciones ni se guardan allí (`usePushNotifications`: excepción para `data.contigoReminder`, destino de una lista cerrada). En primer plano se enseña el banner (`NotificationHandler`).
- **Canal de Android nuevo** `contigo-recordatorios` (importancia alta, `source: 'local'`), sin categoría del Panel. Guardarraíl en `__tests__/notificationChannels.test.ts`. Analítica: `notificacion_abierta` admite `categoria: 'contigo'`.
- Configuración solo en el móvil (`@contigo_reminders`, AsyncStorage): no se sincroniza con Firebase. En web se guarda pero no avisa.
- Sin dependencias nuevas (`expo-notifications` y `@react-native-community/datetimepicker` ya estaban). Tests nuevos: `__tests__/contigoReminders.test.ts` (plan, textos, normalización y servicio).

## 2026-11-05 17:40 — Área nativa de Comunica con el estilo del área privada de antes; limpieza de «tics de IA» en toda la app

- **Comunica (nativa), estilo del plugin adaptado a iOS y Android.** El degradado de marca (azul → violeta → magenta) pasa de «solo el botón principal» a **firma con tope**, siempre a través de `BrandGradient`: _bloques_ (cabecera del área, acción principal, hero de la portada, tarjeta destacada; dos como mucho por pantalla, uno de contenido) y _marcas_ ≤ 72 pt (cápsula de fecha, avatar de identidad). Piezas nuevas en `components/comunica/comun/`: `BrandGradient`, `CardSurface`, `BrandHeaderBackground`, `AreaHero` (con ×), `SectionLabel`, `useHeaderGlyph`; `ListCell` pasa a `comun/`. Las tarjetas de actividades, pagos, inscripciones, documentos y fichas las usan. La cabecera lleva el degradado en las tres plataformas; el saludo de la portada ya no parpadea. Reglas en `design.md` §2 y `__tests__/comunica/territorio.test.ts` (lista blanca y tope).
- **Fuera las «rayitas» de color en bordes** en toda la app (franjas superiores de las pestañas, barras laterales de tarjetas, callouts con borde izquierdo, barra dorada de Contigo, barrita bajo el título de la canción). `__tests__/noEdgeStripes.test.ts` lo vigila. Se queda la barra del estribillo (notación).
- **Auditoría de coherencia** (`docs/planes/AUDITORIA_TICS_Y_SINERGIA.md`), oleadas 1 y 2 aplicadas: emoji como icono fuera (Eventos, Comida, Cantoral), «Jueves 5 de noviembre» en Calendario, «Guardar rato de oración» legible, `AppPrimaryButton` por defecto en azul MCM (no `#007AFF`), Inicio sin la tarjeta de bienvenida de relleno y con «Evalúa la app» como fila tranquila, Contigo sin ceros (racha, tiles y «días activos» solo cuando hay datos).
- **Oleada 3:** una sola receta de etiqueta de sección (`typography.sectionLabel`, 12 pt en mayúsculas con tracking; antes 10 pt en Inicio, 11 en Contigo y 13 en Comunica) en `SectionHeader`, Comunica y Contigo; «Más» sin el subtítulo repetido y con un chevron en vez del círculo de la flecha; el calendario atenúa los días de otros meses también en oscuro; las tarjetas de contenido de Más, Inicio y el calendario mensual pasan de `radii.xl` a `radii.lg` (la regla queda en `design.md`), y el aviso de notificaciones de Inicio lleva el icono suelto como las otras filas de aviso.
- **Desarrollo:** `EXPO_PUBLIC_COMUNICA_API=fake` enciende ahora el área nativa en el simulador; `EXPO_PUBLIC_FIREBASE_FIXTURES=1` sirve álbumes y canciones inventados (`utils/devFirebaseFixtures.ts`). Sin las variables (tienda, web publicada) nada cambia.
- Solo JS: OTA ✅.

## 2026-11-05 17:16 — Afinador de guitarra, cabecera del cantoral nueva y arreglo del botón de la canción

- **Afinador** (`app/screens/TunerScreen.tsx`, ruta `/cancionero/afinador`, en hoja): reconoce la cuerda sola, arco de ±50 cents con una bola que fluye, nota gigante en la notación del cantoral, «Tensa / Afloja la cuerda» con flecha, bloqueo en verde con vibración a ±5 cents, check por cuerda afinada y confeti con las seis. Tocar una cuerda la fija. Solo guitarra y afinación estándar, a propósito. Se abre desde el menú de la canción («Afinar la guitarra») y desde «⋯» del cantoral (también sin conexión). Doc: `docs/funcionalidades/AFINADOR.md`.
- **Dependencias nuevas**: `react-native-audio-api` (~1.0.0, micrófono en crudo en iOS/Android; **nativa**, va con la próxima build) y `pitchy` (detección de tono, JS puro). En web, `getUserMedia` + `AnalyserNode`.
- **Permisos**: micrófono (`NSMicrophoneUsageDescription`, `RECORD_AUDIO`) con texto propio; `expo-image-picker` deja de tener `microphonePermission: false`, que bloqueaba `RECORD_AUDIO` en Android. Sin audio en segundo plano ni servicio en primer plano; nada se graba ni se envía.
- **Cabecera del cantoral rediseñada**: a la izquierda el **coro** (trae la última playlist de tu coro de un toque, sin entrar en «Tu selección»; sin coro, abre «elige tu coro»); a la derecha **⋯** y **buscar** (lo más usado, en el extremo). En «⋯»: Afinador, Etiquetas, Playlists de tu coro, Sugerir una canción y la ayuda. Antes eran cuatro iconos sueltos (+, ?, etiquetas, buscar). «Tu selección» acepta `?hoja=coro|elegir-coro`. El menú funciona también mientras carga el cantoral.
- **Fix del botón flotante de la canción**: al cerrarse, el menú «caía» por encima del botón. El contenedor (pegado abajo) se encogía al desmontar el menú y la copia de la animación de salida se quedaba desplazada. Ahora el menú se queda montado y solo se desvanece (sin toques ni lector de pantalla cerrado), y el icono hace un morph ajustes ↔ × en vez de cambiar de glifo a mitad del giro.
- Tokens nuevos: `TunerColors`/`tunerColors()` (verde y naranja de sistema, legibles como texto) y `typography.display` (88, una nota sola gigante).
- Jest: `react-native-audio-api` mapeado a su mock oficial y `pitchy` pasa por Babel. Tests nuevos: `tunerPitchTracker`, `tunerDetectPitch`, `tunerMicrophoneWeb`, `useTuner`.

## 2026-11-01 23:06 — Tutorial del cantoral: «Personaliza tu cantoral» y «¿Formas parte de un coro?»

- El onboarding del cantoral lleva ahora un **título fijo en la cabecera** («Personaliza tu cantoral», con «Saltar» a la derecha y los puntos de progreso debajo) y un **último paso nuevo, «¿Formas parte de un coro?»** (`components/song-onboarding/ChoirStep.tsx`): lista los coros que hay (con su nº de playlists) para sumarte con un toque, y «Registrar mi coro» abre un campo para crear el tuyo si no está (`createChoir`, que avisa si ya existe uno igual). Es opcional; la elección se guarda como «mi coro» (`useMyChoir`), así que la hoja del coro de «Tu selección» ya lo tiene elegido.
- En móvil el paso del coro ocupa toda la pantalla (como el de etiquetas) y el campo de texto sube con el teclado. Sin conexión, la lista y el registro avisan en castellano y dejan reintentar.
- `useMyChoir` difunde los cambios entre todas sus instancias (antes cada una se quedaba con el coro con que arrancó) y la lectura del guardado ya no pisa un coro elegido mientras tanto.
- **No** se sube `CANTORAL_ONBOARDING_VERSION`: quien ya vio el tutorial no lo verá solo; lo encuentra con el «?» del cantoral. Súbelo a 2 si se quiere que todo el mundo vea el paso nuevo.
- `OptionRow` pasa a su propio fichero (sin cambios) para reutilizarlo.

## 2026-11-01 15:00 — Estado de la build 2.5 al día con las marcas del propietario

- `BUILD_AGOSTO_2026.md` y `PENDIENTE-REVISAR.md`: lo hecho, lo que se hará, lo que sigue pendiente (SHA-1 de Android, pruebas del móvil, Cloud Function del calendario y la PR #372) y lo que queda para el futuro.

## 2026-11-01 14:00 — Versión de la app y runtimeVersion: 2.5.0

- `version` de `app.json` pasa de 2.1.0 a **2.5.0** para las próximas builds (también la de la extensión de notificaciones iOS, que la toma de ahí).
- `runtimeVersion` pasa de 2.2.0 a **2.5.0** a la vez (decisión del propietario: solo hay builds de prueba y no se mandarán OTA a las anteriores). Las builds ya instaladas con runtime 2.2.0 **dejan de recibir OTA**.

## 2026-11-01 15:00 — Fotos en iPad, pantalla de versión mínima con ánimo y OTA que se aplica sola

- **Fotos en iPad** (`global.fotosEnIpad`, panel → Perfiles → Sistema): con `false`, en **cualquier iPad** (MDM o no: la app no distingue) desaparecen la pestaña, el botón de Home y la tarjeta de «Más», y la pantalla (si se llega por enlace o notificación) dice que no está disponible sin leer `albums`. iPhone, Android y web no cambian. Ausente = se ven, como siempre. Es el resolver (`resolveProfileConfig`, ahora con `DeviceContext`) quien las quita; `Platform.isPad` en `utils/device.ts`.
- **«Hay una versión nueva»** (`UpdateRequiredScreen`, sustituye al modo `update` de `MaintenanceScreen`): escena con el icono de la app, una barra que se llena y una flecha que acaba en check, confeti de los colores del logo que sube y el texto «Actualizar en la tienda lleva unos 30 segundos». Sin mofas. Con «reducir movimiento» queda el fotograma final quieto.
- **Estricta o con saltos** (`global.minAppVersionSkips`): ausente = «Ahora no» en cada sesión (lo de siempre); `0` = estricto; `1`-`3` = esas veces y luego estricto, con el aviso de las que quedan. El contador es por dispositivo y se reinicia si el panel sube `minAppVersion`. `VersionGateContext` gana `canSkip` y `skipsLeft`.
- **OTA sin modal**: la app descarga en segundo plano y **se actualiza sola** al abrirla (primeros 45 s) o al volver del fondo, nunca a media pantalla, mostrando «Un momentín…» con una frase de entre 160 (`constants/updatePhrases.ts`). Cortafuegos de 10 min contra bucles de recarga. `OTAUpdatePrompt` eliminado; `OTAContext` pierde `dismissed`/`setDismissed` y gana `applying`; la insignia de Home sale mientras haya una OTA lista esperando. Ver `docs/desarrollo/OTA.md`.
- Contrato: `docs/contratos/PANEL_PERFILES.md` §1.8 y §1.9.

## 2026-11-01 13:30 — Comunica: la portada de familias recupera el aspecto de la de David

- «Viendo a» vuelve a ser una tarjeta con la inicial de quien se ve, su nombre y «Cambiar»; el saludo, una tarjeta. Solo cambia el aspecto: la lógica y la agenda de la portada son las de `main`.

## 2026-11-01 13:05 — Comunica: la foto de perfil se reduce a 800×800 (paquete nativo nuevo)

- **`expo-image-manipulator`** (nativo, **requiere build, no sale por OTA**): tras el recorte cuadrado del selector, la foto de perfil se reduce a 800 px de lado y se recodifica a JPEG (0,85). Un PNG o un HEIC también acaban en JPEG y la foto pesa unos cientos de KB, lejos de los 4 MB del servidor.
- El texto del permiso de la galería ahora menciona la foto de perfil.

## 2026-11-01 12:25 — Comunica: «ese correo no existe» al entrar y subir la foto de perfil

- **Acceso** (`Entra en tu área`): como la web desde el 31/10, **se dice si el correo o el DNI no existe** (antes la respuesta era siempre la misma y la gente esperaba un correo que no iba a llegar). Un correo sin ficha enseña el aviso con el correo tecleado, deja el campo relleno para corregir la errata y debajo abre la tarjeta del DNI («¿Te diste de alta con otro correo?» · «Buscarme por mi DNI»). Por DNI: «No encontramos a nadie con ese documento.» y, si la ficha no tiene correo, «escribe a la oficina técnica» con el enlace. Con demasiados fallos desde la misma red (`too_many_misses`) avisa de esperar. Una caída del CRM **nunca** dice «no existe» ni manda al DNI. `POST /v1/auth/code` devuelve ahora el correo tapado también por DNI. Contrato (`contract.ts`, copia del de `comunicaMiddleware`) y servidor falso al día (`@noexiste.test`, DNI `00000000T` sin correo, tope a los 8 fallos); los tests que fijaban el silencio se han cambiado.
- **Foto de perfil** («Mis datos» y «Datos de Lucía», plan 12): «Cambiar foto» abre una hoja con «Hacer una foto» y «Elegir de la galería» (`expo-image-picker`, que ya estaba) con el recorte cuadrado del propio selector, y sube en el acto con `PUT /v1/profiles/:pid/photo` (multipart, JPEG o PNG de hasta 4 MB), **directa y con conexión, sin cola**. Se ve la foto elegida mientras sube, el estado («Subiendo…», «Subida», «No se ha podido subir · Reintentar» con el mismo `clientId`) y, al terminar, la foto nueva sustituye a la de la caché de esa persona al momento. Si pesa más de 4 MB se avisa y la próxima vez se pide más compresión; la copia del selector se borra al subir, al descartar, al salir y al cerrar sesión. Nada de la foto va a disco.
- **No se reduce a 800×800**: el selector solo deja fijar la calidad, no los píxeles, y `expo-image-manipulator` es un paquete nativo que no se ha añadido (anotado en `docs/planes/area-nativa/12-mis-datos.md`). Sin paquetes nativos nuevos.
- **Falta**: verlo en un móvil de verdad con el servidor real (recorte en iOS y Android, peso real de las fotos, texto del permiso de la galería, que menciona «títulos, certificados y documentos»).

## 2026-11-01 — Comunica familias: «Próximas actividades» en la portada

- La portada de familias enseña, entre «Actividades» y «Tu perfil», **«Próximas actividades»**: hasta 5 filas (primero los eventos abiertos a inscripción, luego las próximas sesiones) y «Ver calendario». Solo si se enseña Calendario a quien mira y hay algo cerca; sin datos, sin conexión o vacío, no se pinta. Tocar una fila abre la ficha del evento o de la sesión. (`UpcomingAgenda`; usaba `upcomingAgendaItems`, que estaba hecha y sin pintar.)

## 2026-11-01 — Comunica familias: calendario que se desliza

- El mes del calendario del área usa ahora `SwipeableMonthCalendar` (el de la pestaña Calendario): se desliza con el dedo y con las flechas, sin días de otros meses, con puntitos por actividad, el color del área y la frase para el lector de pantalla de cada día. En iPad y web anchos, mes y lista del día en dos paneles. La Agenda no cambia.
- `SwipeableMonthCalendar` gana `markingType`, `hideExtraDays` y `accentColor` (por defecto, como antes); los meses y días en español salen a `components/calendar/calendarLocale.ts` para no depender de que se haya abierto la otra pantalla.
- Idea tomada de la rama de David (`pantallitasDeDavid`); el resto de la pantalla sigue siendo la de `main`. Quitada la rejilla propia (`MonthGrid`).

## 2026-11-01 — Comunica: certificados de monitor a 4 MB y revisión de lo de David

- **Certificados de monitor (plan 09): el tope baja de 6 MB a 4 MB**, que es lo que acepta el servidor (lo que cabe en una función de Vercel). Antes, un certificado de 5 MB pasaba la comprobación de la app y fallaba después con `file_too_big`. Cambia la constante, los textos («Tamaño máximo: 4MB»), el contrato y el falso.
- Revisada la rama `pantallitasDeDavid` (PR #365, borrador) contra `main`: 40 ficheros en conflicto y 44 que se fusionarían dejando dos versiones; no se fusiona. Lista de piezas que compensa traer, ramas que borrar y dudas en [`PENDIENTE-REVISAR.md`](../docs/planes/area-nativa/PENDIENTE-REVISAR.md).

## 2026-11-01 — Comunica familias, plan 16: documentos y calendario

- **Documentos** (`/comunica/documentos`): «Mis documentos» / «Documentos de Lucía»; la tarjeta con el tipo en la cápsula (JPG, PDF, DOC…), el nombre, «Del 3 de octubre de 2026» y el chip («Caducado» en rojo o el estado), sin el nombre del archivo; lo más reciente arriba y lo caducado al final y apagado. Tocar la tarjeta abre la ficha; el botón redondo descarga y abre el archivo (visor para imágenes y PDF en iOS; la hoja del sistema para lo demás y el PDF en Android).
- **La ficha**: archivo, fecha, caducidad, estado, categoría y enlace compartido; nombre y descripción editables (solo se manda lo que cambia), sustituir el archivo y eliminar solo tras la confirmación nativa. **Subir**: elegir (foto, galería o archivo), validar antes de enviar (más de 0 bytes, **4 MB**, extensión de la lista) y subir directo con `clientId`; con el CRM caído, el mismo botón reintenta sin duplicar.
- **Calendario** (`/comunica/calendario`): Mes y Agenda; el mes desde el lunes con hasta 4 puntitos por día (sesiones coloreadas por asistencia —parcial y justificada se juntan—, bandas «Con plaza» y «Abierto a inscripción» salvo si el evento ya aporta sesiones), la lista del día, la leyenda y la hoja de una sesión. Cambiar de mes elige hoy o el día 1.
- **Visor de archivos** (`/comunica/archivo`, compartido con el plan 13). Los archivos se bajan con la sesión a `comunica/open/` y se borran al cerrar el visor, al volver la app, al abrir Documentos y al salir.
- NADA de Documentos se guarda en el móvil; el calendario sí (actividades, fechas y marcas). Sin cola. Los enlaces `list_stic_documents`, `single_stic_documents`, `single_stic_activities_calendar`, `single_stic_sessions`, `list_stic_sessions` y `list_stic_attendances` son nativos; ninguno borra.
- Servidor falso (`fake/profileDocs.ts`): documentos en cada estado, un curso de 24 sesiones con las cuatro marcas, eventos con plaza y abiertos con su audiencia.
- **Falta**: probarlo contra el servidor de verdad, «Abrir con…» para PDF en Android (llega con los paquetes nativos de la 2.2), el calendario de la portada de familias (`upcomingAgendaItems` está hecho y probado, sin pintar), el deslizar de mes y capturas. Pruebas: `docsCalendarLogic` (28), `profileDocsFake` (18), `docsCalendarScreens` (39).

## 2026-11-01 — Comunica familias, plan 15: pagos y pagar con tarjeta

- **Pagos** (`/comunica/pagos`): «Pendiente de pagar», «Se cobrará por domiciliación», «Pagado» y «Otros», con el chip solo cuando dice algo nuevo (un devuelto en rojo, «Comprobando el pago»), el importe grande a la derecha y «Pagar con tarjeta» al pie en secundario. El dinero es de quien paga: viéndose a sí mismo, todo (con «Para Lucía»); viendo a un hijo, solo lo suyo.
- **La ficha de un pago** (`/comunica/pagos/[id]`): importe como dato grande, datos en el orden del plugin (cuenta enmascarada, nº de operación), el motivo de un devuelto y «¿Ya lo has pagado?».
- **Pagar con tarjeta** (`/comunica/pagos/pagar?pago=|inscripcion=`): resumen, «Pagar otra cantidad» (coma o punto, mínimo 1 €, sin tope; más del doble pide confirmar), la pasarela del banco en una hoja con WebView sin JavaScript inyectado, en incógnito, que corta la vuelta, abre fuera las apps del banco y pide confirmar al cerrar; el resultado en la misma pantalla y el sondeo mientras el banco confirma. La reserva por el navegador del sistema («Abrir en el navegador»). El estado lo decide SIEMPRE el servidor.
- Arreglado: tras cobrarse, la lectura de «pagable» se invalidaba y la pantalla saltaba a «Este pago no está pendiente» en vez de enseñar el resultado; el resumen visto se conserva.
- `msg=pagado` de la vuelta de la web llega como nota («Pago hecho. Si aún lo ves pendiente…», y en la inscripción «esperando al banco»); la ficha de la inscripción comprueba un intento que quedó a medias (la app se cerró) y lo dice una vez.
- Los botones «Pagar» de las inscripciones (plan 14) y los enlaces `list_stic_payments`, `single_stic_payments`, `single_stic_payment_form` y `single_stic_payment_error` son nativos. Nada de Pagos se guarda en el móvil (solo el intento en curso, sin importes, en el cajón `payattempt`). Servidor falso con pasarela simulada (`cardConfirmsAfter` para el banco que tarda).
- Notas para tiendas en `docs/planes/area-nativa/PAGOS-TIENDAS.md` (releer las normas de Apple y Google antes de enviar).
- **Falta**: el servidor de verdad (PR #14 del middleware, apagado por defecto: hoy solo funciona contra el falso), capturas y probar el TPV en pruebas. Pruebas: `paymentsLogic` (34), `profilePaymentsFake` (22), `paymentsScreen` (47).

## 2026-11-01 — Comunica familias, plan 14: inscripciones

- **Alta corta** (`/comunica/actividades/[eventId]/inscribirme`): resumen («Te inscribes a» / «Inscribes a Lucía en»), bloqueos sin un solo campo (plaza ya cogida, audiencia o plazo, formulario avanzado), preguntas, «¿Cómo pagas?» con los medios que dé el CRM y el IBAN (módulo 97, agrupado de cuatro en cuatro) con domiciliación, y necesidades especiales. Si falta algo no se envía. Con tarjeta, tras apuntarse se abre el pago.
- **Formulario avanzado**: «Inscribirme» pide la URL al servidor y abre `web.tsx` con cabecera nativa «Inscripción» (no pasa por `openLegacy`).
- **«Mis inscripciones»** (`/comunica/inscripciones`): lo abierto por fecha, lo cerrado al revés, «Otros eventos» plegado, vacío con salida a Eventos.
- **La ficha**: el pago en una línea (pagado, domiciliado, devuelto, pendiente, esperando al banco), «Pagar 35,00 € con tarjeta» pegada abajo cuando toca, tutores con «Llamar a …», «Modificar mis datos» y «Cancelar mi inscripción» con confirmación (con el plazo cerrado entre medias: «no se ha cambiado nada»; un curso no se cancela).
- **Modificar** (`…/modificar`): lo contestado sale marcado; solo respuestas y necesidades especiales.
- Sin cola: llamada directa con conexión y `clientId` en memoria. El IBAN solo vive en el formulario (ni caché, ni cola, ni logs); la ficha y el alta no se guardan en el móvil.
- Los botones del plan 13 ya van a estas pantallas; los enlaces `list_stic_registrations` y `single_stic_registrations` (detalle, editar, alta) son nativos. Piezas comunes `comun/record/` (`FactList`, `RecordNote`).
- Servidor falso (`fake/profileRegistrations.ts`, una sola fuente de inscripciones con «Eventos») y mandos: el CRM no genera el pago, falla el pago, otro móvil ya se apuntó.
- **Falta**: las pantallas de pago del plan 15 (hoy «Pagar» y «Ver el pago» abren el formulario/lista de pagos de la web con la sesión), la intercepción de la vuelta del formulario avanzado a la lista refrescada y capturas. Pruebas: `registrationLogic` (26), `profileRegistrationsFake` (22), `registrationsScreen` (40).

## 2026-11-01 — Comunica familias, plan 13: «Eventos» y su ficha

- «Eventos» (`/comunica/actividades`): «Para apuntarte» y «Te has apuntado» (los títulos solo si hay los dos), lo pasado fuera por la fecha de fin, el chip por su orden (con plaza → plazo → etiqueta del CRM; con fechas mandan las fechas) y, al pie, «Inscribirme» o «Mi inscripción» solo si llevan a otro sitio. Cambiar de hijo se queda en la misma pantalla.
- La ficha (`/comunica/actividades/[eventId]`): cartel a pantalla completa, datos en el orden del plugin (duración de 2 a 31 días, plazo, lugar con el botón del mapa del sistema, dirección, horario, plazas, precio), «Toda la información» con el cuerpo en bloques nativos (títulos, listas, aviso, botón, imagen, galería, vídeo) o «Sobre esta actividad», adjuntos PDF con sesión y compartir. La acción por su orden: pasado → con plaza → no es para ti → fuera de plazo → abierta, con «Inscribirme en esta actividad» pegada abajo.
- El enlace público `/actividades/?e=<slug>` ya no abre la web: busca el evento con el perfil que se ve y va a su ficha. Los enlaces `list_stic_events` y `single_stic_events` también son nativos.
- El cuerpo nunca es HTML: el servidor lo trocea y la app solo pinta bloques conocidos (un enlace que no sea `http(s)`, `tel:` o `mailto:` no se pinta como enlace).
- Servidor falso (`fake/profileEvents.ts`) con 14 eventos (audiencias, plazos, ocultos, rechazada, cuerpo con todos los bloques).
- **Falta**: la inscripción nativa (`Inscribirme` y `Mi inscripción` abren el legado hasta el plan 14), la ficha pública sin sesión (el servidor no la sirve aún), el visor con zoom, el cartel a la izquierda en iPad y las capturas. Pruebas: `activityLogic` (27), `profileEventsFake` (18), `activitiesScreen` (23).

## 2026-11-01 — Comunica familias, plan 12: «Mis datos» y «Datos de Lucía»

- Una sola pantalla (`/comunica/datos/[pid]`; `/comunica/datos` resuelve a quien se ve ahora, `?yo=1` a uno mismo) para las tres audiencias, con los campos, el orden y los textos del plugin (`single_stic_comunica_perfil.php`): datos personales (lo bloqueado, como dato con candado; género, soporte y expedición del DNI si ya los tenemos), contacto (con el aviso del correo `@movimientoconsolacion.com`), dirección, foto, MCM (solo miembros; «Nivel COM» con etapa COM, año de LC con LC Incorporado), información sanitaria y autorizaciones legales.
- Guardar escribe DIRECTO y con conexión, solo lo que cambia, con un `clientId` por guardado; nada de datos ni de salud al disco (`persist: false`, memoria 5 min y 1 min). Las autorizaciones «sin contestar» siguen sin contestar si no se tocan (el plugin las convertía en «no»). Salir con cambios pregunta.
- `?completar=pago`: quien paga y no tiene nombre, apellidos o documento los escribe (solo lo vacío; el documento con su letra) y vuelve al pago.
- Los enlaces del plugin `single_stic_comunica_perfil`, `single_stic_profile`, `single_stic_comunica_laico` y `single_stic_tutor_profile` abren esta pantalla; «Tus datos personales» de monitor y «Mis datos»/«Datos de Lucía» de la portada ya no pasan por la web.
- Servidor falso (`fake/profileDetails.ts`) como el de verdad: secciones por audiencia, `emailNote`, 403 con `pid` ajeno, estricto, contador de escrituras por campo, `identityFill`, salud aparte.
- **Falta**: cambiar la foto desde la app (el servidor aún no recibe fotos) y verlo con el servidor real. Pruebas: `personDetails.test.ts` (33), `profileDetailsFake.test.ts` (24), `datosScreen.test.tsx` (20).

## 2026-11-01 — Comunica familias, plan 11 (base): a quién se ve

- Contrato y servidor falso de `GET /v1/me/profiles` (quien ha entrado y sus hijos; un hijo sin nombre sale igual; el 503 nunca es una lista vacía), con cinco personas de familia y `allowedProfile`, la barrera de las rutas `/profiles/:pid/…` de los planes 12-16.
- `utils/comunica/profiles.ts` (lógica pura), `useMyProfiles`, `useActiveProfile` y `useProfileScope`; lo recordado vive por persona en el cajón `profile` (un id y un booleano) y se borra al salir.
- Pantallas: «¿A quién ves?» (`/comunica/perfiles`, una tarjeta por hijo y la propia; con un evento o inscripción de destino pregunta «¿A quién quieres apuntar?»), la barra «Viendo a · X ▾» con su hoja «Ver como…» (solo con hijos) y `MemberHome` (saludo con × que vuelve al mes, «A quién tienes a tu cargo», actividades según a quién se ve, «Tu perfil»). `ComunicaHome` usa `FamilyHome` para quien no es del equipo y añade `MemberHome` bajo lo del equipo.
- «Hay que elegir» en los enlaces: quien es solo familiar con varios hijos y no ha elegido nunca pasa antes por «¿A quién ves?» cuando abre un evento, una inscripción o un pago. Sin conexión no pregunta.
- Pruebas de pantalla en `__tests__/comunica/familyScreens.test.tsx` (14).

## 2026-10-31 21:00 — Comunica nativa: contra el middleware de verdad y entrar con la cuenta de la app

- Builds (`preview`, `production`) y OTA (preview y producción) apuntan al middleware real
  (`EXPO_PUBLIC_COMUNICA_API`); el área sigue saliendo solo con el Laboratorio Alpha o `comunicaNativa = all`.
- «Entra en tu área»: «Entrar como <correo>» con la cuenta de Google o Apple de la app (sin código). La primera vez
  entra solo; tras «Salir», espera al botón. Los fallos enseñan su código técnico debajo.
- Quien no es del equipo ve «Tu área, de momento en la web» en vez de un error.

## 2026-10-31 20:19 — Expo 58: deslizar para añadir y cierre de las hojas

- **Deslizar una canción del todo ya la añade (o la quita)**, sin tener que tocar el botón que destapa. En gesture-handler 3, `onSwipeableOpen` recibe la dirección hacia la que se movió la fila (`'left'` = se abren las acciones de la DERECHA) y el código seguía con la semántica del `Swipeable` viejo: la fila se quedaba abierta. Igual en la fila de la playlist (deslizar a la derecha para quitar no hacía nada). Una sola traducción, `utils/swipeSide.ts`; test `__tests__/swipeToAdd.test.tsx`, que además vigila que gesture-handler siga con esa semántica.
- **`BottomSheet`: el cierre se completa aunque la animación de salida no avise.** Todo lo que viene después de cerrar una hoja (`onCloseComplete`: abrir el panel secreto tras «Reportar fallitos», las opciones del menú «⋯» de la selección…) colgaba del callback de fin de la animación; si no llega, la hoja se ve cerrada pero el `Modal` sigue presentado, invisible, y lo siguiente no ocurre. Ahora también se cierra por tiempo (lo primero que llegue). Test nuevo en `bottomSheetLifecycle`. Es la explicación más probable del panel secreto que «se cierra sin más» en la build de Expo 58, sin poder verlo en el móvil.

## 2026-10-31 20:05 — Expo 58: arreglos tras la primera build de TestFlight (iconos, pestañas, panel secreto)

Fallos vistos en el móvil con la build de la rama (`docs/planes/PLAN_EXPO_58.md`, paso 10):

- **Iconos en blanco en iOS** (casi todos los `MaterialIcons`). `@expo/vector-icons` carga la fuente al arrancar y, sin ella, pinta un `<Text />` vacío; en Expo 58 esa carga no llegaba (la causa exacta no se pudo ver sin el móvil). Ahora las fuentes van **dentro del binario** (plugin `expo-font` en `app.json`: `MaterialIcons.ttf` e `Ionicons.ttf`) y los iconos se pintan con ellas sin cargar nada: `components/ui/icons.ts` (`MaterialIcons-Regular`/`Ionicons` en iOS, nombre de fichero en Android; en web sigue `@expo/vector-icons`). Los 98 ficheros importan de ahí. Guardarraíl `__tests__/iconFonts.test.ts`: nadie importa `@expo/vector-icons` directamente, `app.json` embebe las dos fuentes y el nombre PostScript de cada .ttf es el que usa iOS. Comprobado con `expo prebuild`: `UIAppFonts` y el proyecto de Xcode las llevan.
- **Volver a una pestaña la devolvía a su portada** (cantoral, Contigo…). Nuestra barra cambiaba de pestaña con `router.navigate('/cancionero')`, que en expo-router 58 va a la ruta de la portada. Ahora despacha `JUMP_TO` al navegador de pestañas, como la barra del sistema (`components/tabs/jumpToTab.ts`). Test con el router real: `__tests__/router/tabSwitchKeepsStack.test.tsx` (falla con el código viejo).
- **Re-tocar Contigo (y Comunica) no volvía a la portada**: no se suscribían al re-tap. Nuevo `useTabReselectToRoot` (`tabBarController.ts`) y guardarraíl `__tests__/router/tabReselect.test.ts`: toda pestaña con pila tiene que hacerlo.
- **Panel secreto**: al acertar la contraseña se desmontaba una hoja y se montaba otra a la vez (dos `Modal` de iOS relevándose, que iOS rechaza en silencio). Ahora es una sola hoja que cambia de contenido.
- Subidas menores: `react-native-nfc-manager` 4.2 (sigue respetando `includeNdefEntitlement: false`), `react-native-qrcode-svg` 6.3.49, `react-native-reorderable-list` 0.18.2, `uniwind` 1.13.1. `react-native-render-html` sin mantenimiento: se queda (solo JS, último release, un componente), anotado en `TODO.md`.
- Requiere build nativo: no llega por OTA.

## 2026-10-31 19:00 — Expo 58: repaso de los pasos 1-4, entrar en subrutas desde otra pestaña y `npm audit fix`

- **Entrar en una subruta desde otra pestaña deja la portada debajo** (`withAnchor`). Con las pestañas convertidas en carpetas, un `router.push('/cancionero/cancion')` o `'/contigo/oracion'` desde fuera de esa pila la dejaba con esa pantalla sola, y «atrás» no tenía adónde volver. Ahora entran con `withAnchor`: la paleta ⌘K y el enlace `/cancion?f=` (cantoral), las rutas sueltas de los avisos (`goToPath`) y el botón de acción del aviso en Inicio, que además pasa por `goToPath` (llega a pestañas que en iOS no están en la barra). Dentro de la propia pila NO se usa: `withAnchor` la reinicia a portada + destino. Test en `cantoralJourney`.
- **`npm audit fix`** (sin `--force`): solo parches de dependencias transitivas (`shell-quote`, `node-forge`, `js-yaml`, `joi`, `qs`, `compression`, `body-parser`, `@xmldom/xmldom`, `launch-editor`, `moment`, `typescript-eslint` 8.72…). De 73 avisos a 63, sin el crítico y de 12 altos a 5. Lo que queda es de herramientas de desarrollo (eslint, jest, CLI de RN) o `@grpc/grpc-js` dentro de Firestore, que la app no usa y que Firebase 13.1 (la última) sigue fijando en `~1.9`. Nada de eso entra en la app.
- Repaso de los pasos 1-4 sin más fallos: `expo install --check` al día, `expo-doctor` 19/20 (solo avisa de que `react-native-render-html` no se mantiene), parches de `patch-package` aplicados, sin llamadas `navigation.navigate('Nombre')` sueltas, Materiales → actividad y `?date=` del calendario coherentes, `usePreventRemove` de Comunica bien usado.

## 2026-10-31 18:00 — Expo 58: el Cantoral pasa a rutas de fichero (ya no queda ningún navegador a mano)

Pasos 5-9 de `docs/planes/PLAN_EXPO_58.md`. Era lo que hacía que la build 60 se cerrara al abrir el Cantoral. **Falta la build de TestFlight y probar en el móvil (paso 10).**

- **`app/(tabs)/cancionero/`**: `_layout.tsx` (el mismo `Stack` con sus cabeceras, la raya amarilla y `SettingsProvider`) + `index` (categorías), `categoria`, `cancion`, `pantalla-completa` y `seleccion`, que re-exportan las pantallas de `app/screens/`. `unstable_settings.anchor = 'index'`: una canción abierta en frío tiene las categorías debajo.
- **Una canción ya no viaja entera por la ruta.** Los params son texto: `filename`, `list`, `currentIndex`, `source`, `firebaseCategory` (y `transpose`/`capoOverride` en pantalla completa). La lista de anterior/siguiente, la canción del líder del coro y la letra viva con un arreglo recién añadido van en un almacén en memoria (`utils/songNavList.ts`, 40 listas); la pantalla las lee con `hooks/useRouteSong.ts`, que si no hay lista (app reiniciada, recarga en web) lee la canción del catálogo `songs`. Si la canción no existe, el detalle lo dice («No encontramos esta canción»).
- **Nombres → rutas** en `utils/eventRoutes.ts` (`cantoralHref`); `openCantoral(screen, params)` (`utils/cantoralNavigation.ts`) sustituye a los `navigation.navigate('SongDetail' | 'SongsList' | 'SelectedSongs' | 'SongFullscreen')` de Categorías, la lista, el detalle (etiqueta → lista, «Ver» la selección), la pantalla completa y «Tu selección». Cerrar la pantalla completa tras pasar de canción usa `router.dismissTo` (el detalle se queda en la canción a la que se llegó).
- **Fuera `utils/pendingSongOpen.ts`**: la paleta ⌘K y el enlace `/cancion?f=` abren la canción en su ruta directamente.
- **Lo que colgaba del stack a mano**, en el `_layout`: re-tap del tab (`router.dismissAll()`, como Más) y el **modo coro esclavo** (`useChoirFollower`). Cambio de comportamiento: antes, con el cantoral en segundo plano, la canción del líder se apilaba sin cambiar de pestaña; ahora navegar al cantoral cambia de pestaña, así que la canción del líder queda pendiente y se abre al volver al cantoral.
- **`freezeOnBlur` fuera** (paso 7) de `AndroidTabsLayout`, `eventStackScreens` y el cantoral: en expo-router 58 «no tiene efecto» (los navegadores lo fijan a `false`). Las pestañas visitadas vuelven a re-renderizar en segundo plano; a vigilar en el móvil.
- **`defaultTab`** (paso 8): sin cambios. Es global, vale `index` y ya no lo leía nadie; si el Panel lo cambia algún día, que Inicio redirija al arrancar.
- **Web en blanco (fallo de la rama, no del cantoral):** en Expo 58 el export estático ya no mete el JS en el HTML; `app/+html.tsx` tiene que pintar `headNodes` y `bodyNodes` de `useServerDocumentContext()`. Sin eso `expo export -p web` daba una página sin un solo `<script>`. Guardarraíl: `__tests__/htmlTemplateAssets.test.tsx`.
- **Tests:** `__tests__/router/cantoralJourney.test.tsx` recorre con el router real categorías → lista → canción → pantalla completa → siguiente → cerrar → atrás → atrás, y abre una canción en frío por su ruta; `routeFoldersWalk` abre cada ruta de `cancionero/`; las listas de pendientes de `tabsMountWithRouter` y `noHandMadeNavigators` desaparecen (la regla queda pelada). 238 suites / 2.707 tests, lint 36 avisos.
- Web verificada con `expo export -p web` + Playwright: las seis pestañas y el recorrido entero del cantoral (incluidas las flechas, la recarga en una canción y `/cancion?f=`).
- Requiere build nativo: no llega por OTA.

## 2026-10-31 12:00 — Expo 58: Fotos, Calendario, Visita del Papa y Más pasan a rutas de fichero

Primer tramo de la migración a navegación por ficheros (`docs/planes/PLAN_EXPO_58.md`). En expo-router 58 el estado de navegación se crea de forma global a partir de las rutas de fichero, y la build 60 se cerraba al abrir por montar navegadores a mano (`createNativeStackNavigator`) dentro de las pestañas. **Quedan Cantoral (paso 5) y lo que se apoya en su stack (paso 6).**

- **Fotos** y **Calendario**: de `fotos.tsx` / `calendario.tsx` a carpetas con `_layout.tsx` + `index.tsx`. Las pantallas viven ahora en `app/screens/FotosScreen.tsx` y `CalendarScreen.tsx` (las reutiliza Más). `CalendarScreen` decide dónde pone el conmutador Mes/Agenda por una prop `variant: 'tab' | 'stacked'` en vez de por el nombre de la ruta, y lee el `?date=` de la URL (ya no de React Navigation).
- **Visita del Papa** (`app/(tabs)/visitapapa/`) y **Más** (`app/(tabs)/mas/`): un fichero de ruta por pantalla (22 en Más, 12 en Visita) que re-exporta la pantalla de `app/screens/`. Los layouts llevan lo que tenían los ficheros viejos: ajustes, botones de acción de evento, barra de color, re-tap del tab (`router.canDismiss()` + `dismissAll()`), vuelta a la raíz al volver de otro tab y el destino pendiente del banner «Evalúa».
- **`utils/eventRoutes.ts`**: único sitio que traduce los nombres de pantalla de siempre (`'Horario'`, `'Fotos'`, `'JubileoHome'`…) a rutas (`/mas/horario`, `/visitapapa`, `/mas/evento`). `masNavigation`, `eventNavigation` y `tabNavigation` siguen hablando en nombres. Las pantallas de evento navegan con `useEventNavigation()`; la raíz (`/mas` o `/visitapapa`) la da `EventBaseContext`.
- **Los params de ruta son texto.** `initialDayIndex` se lee como número desde la URL, y `MaterialPages` ya no recibe el objeto `actividad`: recibe `dia` y `act` (posiciones) y lo lee de la caché de `materiales`.
- **`renderEventScreens()` devuelve un array, no un fragmento**: el `Stack` de expo-router 58 recorre los hijos con `Children.toArray`, que no aplana fragmentos, y habría reventado en el móvil.
- **Comunica** (de `main`) sobre Expo 58: su layout usa `unstable_settings.anchor`, y «salir con cambios sin guardar» pasa de `beforeRemove` (ya no existe en el mapa de eventos) a `usePreventRemove` en las cuatro pantallas.
- **Guardarraíles** (`__tests__/router/`): `tabsMountWithRouter` y `routeFoldersWalk` montan las pestañas y abren **cada ruta** de `mas/` y `visitapapa/` con `renderRouter` (router real), y fallan ante avisos de rutas; `noHandMadeNavigators` prohíbe `createNativeStackNavigator` en `app/` con una lista de pendientes que solo puede encogerse (hoy: Cantoral). `tabNavigationInvariants` pasa a comprobar los ficheros de `mas/`.
- Jest: `standard-navigation` en `transformIgnorePatterns`. Lint: 36 avisos (bajan los de `mas.tsx` y `visitapapa.tsx`).
- **Pendiente de probar en dispositivo:** re-tap de pestaña en Más y Visita, volver al tab del evento, el banner «Evalúa», abrir un día del calendario desde Home en iOS (entra por `/mas/calendario?date=…`), Materiales → actividad, `freezeOnBlur` (sin tocar, ver paso 7).
- Requiere build nativo: no llega por OTA.

## 2026-10-29 23:30 — Área nativa de Comunica: repaso antes de pasar a `main`

Recorrido automático con el servidor falso (monitor, coordinación y varias
delegaciones: 56 pantallas y 350 botones). Ninguna pantalla rota. Arreglado:

- **Pantallas en el esqueleto para siempre al abrirlas en frío** (enlace,
  aviso o recargar la web): resumen de grupos, árbol de «Pasar lista» e
  historial. La pantalla pedía sus datos antes de que la sesión acabara de
  restaurarse y el `clear()` del cambio de persona la dejaba huérfana. Ahora
  lo que no se ve se borra y lo que se ve se reinicia y se vuelve a pedir
  (`forgetPreviousPerson` en `ComunicaAreaProvider`). Test:
  `areaProviderColdLink.test.tsx`.
- Servidor falso: al recargar, `twoDelegations` y `coordinationCom2` volvían a
  la pantalla de entrar (el token se reconocía con `[a-z]+`).
- «1 grupos» → «1 grupo» en la portada y el árbol.
- La fila de pasar lista ya no pinta un `<button>` vacío alrededor del suyo en
  web (en el móvil sigue siendo un botón para VoiceOver, con sus acciones).
- Al traer `main`: vuelve `components/ui/StatCard.tsx`, que `main` había
  borrado por estar sin uso y que usa el resumen de Coordinación.

## 2026-10-29 18:00 — Expo 58 (React Native 0.88, React 19.3) y dependencias mayores

- **Expo SDK 57 → 58** (`expo install`): React Native 0.88, React 19.3, Reanimated 4.7, worklets 0.13, **gesture-handler 3**, `@sentry/react-native` 8, expo-router 58, `jest-expo` 58 + Jest 30. Además `firebase` 13, `chordsheetjs` 18 y `@aptabase/react-native` 0.6. `async-storage` se queda en 2.2 (Expo 58 lo sigue fijando ahí).
- **`runtimeVersion` 2.1.0 → 2.2.0.** Por el cambio de SDK: los binarios de la 2.1 (SDK 57) dejan de recibir las OTA que se publiquen desde esta rama. La `version` de la app sigue en 2.1.0.
- **Node 24 en los workflows** (verify, OTA, build de tienda y deploy web): `@expo/cli` 58 pide Node ≥ 22.13 y firebase 13 ≥ 24.12. El de reglas de Firebase sigue en 20.
- **Navegación (expo-router 58):** `createNativeStackNavigator` se importa de `expo-router/native-stack`; `initialRouteName` ya no es prop de los layouts (`contigo` usa `unstable_settings.anchor`); `Tabs` de Android y web ya no reciben `initialRouteName={defaultTab}` (en iOS no se usaba, así que `defaultTab` ≠ `index` no se respeta en ninguna plataforma); `initialParams` desaparece: el `eventId` de la pestaña de la Visita del Papa viaja por `EventIdContext` (`hooks/useCurrentEvent.ts`).
- **Filas deslizables:** `Swipeable` ya no existe en gesture-handler 3. `SongListItem`, `PlaylistRow` y `NotificationListItem` pasan a `ReanimatedSwipeable` con un componente nuevo, `components/ui/SwipeActionContent.tsx` (acciones animadas con Reanimated).
- **RN 0.88:** refs con `ScrollViewInstance` / `TextInputInstance` / `ViewInstance`; fuera `backgroundColor` y `translucent` de `StatusBar`; `ListEmptyComponent` sin `null`; `StyleSheet.create<T>` con `type` en vez de `interface`.
- **Parches** (`patch-package`): `react-native-webview` 14.0.1 (`WebView<P = undefined>` volvía `never` las props en TypeScript) y `expo-native-compact-tabs` (tipo de `ScrollView`).
- **Tests:** el test de DOM pasa a `*.dom.test.ts` y corre en un proyecto Jest propio (`jsdom`, sin React Native), porque el setup de RN 0.88 redefine `window`; resolver de tests de Reanimated en lugar del de worklets; `jestSetup` de gesture-handler y mock oficial de worklets; `react-test-renderer` 19.3 declarado a mano (ya no lo trae `jest-expo`) y fuera de `overrides`; registro de assets mockeado en `jest.setup.js`.
- Sin cambios de comportamiento a propósito. **Pendiente de probar en dispositivo:** navegación y tabs (iOS/Android), deslizar filas (cantoral, selección, notificaciones), animaciones, login con Firebase y que `freezeOnBlur` (la guía de expo-router 58 dice que se quite, pero los tipos lo siguen aceptando) siga congelando las pestañas.
- Requiere build nativo: no llega por OTA.

## 2026-10-29 13:00 — Dependencias al día dentro de Expo 57

- `npx expo install --fix`: `expo` 57.0.31, `expo-router` 57.0.29, `expo-notifications` 57.0.24, `expo-updates` 57.0.26, `expo-dev-client`, `expo-linking`, `expo-network`, `expo-observe`, `expo-sharing`, `expo-splash-screen`, `jest-expo`. Más parches: `google-signin` 16.2.0, `heroui-native` 1.0.11, `prettier`, `eslint-plugin-prettier`, `@types/node`.
- Sin cambios de código: tipos, lint (38 warnings, los mismos) y los 2209 tests siguen igual.
- **Sin tocar a propósito** (saltos mayores que piden decisión y prueba en dispositivo): Expo 58, `@sentry/react-native` 8, `firebase` 13, `eslint` 10, `jest` 30, `react` 19.3, `chordsheetjs` 18, `@react-native-async-storage` 3.
- Requiere build nativo: no llega por OTA.

## 2026-10-29 12:00 — NFC: sin entitlement NDEF (Apple rechazó el build 58 con ITMS-90778)

- App Store Connect rechazó la 2.1.0 (build 58): con SDK 26.5 y mínimo iOS 16.4 el entitlement `com.apple.developer.nfc.readersession.formats` ya no admite `NDEF`. En el plugin de `react-native-nfc-manager` (`app.json`), `includeNdefEntitlement` pasa a `false`, así que el entitlement queda solo con `TAG`.
- Consecuencia: la lectura de etiquetas se hará con sesiones de tipo TAG (`NfcManager.requestTechnology`), no con la sesión NDEF del sistema. Todavía no hay código que use NFC.
- Requiere build nativo nuevo (build > 58): no llega por OTA.

## 2026-10-29 00:30 — Área nativa de Comunica: varias delegaciones (plan 17, rama `claude/area-nativa-17-delegaciones`)

- Quien colabora con otra delegación además de la suya (coordina o lleva un
  grupo allí) elige con cuál trabaja en un selector arriba de «Hoy», Grupos y
  fichas y Coordinación. Solo sale con más de una; se recuerda por persona y
  se borra al salir.
- Todo lo de equipo va con esa delegación (cabecera
  `X-Comunica-Delegation`); lo personal, con la de la ficha. Cada delegación
  tiene su caché, y una lista guardada en el móvil sube con la delegación con
  la que se marcó aunque luego se cambie el selector.
- Un enlace o un aviso a un grupo de otra de tus delegaciones cambia el
  selector solo.
- Servidor falso: `delegaciones@ejemplo.org` (Villaclara y Puerto Alto).

## 2026-10-28 23:30 — Área nativa de Comunica: avisos en el móvil y compartir un evento (plan 08, rama `nuevoComunicaChulo`)

- **Avisos del área** («¿Has pasado lista?», «Novedades en tu grupo» y
  «Tienes N listas sin subir»): el móvil se registra en el servidor del área
  (`POST /v1/devices`, por la cola) cuando hay sesión, permiso y token, y se
  da de baja al salir. Lo hace `components/comunica/ComunicaBackground.tsx`,
  montado en la raíz (`app/_layout.tsx`); solo con el área nativa encendida y
  nunca en web.
- **Dos canales de Android nuevos**, `comunica-listas` (HIGH) y
  `comunica-grupos` (DEFAULT), sin categoría del Panel. No se pueden quitar
  nunca: lo vigila un test.
- `usePushNotifications` atiende primero los avisos con `source: 'comunica'`:
  no van a la campana, refrescan la portada del área y al tocarlos la app
  decide el destino (marcar ese grupo, la ficha del grupo o la portada).
- **Aviso local** «Tienes N listas sin subir» al dejar la app con listas en la
  cola (a la hora; de noche, a las 8:30).
- **«Avisos en este móvil»** en «Tu cuenta»: el permiso, tres interruptores y
  los ajustes del sistema. La portada del área invita a activar los avisos.
- **Compartir un evento**: el texto ya escrito («Convivencia COM · sáb 14 y
  dom 15 de noviembre · Benicàssim · Apúntate hasta el 5 de noviembre:
  enlace») con el botón «Compartir» en la cabecera de la pantalla del evento
  (plan 07).
- Laboratorio Alpha: «Simular aviso» para probar los destinos sin servidor.
- `session.ts` gana `addBeforeSignOut` (lo que se hace con la sesión viva al
  salir, con 3 s de tope).

## 2026-10-28 21:00 — Área nativa de Comunica: pasar lista en un evento (plan 07, rama `nuevoComunicaChulo`)

- **Eventos**: nueva pantalla para elegir en qué evento pasar lista (los de
  hoy en tarjeta, próximos y ya pasados del curso; buscador con más de 8). La
  tarjeta del evento de hoy y la fila «Pasar lista en un evento» de la portada
  de Pasar Lista dejan de abrir la web y van a lo nativo.
- **La lista del autobús**: los inscritos por etapa y curso, las otras
  delegaciones detrás con su pastilla, los monitores plegados y «No van» al
  final. Chips por curso pegados arriba, buscador sin acentos, el mismo gesto
  de marcar que los grupos y «Están todos» solo sobre lo que se ve.
- **Sin cobertura**: se marca y se guarda igual; la cola lo sube al volver la
  red. Si el evento no tiene días en el CRM, el servidor crea la lista de hoy
  al guardar (una sola, aunque llegue dos veces).
- **Grupos de actividad** (patrullas, habitaciones… de Comunica Tools):
  pestañas de solo lectura («7/8 plazas», «Sin patrulla», monitores arriba) y
  «Pasar lista por patrullas» / «de este grupo», que es la misma lista del
  día partida por grupos.
- Contrato `GET /v1/events`, `GET/PUT /v1/events/:id/roll` y su servidor
  falso (eventos generados contra «hoy»; mando «la relectura falla» en el
  Laboratorio). Componentes comunes nuevos: `FilterChips`, `SearchField`.
  Sin paquetes nuevos.

## 2026-10-28 20:30 — Área nativa de Comunica: «Mis datos de monitor» (plan 09, rama `nuevoComunicaChulo`)

- **Pantalla nueva** `comunica/yo/monitor`: trayectoria, formación,
  voluntariado, el certificado de delitos sexuales (Automático / Manual) y los
  títulos, con los campos, el orden y los textos del plugin. Se llega desde
  «Tu cuenta» (solo monitores), desde el aviso de «Hoy» y por cualquier enlace
  del plugin a «Mis datos de monitor».
- **Guardar** va por la cola de escrituras (`me.monitor`): sin cobertura se
  queda en el móvil y sube sola; cada entrada lleva todo lo pendiente. Salir con
  cambios sin guardar pregunta.
- **Subir títulos y certificados** con foto, galería o archivo (PDF, JPG o PNG
  hasta 6 MB, comprobado antes de subir): **directo, con conexión, sin pasar
  por la cola** — el archivo no se queda en el móvil y la copia del selector se
  borra al subir y al salir. Usa `expo-image-picker`, `expo-document-picker` y
  `expo-file-system`, ya en la build 2.1 (nada nativo nuevo).
- **Aviso del certificado** («Te falta subir tu Certificado de Delitos
  Sexuales») arriba de la pantalla y en la portada «Hoy», solo a monitores que
  eligieron «Manual» y no lo han subido.
- Contrato nuevo: `GET`/`PATCH /v1/me/monitor` y `POST /v1/me/documents`
  (`docs/contratos/COMUNICA_API.md`), con el servidor falso. Piezas de
  formulario reutilizables en `components/comunica/comun/form/`.

## 2026-10-28 18:00 — Área nativa de Comunica: Coordinación entera (plan 06, rama `nuevoComunicaChulo`)

- **Coordinación** nativa: lo que falta (la reunión sin pasar), «Lista de
  monitores», «Reuniones de programación», «Resumen de grupos» y **Tu
  equipo** con buscador en la cabecera: «Sin grupo» (con «Vincular»), Apoyo,
  por etapa y, plegados, los monitores de grupos que no pasan lista.
- **Lista de monitores**: la misma fila y la misma hoja que pasar lista, una
  por etapa; arranca en verde y se marca a quien no vino. Los de Apoyo y otros
  grupos salen con «-» y solo se apuntan si se tocan (como el plugin desde el
  25/10). Se guarda por la cola y se relee del servidor.
- **Reuniones de programación**: la lista del curso y «Nueva reunión»
  (nombre, día, hora y duración).
- **Resumen de grupos**: tarjeta por etapa, la última sesión con qué listas
  faltan (cada una abre esa lista), la tira de cada grupo y los datos por
  revisar.
- **Ficha del monitor**: contacto, sábados, reuniones y las listas de sus
  grupos, sus grupos, por dónde ha pasado, el papeleo y los seguimientos (que
  nunca se guardan en el móvil; sobre uno mismo no existen).
- «Hoy» lleva el bloque de Coordinación también a acompañamiento, y en
  Grupos y fichas el nombre de un monitor abre su ficha.
- El botón «Guardar» de las listas es ya la acción principal con el degradado
  de Comunica. Plan nuevo, el 17: varias delegaciones.

## 2026-10-28 13:30 — Área nativa de Comunica: arreglos de la revisión y almacén cifrado (rama `nuevoComunicaChulo`)

- **Salir o cambiar de persona** apaga la cola de escrituras antes de borrar
  nada: ya no puede subir lo de una persona con la sesión de otra. Un enlace
  de otra persona intenta subir lo pendiente y avisa de lo que se perdería
  (también en web).
- **Sin cobertura** la lista queda «Guardada en el móvil» y sube sola al
  volver la red, sin gastar intentos; los textos distinguen CRM caído y
  atascada. Un rechazo definitivo ya no se reenvía en cada arranque.
- **Datos en el móvil**: la caché, la cola y los borradores del área van a una
  base de datos **SQLite cifrada** (SQLCipher, clave en el llavero) y el token
  de refresco al **llavero**. Lo que hubiera en AsyncStorage se pasa solo. En
  web, como antes.
- La salud y los datos personales no se guardan nunca aunque una consulta
  venga mal marcada; el token solo va a fotos de nuestro servidor; el enlace
  de un token caduca a los 2 minutos; la sesión revocada vuelve a la puerta.
- Guardarraíles nuevos: ningún token ni pase en los logs; nada nativo del área
  en el bundle de web.

## 2026-10-28 13:30 — Notificaciones y botones del panel: los tabs de «Más» en iOS ya se abren

- Una notificación (al tocarla o desde el centro de notificaciones) o un botón de acción del panel que apunta a un tab (`/calendario`, `/fotos`, `/comunica`…) usaba `router.push` directo. En iOS, si ese tab no está en la barra (perfil con 6+ tabs o evento en curso), no hacía nada. Ahora pasa por `goToPath` (`hooks/useTabNavigation.ts`), que entra por «Más» y arrastra la fecha del calendario. Las rutas que no son la raíz de un tab siguen como antes.
- `utils/tabNavigation.ts`: nueva `parseTabPath`. Tests en `tabNavigation.test.ts` y `useTabNavigation.test.tsx`.

## 2026-10-28 10:30 — Paquetes nativos del área privada en la 2.1 (aún sin usar)

- Añadidos `expo-secure-store`, `expo-sqlite` (con SQLCipher), `expo-local-authentication`, `expo-intent-launcher` y `expo-image-picker` con sus plugins en `app.json`, para que el área privada nativa pueda llegar luego por OTA sobre la 2.1. Todavía no hay código que los use.
- Textos de permisos en castellano: Face ID, fotos y cámara. El de la cámara ahora cubre el escáner QR y las fotos de documentos (los dos plugins escriben la misma clave). Micrófono del selector de fotos desactivado.
- Requiere build nativo: no llega por OTA.

## 2026-10-26 07:38 — Área nativa de Comunica: lo que faltaba en este registro (rama `nuevoComunicaChulo`)

Apunte de reconciliación: cambios del 24/10 que no se anotaron aquí.

- **Pasar Lista completo** (plan 04): portada con la cola del móvil, el evento
  de hoy y el bloque de coordinación; árbol de grupos con buscador; historial;
  marcar con selector de fecha, hoja de estados y motivo, «Sin registro» y
  rachas; guardar con borrador, cola y comprobación de lo releído.
- **Decisiones aplicadas** tras la revisión del 24/10: quitar una marca la
  borra en el CRM (`desmarcar`); la próxima sesión se puede pasar si no ha
  empezado ninguna (`futuras`); la ficha enseña la salud aunque la marca de las
  listas no (`salud-no`); territorio «Comunica» con acento violeta y el
  degradado solo en la acción principal (`ComunicaColors`).
- **Arreglos**: marcas que se perdían al salir con «Guardar»; estados de carga
  dentro de la pantalla; táctiles de 44 pt; la web del plugin ya no queda
  tapada; confirmaciones también en web; los datos del acceso ya no viajan en
  la URL.
- **Coordinación** (plan 06), empezado: contrato, servidor falso y reglas puras.
  Las pantallas, sin hacer (ver `docs/planes/area-nativa/ESTADO.md`).

## 2026-10-24 11:30 — Comunica: el servidor falso sale del perfil `production` de EAS

- `EXPO_PUBLIC_COMUNICA_API=fake` ya no va en el perfil `production` de
  `eas.json`: una build de tienda desde `main` habría encendido el área nativa
  con datos inventados. Para las builds de prueba con el área nativa y el
  servidor falso hay un perfil propio, `production-comunica-falso` (extiende
  `production`). Un test (`__tests__/comunica/easProfiles.test.ts`) impide
  volver a meterlo en `production`.

## 2026-10-24 09:20 — Área nativa de Comunica: Grupos y fichas y la ficha del participante (rama `nuevoComunicaChulo`)

- **Grupos y fichas** (plan 05, `/comunica/grupos`): la gente de la
  delegación sin pasar lista, en Grupos, Cursos y A-Z, con buscador, chips
  por curso, fotos, marcas («No se va solo/a», «Sin fotos», «Alergia o
  tratamiento», que abre la salud), la tarjeta de quien no tiene grupo y, a
  coordinación, **«Vincular»** a un grupo (por la cola, con confirmación).
  Pantallas nuevas: un grupo, «Sin grupo» y **la ficha del participante**
  (contacto con botones al tutor 1, asistencia con cuadraditos y eventos,
  avisos de comportamiento con alta por la cola, pañuelo, autorizaciones y
  datos personales). Se llega desde la portada, el pie del árbol y la hoja
  de marcar (con la sesión).
- **Datos**: rutas nuevas del contrato (`/v1/people`, `/v1/groups/:id`,
  `/v1/people/:id`, `/personal`, avisos, pañuelo y vincular); la salud pasa
  a ir por campos. Ni la salud ni los datos personales se guardan en el
  móvil; las fichas y fotos de tus grupos se precargan con conexión.
- **Salir vacía la caché de fotos de `expo-image`** (también las demás
  imágenes de la app, que se vuelven a bajar).
- Laboratorio Alpha: mando «Curso cerrado».

## 2026-10-24 05:30 — Área nativa de Comunica: enlaces y salto a la web (rama `nuevoComunicaChulo`)

- **Cualquier enlace de Comunica abre la app** donde toca (plan 10): con un
  destino (`internalpage`), la pantalla nativa si existe o el área privada en
  la WebView en esa página con la sesión puesta (pase de 2 minutos); con el
  token del plugin, en la nativa se canjea por una sesión y pregunta si el
  enlace es de otra persona; en el legado, como siempre. Mapa de todas las
  páginas del plugin en `services/comunica/links.ts`.
- **Android**: `intentFilters` con `/ap`, `/app`, `/area-privada`,
  `/actividades` y `/` del dominio de Comunica (nativo: entra en la 2.2).
  En iOS lo decide el fichero que sirve el plugin, cambiado en su rama
  `nuevoComunicaChulo` (sin desplegar).
- `global.comunicaNativa` en el seed de `/profileConfig` (`"alpha"`).

## 2026-10-24 04:30 — Área nativa de Comunica: entrar con código y cola de escrituras (rama `nuevoComunicaChulo`)

- **Acceso nativo** (plan 02): «Entra en tu área» con el correo de la cuenta
  de la app ya puesto (o el DNI), código de 6 cifras, «¿Quién eres?» si el
  correo es de varias fichas y «Tu cuenta» con «Salir». Sesión con token de
  acceso en memoria y de refresco que rota (`services/comunica/session.ts`).
  Con el servidor falso el código es `123456`.
- **Cola de escrituras y caché en el móvil** (plan 01): guardar una lista va
  al móvil al instante y sube sola (al reconectar, al volver la app, al abrir
  el área), con su estado en pantalla. Lo marcado se guarda a cada toque. La
  caché se guarda por persona (nunca la salud) y salir lo borra todo. Sobre
  AsyncStorage hasta que llegue `expo-sqlite` con la 2.2.
- La build de TestFlight lanzada desde esta rama lleva el servidor falso
  (`eas.json`, perfil `production`). _Corregido a las 11:30: ahora va en un
  perfil propio, `production-comunica-falso`._

## 2026-10-24 02:00 — Área privada nativa de Comunica: cimientos con datos inventados (rama `nuevoComunicaChulo`)

Primeros planes de `docs/planes/area-nativa/` (00, parte del 01 y del 03, y un
primer corte del 04), **solo visibles con el Laboratorio Alpha** y sin tocar
nada del CRM:

- **Contrato y servidor falso** (`services/comunica/`): esquemas zod de lo que
  la app y el futuro `mcm-comunica-api` se piden (`docs/contratos/COMUNICA_API.md`),
  cliente HTTP con errores tipados y un servidor falso en memoria con datos
  inventados (dos delegaciones ficticias, grupos, chavales, sesiones de los
  sábados, listas, rachas), autorización por delegación y rechazos de Pasar
  Lista. Se elige con `EXPO_PUBLIC_COMUNICA_API` (`fake` en desarrollo y en la
  OTA del canal preview; en producción, sin variable, el área nativa no se
  enciende).
- **Navegación**: `app/(tabs)/comunica.tsx` pasa a ser la carpeta
  `app/(tabs)/comunica/` con su `Stack`. La puerta (`index`) enseña la WebView
  de siempre salvo con el modo alpha (o `global.comunicaNativa: "all"` en
  `/profileConfig`; `"off"` la apaga para todos). Rutas nuevas: `lista`,
  `web` (el legado) y `muestra`.
- **Pantallas**: portada «Pasar lista» (atajo a tu grupo, «Te faltan N
  listas», tus otros grupos, por etapa) y pantalla de marcar (tocar = vino/no
  vino, mantener = las cuatro marcas y el motivo, «Han venido todos», «Sin
  registro»), con los componentes del área en `components/comunica/comun/` y
  su tema provisional en un solo fichero (`theme.ts`, pendiente de la decisión
  `territorio`).
- **Laboratorio Alpha**: panel «Comunica nueva» con los mandos del servidor
  falso (entrar como monitor/coordinación/acompañamiento/otra delegación,
  reloj, sin conexión, CRM caído, lento) y acceso a la WebView para comparar.
- **Dependencias**: `zod` y `@tanstack/react-query` (JS puro).

## 2026-10-19 12:00 — Módulo NFC instalado (aún sin usar)

- Añadido `react-native-nfc-manager` y su plugin en `app.json` (permiso NFC + entitlement NDEF en iOS) para que el próximo build nativo ya lo incluya. Todavía no hay código que lo use.
- Requiere build nativo: no llega por OTA.

## 2026-10-17 13:30 — Pulido de octubre: rendimiento, Android, web, Contigo y limpieza

Ejecutados los 12 paquetes de `PLAN_PULIDO_2026_10` (archivado). Lo que queda
está en `mcm-app/TODO.md` («Restos del pulido de octubre»).

- **Datos**: `useFirebaseData` sirve la caché en memoria en el primer render
  (adiós al «Cargando canciones…» al abrir cada categoría) y expone
  `refresh()`. El contador de notificaciones no leídas ya no descarga
  `/notifications` una segunda vez (`getUnreadNotificationsCount` recibe el
  histórico del contexto).
- **Cantoral**: esqueleto de carga (`ListSkeleton`), pull-to-refresh en la
  portada, vacíos «Sin conexión»/«Sin resultados» unificados, la pantalla de
  seleccionadas pasa a llamarse **«Tu selección»**, toast «Añadida» con «Ver».
- **Canción**: la pantalla no se apaga en el detalle ni en pantalla completa
  (`useKeepAwakeWhileFocused`); transponer o cambiar la notación **no recarga
  la hoja ni vuelve arriba** (`utils/songDisplayBridge.ts`); **mapa de la
  canción** («1 · E · 2 · E×2», ajuste «Mapa», apagado de serie); iconos de la
  cabecera legibles en Android.
- **Android**: la barra flotante ya no tapa el final de las pantallas
  (`useTabBarPaddingBottom`); las hojas inferiores esquivan el teclado; atrás
  del sistema paso a paso en onboarding y encuestas, y en el menú de la canción
  y los WebViews de Panel/Gestión; háptica del sistema en vez del Vibrator;
  headers de Contigo y de eventos legibles; pestañas en segundo plano
  congeladas (`freezeOnBlur`); un `file://`/`content://` aterriza en el
  cantoral. **Fotos desde «Más» monta la misma `FotosScreen` del tab
  (`AlbumListScreen` borrada).**
- **Pantalla ancha**: las hojas inferiores van centradas a 560 px en web y
  iPad (`sheetMaxWidth`).
- **Web**: paleta ⌘K/Ctrl+K que busca y abre canciones; ruta nueva
  **`/cancion?f=<fichero>`** (F5 conserva la canción, enlace compartible);
  título de pestaña por pantalla; atajos de teclado en el detalle; pantalla
  completa del navegador (F), pedal sin clic previo; «Imprimir» una canción;
  **Sentry fuera de la web** (`utils/sentry.web.ts`, bundle inicial de 8,2 a
  6,7 MB); `react-native-render-html` a demanda; el service worker (v4) poda
  bundles viejos y no cachea errores; zoom con pellizco permitido.
- **Contigo**: el dorado como texto pasa a `accentText` (contraste);
  examen del día que dice si ya está guardado y no guarda en blanco; tiempo de
  oración de 5 en 5 con pulsación mantenida y arranque en la última duración;
  celebración sobria al cerrar los tres hábitos del día; confirmación al quitar
  un guardado con subrayados.
- **Home y Más**: accesos rápidos con el color de su pestaña; `/notifications`
  y la hoja de la campana comparten tarjeta (categoría y hasta 3 botones); la
  hoja navega con los alias del panel.
- **Eventos**: el lema sale de `EventConfig.motto` (solo la Visita del Papa lo
  tiene); tinta sobre el tinte del evento por contraste real.
- **Carismochito** (dentro del laboratorio): no se asoma en la Revisión ni en
  la hoja de canción, se puede salir sin agitar, el acelerómetro se pausa en
  pantallas de lectura y el icono de Android revierte al salir.
- **Arranque y animación**: el splash nativo se queda hasta saber si toca la
  bienvenida (`utils/splashGate.ts`, tope 3 s); el scroll de pestañas ya no
  salta al hilo de JS en cada fotograma; muelles con token; trinquete nuevo
  `__tests__/noLooseMotion.test.ts`.
- **Nativo** (`[skip-ota]`): icono de notificación monocromo y
  `monochromeImage` de Android; los enlaces `mcmapp://` abren la app con el
  icono de Carismochito; fuera `web.meta`/`web.manifest` de `app.json`.
- **Limpieza**: borrados `StatCard`, `TeaserCard`, `GlassFAB`, `TopColorBar`,
  `.jules/`, `.gemini/`, tokens y scripts muertos; cuarentena en
  `/_para-borrar/`; docs al día y `docs/desarrollo/OTA.md` nuevo.
- **Repo del cantoral** (rama homónima): fuera los 481 backups versionados y
  duplicados; los `songs-vX.json` pasan a ser **solo Firebase** (el workflow ya
  no los commitea); botones de exportar y guardar versión en el admin;
  Benedictus renombrado a `.cho`; `mcm-sheet.js` regenerado.

## 2026-10-16 23:40 — Buscador del cantoral sin tildes y auditoría de pulido

- **Buscador del cantoral**: ya no distingue tildes — «senor» encuentra
  «Señor» y «jesus», «Jesús» (`foldForSearch` en `utils/songTags.ts`).
- **Rendimiento de la lista de canciones**: las etiquetas destacadas de cada
  fila salen del mismo array entre renders, así que el `React.memo` de
  `SongListItem` vuelve a servir y teclear en el buscador ya no repinta todas
  las filas.
- **Auditoría de pulido** (rendimiento, Android, web/iPad, diseño, animación,
  limpieza de los dos repos y Carismochito): 184 hallazgos verificados y
  repartidos en 12 paquetes, en `docs/planes/PLAN_PULIDO_2026_10.md`.

## 2026-10-11 12:00 — Comunica: la cápsula atrás/adelante se oculta si la web trae barra fija abajo

`ComunicaScreen` escucha `{type:'sticpa:barra', abajo}` desde la web: con `abajo: true` oculta la cápsula (iOS y Android) e inyecta la clase `sticpa-app-sin-flechas` y `--stic-app-tabbar`; con `false` o al empezar otra navegación lo deshace. Contrato en `docs/contratos/COMUNICA_WEBVIEW.md` §4.b.

## Formato

```

## YYYY-MM-DD HH:MM — Descripción breve
- Qué cambió y por qué
- Archivos principales afectados
```

> **Incluid siempre la hora** (formato 24h, hora española) además de la fecha:
> con varios cambios el mismo día es la única forma de saber el orden.
> Entrada nueva SIEMPRE arriba del todo (orden cronológico inverso).

---

## 2026-10-10 19:02 — Cantoral: repaso de diseño (onboarding, etiquetas, pantalla completa)

- **Pantalla completa**: los controles (‹ ›, atril, play) se apagan solos a
  los 3,5 s y vuelven con cualquier toque o tecla; la ✕ solo se atenúa
  (`hooks/useImmersiveChrome.ts`, `FS_TOUCH_JS` en `utils/songDocument.ts`).
  Con lector de pantalla no se esconden.
- **Arreglo**: los `{arr:}` multiplicaban dos veces el tamaño de la letra y,
  con la letra grande o en pantalla completa, salían más grandes que ella.
- **Onboarding**: estribillo en una fila (antes 3 + 2), paso de etiquetas con
  «Destacadas» (★) y «Ocultas» (tachadas) explicados, y en el móvil ese paso
  ocupa toda la pantalla; fundido entre pasos; textos corregidos (no hay
  ningún botón «Aa»).
- **«Letra y vista»**: las cinco variantes del estribillo en una fila.
- **Listas**: la etiqueta ★ va en una pastilla pequeña (en texto suelto
  parecía un segundo autor). `TagChip` gana icono delante, tachado y área de
  toque de 44.
- **Etiquetas del cantoral** (otro repo): nombres con tildes en el catálogo.

---

## 2026-10-10 18:20 — PDF de la playlist con la hoja nueva

- `utils/playlistPdfHtml.ts` pinta cada canción con la hoja de la app
  (`buildSheet` + `SHEET_CSS`) en vez de `HtmlDivFormatter`: estribillo con
  su estilo, números de estrofa, intros, avisos de «revisar acordes» fuera de
  la letra y el texto escapado.
- Ni estrofas ni estribillos partidos entre páginas; una canción más larga
  que una página ya no salta entera a la siguiente
  (`estimateSongHeightPt`).
- `ExportPdfModal`: «Estribillos repetidos en una línea» y «A dos columnas».
- Admin del cantoral (otro repo): el editor Visual se parece a la app y
  lleva el móvil al lado; arreglado que las intros salieran como un «1».

---

## 2026-10-10 18:00 — Etiquetas: esconder canciones de otro carisma y ★ destacadas

- **Esconder sus canciones**: en «Etiquetas → Editar → Ocultar», una casilla
  nueva (`settings.hideHiddenTagSongs`) quita de las categorías las canciones
  con alguna etiqueta oculta (siguen en el buscador y en la
  pantalla de la etiqueta). La lista avisa con «N escondidas · Ver».
- **★ Destacar** (`settings.featuredTags`): segundo modo de «Editar». Las
  marcadas salen, discretas, bajo el autor en las filas de las listas.
- El paso «Tus etiquetas» del onboarding del cantoral explica las dos cosas.
- `utils/songTags.ts` (`withoutHiddenTagSongs`, `featuredTagsOf`, con tests),
  `hooks/useSongListTags.ts`, `components/song-tags/HiddenSongsNote.tsx`.
  Detalle en `docs/funcionalidades/ETIQUETAS.md` §3.2.

---

## 2026-10-10 17:48 — Pantalla completa: mismo tono, pasar de canción y coro

- **Bug**: la pantalla completa pintaba siempre la canción en su tono
  original aunque la estuvieras viendo transportada (y sin la cejilla
  cambiada). Ahora entra con el tono y la cejilla de la playlist o del
  detalle (`utils/fullscreenSong.ts`, con tests).
- **Pasar de canción sin salir**: ‹ › con «3 / 8», deslizar, flechas, y en
  modo atril el pedal pasa de la última página a la siguiente canción. Al
  cerrar, el detalle se queda en la canción a la que se ha llegado.
- **Coro**: quien escucha ya no sale de la pantalla completa cuando el líder
  cambia de canción: la sigue dentro. El líder publica las que pasa.
- **Entrada**: botón ⛶ en la cabecera de la canción (antes solo en «⋯»).
- **Web**: la letra en un iframe, con la maquetación nueva y modo atril.
- La WebView de la pantalla completa ya no acepta navegar a otros orígenes
  (igual que la del detalle).

---

## 2026-10-10 16:31 — El admin del cantoral pinta las canciones con el código de la app

- `utils/songDocument.ts`: el documento HTML de una canción, puro (sin React
  ni React Native), sacado de `useSongProcessor`, que ahora solo guarda el
  estado. Letras de la canción a `constants/songFonts.ts`.
- `utils/songDocumentBundle.ts` + `npm run build:sheet-bundle` (esbuild, nueva
  dependencia de desarrollo): empaqueta la hoja en
  `mcmapp-cantoral/scripts/admin/static/mcm-sheet.js` para la vista previa del
  admin (móvil / iPad, al lado del editor Raw). Hay que regenerarlo al
  cambiar la hoja.
- Test `songDocumentBundle.test.ts`: el paquete pinta byte a byte lo mismo que
  la app, con sus mismos valores por defecto, y se puede empaquetar.

---

## 2026-10-10 01:30 — Cantoral: onboarding y estribillo en negrita de serie

- **Onboarding del cantoral** (`components/song-onboarding/CantoralOnboarding.tsx`):
  la primera vez que se entra en el cantoral, y siempre con el «?» nuevo del
  header, pregunta si tocas o cantas (y DO RE MI / C D E), vista completa o
  compacta, estilo del estribillo, letra, números y aire, y qué etiquetas
  quieres a mano. Cada opción se ve al momento sobre una canción de verdad;
  se cierra en cualquier paso. Ajustes nuevos: `cantoralOnboarding`
  (versión vista) y `featuredTags` (atajos de etiqueta arriba del cantoral).
- **Estribillo raya + negrita de serie** (`chorusStyle: 'negrita'`).
- `SongDisplay` acepta `scrollTo` (selector CSS) para llevar la hoja a una
  sección.
- Las 258 canciones del cantoral, repasadas a mano en `mcmapp-cantoral`
  (misma rama): ver `PLAN_HOJA_CANCION.md` §9.

---

## 2026-10-09 23:30 — Canción: interlineado con sentido, estribillo a elegir, iPad y modo atril

- **Interlineado que dice algo**: un renglón partido va pegado; otra línea
  del `.cho`, un poco separada; una línea en blanco, más; dos líneas en
  blanco o entrar/salir de un estribillo, bastante más. `breakBefore` en
  `utils/songSheet.ts`, huecos en `utils/songSheetLayout.ts`.
- **Líneas partidas de un PDF** («El amor»): una línea larga sin punto final
  seguida de otra en minúscula se une; la estrofa se vuelve a partir por
  frases con la misma sangría (33 canciones).
- **Números de estrofa siempre igual**: la que no trae número sigue la cuenta
  de la anterior.
- **Cortes**: se gasta un renglón más antes que dejar un «de» o un «la»
  colgando al final.
- **«Letra y vista»** (antes «Tipo de letra»): variantes del estribillo
  (raya, negrita, MAYÚS, clásico, sangrado), etiqueta sí/no, números y «más
  aire». Ajustes nuevos: `chorusStyle`, `chorusLabel`, `airy`.
- **iPad**: con columnas los estribillos repetidos se pliegan solos; si en la
  otra orientación la canción cabría entera, aviso «Gira la pantalla».
- **Modo atril** en pantalla completa (`pagedFullscreen`, solo nativo):
  páginas en vez de scroll; se pasa con un toque, deslizando o con un pedal
  (flechas, AvPág, espacio). Ninguna línea se parte entre páginas.

---

## 2026-10-09 19:55 — Canción: hoja nueva para músicos y cantantes

- **La canción ya no la pinta `HtmlDivFormatter`.** ChordSheetJS sigue
  parseando y transportando, pero el HTML lo hace `utils/songSheet.ts`: cada
  línea en **palabras enteras**, en secciones (estrofa, estribillo, puente,
  intro de acordes). Detalle en `docs/funcionalidades/HOJA_CANCION.md`.
- **Cortes de línea por frase** (`utils/songSheetLayout.ts`, script dentro del
  WebView): el menor número de renglones, y dentro de eso tras punto o coma,
  antes de «y/que», nunca detrás de un artículo. Los acordes **vuelan** sobre
  la letra: solo se separan si chocarían (y a media palabra los une una raya).
  Fuera los renglones vacíos de acordes encima de las líneas sin acordes.
- **El estribillo se separa siempre**, aunque el `{soc}` no lleve línea en
  blanco delante (le pasaba a «Fieles»). Raya amarilla, fondo suave y
  etiqueta; ya no se fuerzan mayúsculas ni negrita.
- **`{chorus}` y las líneas «ESTRIBILLO»** (29 canciones) pintan el
  estribillo entero donde se canta. **Vista compacta** nueva (menú de la
  canción, «Plegar estribillos repetidos», solo si alguno se repite): las
  repeticiones idénticas o casi se pliegan en una línea que se abre al tocarla.
  Avisa «con cambios» / «otros acordes». Ajuste persistente `compactView`.
- **Números de estrofa** consistentes: automáticos desde 2 estrofas; los «1.»
  escritos a mano se quitan de la letra y se respetan. Se quitan en «Tipo de
  letra → Estrofas» (`verseNumbers`).
- **«♩ REVISAR ACORDES»** (97 canciones) sale de la letra: aviso «Acordes sin
  revisar» en la cabecera.
- **iPad**: si la canción cabe entera en pantalla a 2–3 columnas (achicando la
  letra hasta un 20 %), se reparte en columnas. Si no, una columna como antes.
- **Letra del sistema por defecto** (antes monoespaciada, un 30 % más ancha).
  `migrateSongSettings` la cambia una vez a quien tuviera la monoespaciada o la
  «Sans-Serif» vieja. La vista previa de la letra sans salía como serif
  (`getNativeFontFamily` confundía `sans-serif` con `serif`).
- `{arr:}` sale a la derecha, como decía `ARREGLOS.md` (salía a la izquierda
  por un fallo del CSS).
- Borrados: `utils/chordSheetWords.ts` y `injectRowLineIndices` /
  `renderableRowLineIndices` (el número de línea del modo admin lo pone ahora
  la hoja con el del parser). El PDF de la playlist sigue con el render viejo.
- `utils/songSheet.ts`, `utils/songSheetLayout.ts`, `hooks/useSongProcessor.ts`,
  `contexts/SettingsContext.tsx`, `components/SongControls.tsx`,
  `components/SongFontBottomSheet.tsx`, `constants/colors.ts`
  (`SongSheetColors`), tests nuevos en `__tests__/songSheet*.test.ts`. Plan y
  decisiones pendientes: `docs/planes/PLAN_HOJA_CANCION.md`.

---

## 2026-10-09 10:00 — `expo-native-compact-tabs` 0.2.1 con nuestro parche portado

La 0.2.1 pasa a iOS la escala del asset de React Native (arregla el tamaño de
los iconos tras una OTA). Nuestro parche se rehace encima
(`patches/expo-native-compact-tabs+0.2.1.patch`): se conserva la normalización
a caja de 24 pt como red de seguridad y el relayout de safe area al volver del
onboarding, que la 0.2.1 no trae. Nativo → `[skip-ota]`.

## 2026-10-09 03:15 — Android y web: el cristal ya no es blanco en modo oscuro

**Bug visible en Android** (y web): `GlassSurface` sin tinte caía siempre a
blanco al 95 %, también en oscuro. En iOS no se veía porque manda el cristal
nativo, así que pasó desapercibido. Lo sufrían la cápsula de campana y perfil
de la Home, el botón de volver de cristal, los botones de un evento y el FAB
de la canción: pastillas blancas con los iconos claros encima, invisibles.
Ahora, en oscuro, el respaldo es la superficie elevada (`Colors.dark.card`).
Test: `__tests__/glassSurfaceDark.test.tsx`.

**Home: un botón dentro de otro.** El botón de acción de un aviso
(«Descúbrelo TODO») vivía dentro de la tarjeta pulsable. En web es un
`<button>` dentro de otro (HTML inválido, aviso rojo en desarrollo) y el lector
de pantalla los leía como uno. Con acción, esa fila va ahora debajo, fuera de
la zona pulsable; sin acción, la tarjeta sigue siendo un solo botón.

## 2026-10-09 02:45 — Cantoral: la lista de canciones, a juego con la portada

- **La cabecera decía «A. Canciones Entrada 🎉»**: el prefijo de ordenación y
  el emoji llegaban crudos de Firebase. Ahora se limpia igual que en la
  portada: «Canciones Entrada».
- **Lista agrupada siempre**: la de una categoría era un bloque de esquinas
  rectas; ahora es una tarjeta redondeada como la del modo etiqueta y la de la
  portada. Filas algo más densas (cabe una canción más por pantalla).
- **Bug de contraste**: el tono transpuesto usaba el ámbar de claro también en
  oscuro (`#7A5A00` sobre `#3A2D0A`, ilegible). Y el autor iba en `#8E8E93`
  sobre blanco (3,3:1); pasa a `textSecondary`.
- «#01 - Alborada» → «#01 · Alborada». 9 colores y 3 radios a mano, a tokens.

## 2026-10-09 02:15 — Cantoral: la portada pasa a lista agrupada

En móvil, las 16 categorías eran 16 tarjetas sueltas con su sombra cada una.
Ahora son **una lista agrupada** con separadores finos que empiezan después del
icono, como agrupa iOS sus ajustes, bajo la etiqueta «Categorías». Cabe más
en pantalla y se distingue de un vistazo lo tuyo del catálogo.

**«Tu selección»** sigue suelta y destacada, y ahora dice algo: «Vacía · añade
canciones desde el cantoral» o «3 canciones», en vez de un «0» suelto. Las
filas llevan `accessibilityLabel` con el número de canciones.

De paso: estilos muertos fuera (un header inline que ya no existía), 29
valores a mano → 3, y el azul de «Tu selección» pasa a `KeyPillColors`.
iPad conserva su hero + rejilla.

## 2026-10-09 01:30 — Cantoral: las hojas de tono y de letra, rediseñadas

- **El tono habla en tonos.** Con la tonalidad de la canción, el valor central
  es el tono resultante («LA», con «Original: DO» debajo) y cada botón enseña
  a qué tono lleva (SOL# / LA#). Antes solo decía «+9 semitonos» y había que
  hacer la cuenta de cabeza. Sin tonalidad, cae a semitonos como antes.
- **Las dos hojas hablan igual** (`components/song-sheet/sheetKit.tsx`): mismos
  bloques, mismo «restablecer», mismo resaltado de lo cambiado. El tamaño de
  letra gana lo que solo tenía el tono: **repetir al mantener pulsado**, aviso
  háptico y meneo al llegar al tope, y `accessibilityLabel` en los botones (no
  tenían). Los ± del tamaño son una «A» pequeña y otra grande.
- **Fuera el rojo y el verde** de bajar/subir tono: bajar no es un error.
- **49 colores a mano → 0**, todo por rol. De paso, un ámbar (`#9D5C00`) que
  en oscuro se pintaba sobre fondo casi negro.
- La fuente se elige como `radio` (lectores de pantalla) y la suma de 0,1 en
  coma flotante ya no deja tamaños como 1,2000000000000002.

Test nuevo: `__tests__/transposeSheet.test.tsx`.

## 2026-10-09 00:30 — Dependencias al día antes de la build 2.1

- **SDK 57 al último parche**: los 32 paquetes que gestiona Expo estaban por
  detrás (`expo` 57.0.11 → 57.0.27, `expo-updates`, `expo-router`,
  `expo-notifications`… y `react-native` 0.86.2 → 0.86.3). `npx expo install
  --check` queda limpio. `@react-native/jest-preset` se fija a `0.86.3`: con
  `^0.86.0` el lock lo dejaba en 0.86.2 y `react-native` 0.86.3 lo exige exacto.
- **El resto, dentro de su rango**: Firebase 12.19, heroui-native 1.0.10,
  uniwind 1.12.2, Aptabase 0.5.1, Google Sign-In 16.1.5, react-native-web
  0.21.4 y herramientas de desarrollo.
- **Lo que NO se sube, a propósito**:
  - `expo-native-compact-tabs` se **fija en 0.2.0** (antes `^0.2.0`). La 0.2.1
    toca el mismo código que nuestro parche (escala de los iconos) y el parche
    ya no aplica; rehacerlo pide un iPhone delante. Ver `TODO.md`.
  - Las majors que fija el SDK (react-native 0.87, reanimated 4.7, screens,
    gesture-handler 3, webview 14, TypeScript 7, jest 30, eslint 10): entran con
    el SDK 58, no a mano.
  - Majors propias con cambios incompatibles (Sentry 8, Firebase 13,
    chordsheetjs 18, Aptabase 0.6): cada una es una tarea con sus pruebas, no
    un bump antes de una build de tienda.

Verificado: tipos, lint, 1.859 tests, `expo prebuild -p ios` (extensión,
Sentry e icono alternativo presentes) y `expo export --platform web`.

## 2026-10-08 23:50 — `expo-gl` en el binario, por si acaso

Se instala `expo-gl` (`~57.0.2`) sin usarlo todavía, para que vaya dentro de
la build 2.1. Es lo que permitiría, más adelante y **por OTA**, hacer 3D de
verdad con `three`/`expo-three` (pañuelo, medallas) si el visor actual
(`<model-viewer>` en WebView) se queda corto: sin conexión no carga y no se
puede integrar con el resto de la pantalla. Nativo → commit con `[skip-ota]`.

## 2026-10-08 23:30 — Contigo: un solo navegador de días

Evangelio, oración y revisión tenían cada uno su navegador ‹ fecha › y no se
parecían. Ahora comparten `components/contigo/DateNavigator.tsx`:

- **Misma fecha** («Jueves, 8 de octubre»), mismos botones y misma háptica.
- **«Volver a hoy» en los tres** (antes solo en el evangelio). En la revisión,
  que lleva el navegador en la barra nativa, se toca la fecha.
- **El tope de «siguiente»** lo decide cada pantalla (`maxDate`): el evangelio
  deja mirar días futuros; oración y revisión se paran en hoy, como antes.
- El evangelio pasa de franja a sangre a tarjeta, igual que la oración.

Fuera tres `formatDateDisplay`/`addDays` duplicados y los estilos muertos.
Topes del trinquete de números mágicos bajados a lo que hay.

## 2026-10-04 11:30 — Contigo y lista de canciones: pulido

- **Navegador de días único** (`components/contigo/DayNavigator.tsx`) en
  evangelio y oración: mismos botones, misma fecha, «Volver a hoy» en los dos
  y tocar la fecha abre el calendario en el evangelio. La oración no deja ir
  al futuro. La revisión mantiene su selector compacto en la barra (es un
  asistente por pasos).
- **Home de Contigo**: las tarjetas de hábito pendientes ya no tienen borde
  discontinuo (parecían huecos sin terminar); las estadísticas y la racha usan
  iconos de Material en vez de emojis.
- **Lista de canciones**: el número va delante del título en su propia columna
  («98», sin «#» ni ceros a la izquierda); en «Buscar general» sigue la
  pastilla de categoría.

---

## 2026-10-04 10:00 — Hoja de etiquetas rehecha y etiquetas ocultables

- La hoja de etiquetas: chips en línea refinados (relleno suave, emoji si lo
  hay, número en su propia pastilla). La activa va en amarillo. Una rejilla de
  dos columnas se probó y se descartó: desperdiciaba el ancho.
- **«Editar»**: ocultar etiquetas en este dispositivo. Desaparecen de la hoja,
  de «Combinar con» y de la ficha de la canción; las canciones no se ocultan.
  `hooks/useHiddenTags.ts` (AsyncStorage `@mcm_hidden_tags_v1`).
- Menú de la canción: «Acordes en inglés/español» sin los ejemplos, que
  ocupaban sitio.
- `components/song-tags/TagCloudSheet.tsx`, `app/screens/SongListScreen.tsx`,
  `components/song-media/SongMediaSheet.tsx`, `components/SongControls.tsx`.

---

## 2026-10-04 01:20 — Barra de pestañas cortada en el primer arranque + laboratorio de maquetación

- **Bug (iOS, solo primer arranque)**: etiquetas cortadas y desplazadas
  («Con», «Co», «Cal»). Sin configuración de perfiles en caché, la barra se
  montaba con las pestañas por defecto y al llegar las de Firebase el módulo
  nativo cambiaba los items en caliente; UIKit no volvía a repartirlos. Ahora
  `CompactTabBar` recrea la vista nativa cuando cambia el juego de pestañas
  (`key`). Solo JS.
- **Laboratorio (canal preview)**: en el menú del botón flotante de una
  canción, «Lab: ver la maquetación antigua» conmuta en vivo entre la
  maquetación nueva de la letra y la de antes, para compararlas en el móvil.
  Fuera de preview no aparece y siempre se ve la nueva. Clase
  `layout-legacy` en `useSongProcessor` + `hooks/useLabSongLayout.ts`; se
  borran cuando se decida.

---

## 2026-10-03 23:00 — Contigo: navegación por días y calendarios

- **Oración**: «día siguiente» se para en hoy y los días futuros del
  calendario ya no se pueden tocar (se podía apuntar oración en el futuro). Un
  enlace con fecha futura abre hoy. El calendario «Tu mes» tiene flechas para
  cambiar de mes sin mover el día elegido, y al tocar un día la pantalla sube
  al formulario de ese día (antes cambiaba arriba sin que se viera).
- **Home de Contigo**: tocar un día pasado ofrece siempre evangelio, oración y
  revisión, en orden fijo y con check en lo hecho. Antes un día vacío solo
  abría el evangelio, así que no había forma de apuntar la oración o la
  revisión de un día que se olvidó. Un día futuro solo abre el evangelio.
- La navegación desde ese submenú espera a que la hoja se cierre del todo (el
  mismo patrón que la hoja de etiquetas y el menú de la playlist).
- `app/(tabs)/contigo/{oracion,index}.tsx`, `components/contigo/DayActionSheet.tsx`,
  `hooks/useContigoDayMenu.ts`, tests en `__tests__/contigoDayOptions.test.ts`
  y `__tests__/useContigoDayMenu.test.ts`.

---

## 2026-10-03 22:15 — Canción: las palabras ya no se parten al saltar de línea

- **Bug de lectura en móvil**: ChordSheetJS parte cada línea en columnas
  acorde+letra cortando donde cae el acorde («a|quí»). Cuando la línea no
  cabía, el salto podía caer entre esas columnas y la palabra quedaba partida
  («ilu» / «mina»). `utils/chordSheetWords.ts` agrupa las columnas de una
  misma palabra en un `<div class="word">`, que salta entera.
- **Acordes pegados**: si un acorde era más ancho que su sílaba, el siguiente
  se le pegaba («SOL#m7REmimDO»). Ahora el acorde lleva un hueco detrás.
- **Sangría francesa**: lo que salta de línea queda metido hacia dentro, así
  se distingue una línea que continúa de una línea nueva.
- **Botón flotante**: fuera los dos puntitos sin explicación (el rojo salía en
  todas las canciones si tenías la notación inglesa o la letra grande, que son
  preferencias globales). En su lugar, una píldora con el tono/cejilla
  cambiados de ESA canción («+2 · C3»). Etiquetas como acciones
  («Ocultar acordes», «Acordes en inglés») en vez de «ON/OFF».
- `hooks/useSongProcessor.ts`, `utils/chordSheetWords.ts` (+ test),
  `components/SongControls.tsx`.

---

## 2026-10-03 21:30 — Playlist: menú «⋯» reordenado y cabecera en tres filas

- **Menú «⋯»**: de 16 opciones a 6 visibles + «Más opciones». Arriba lo de cada
  semana (Mi coro: guardar —primero si hay cambios—, abrir el coro, enlace del
  coro; Compartir: WhatsApp, PDF, QR). Lo de códigos sueltos, la gestión de la
  copia en la nube y los `.mcm` quedan plegados (`secondary`) cuando el menú
  pasa de 8 acciones. Fuera los duplicados: «Dirigir o seguir a mi coro» abría
  la misma hoja que «Coro: X», y «Vaciar» ya está en la cabecera. La sección
  «Coro en vivo» solo aparece con una sesión abierta, y entonces va arriba.
- **Cabecera**: el contador se partía en dos líneas y el estado se quedaba en
  «Cambios s…». Ahora contador + Vaciar, estado a todo el ancho (con
  «Guardar») y conmutador a todo el ancho. Iconos en vez de ☁️/✏️.
- **Hoja del coro**: un coro sin playlists destaca «Subir la primera playlist»
  en vez de un «Importar la última» desactivado.
- `app/screens/SelectedSongsScreen.tsx`,
  `components/playlist/{PlaylistActionsBottomSheet,PlaylistHeaderBar,ChoirSheet,selectedSongsStyles}.ts(x)`,
  `docs/funcionalidades/COROS.md`.

---

## 2026-10-03 21:00 — Cantoral: la pantalla de una etiqueta, rehecha

- **Bug**: la barra de etiquetas era una `View` encima de la lista y, con el
  header transparente de iOS, se pintaba debajo de la barra de estado (el chip
  encima del reloj). Ahora va dentro de la lista como cabecera.
- **Diseño**: lista agrupada estilo Ajustes de iOS. Cada categoría es una
  tarjeta con esquinas y su cabecera encima («🤲 Ofertorio» y no
  «E. OFERTORIO 🤲»). La fila de refinamiento dice «Combinar con» y las
  candidatas llevan «+»; las activas solo salen cuando hay más de una.
- De paso: `SongListItem` pintaba un `''` suelto dentro de una `View` cuando
  una canción tenía el autor vacío (error «Unexpected text node» en web).
- `extractTrailingEmoji` pasa de `CategoriesScreen` a `utils/songUtils.ts`.
- `app/screens/SongListScreen.tsx`, `components/song-tags/{TagContextBar,TagChip}.tsx`,
  `components/SongListItem.tsx`, `docs/funcionalidades/ETIQUETAS.md`.

---

## 2026-09-29 23:40 — OTA: la opción `force` del workflow no publicaba nunca

- Con `force`, `guard-native` se salta, y GitHub salta también todo job que lo
  tenga en `needs` salvo que su `if` lleve una función de estado. El run
  salía en verde con `publish-*` en "skipped" y no llegaba nada a los móviles.
- `publish-preview` y `publish-prod` ahora llevan `!cancelled()` y publican si
  el guard se saltó a propósito o pasó sin pedir skip; nunca si falló.
- `.github/workflows/ota-preview.yml`, `.github/workflows/ota-production.yml`.

---

## 2026-09-29 23:25 — Laboratorio: medallas en 3D

- Nueva tarjeta **"Medallas en 3D"** en el Laboratorio Alpha, debajo de la
  caza de Carismochitos. Es el primer paso del sistema de recompensas por ir a
  eventos (medallas por usuario, colocadas en el pañuelo). Rejilla con
  miniaturas; al tocar una se abre un pop-up a pantalla completa con la medalla
  en 3D, que entra girando y se gira con el dedo (estilo premios de Fitness).
- Medallas de prueba: Jubileo de los Jóvenes 2025 y visita del Papa 2026
  ("Alza la mirada").
- Visor: `<model-viewer>` (Google, v4.3.1 fijada) dentro de
  `react-native-webview`, que ya estaba en el binario → **sin build nativo**.
  En web va en un iframe. Necesita red.
- Los `.glb` (~2 MB, comprimidos desde ~70 MB) viven en `medallas-3d/` de la
  raíz y se sirven por jsDelivr desde `main`. Las miniaturas WebP van
  empaquetadas en `assets/images/medallas/`.
- Archivos: `components/medallas/` (`medalViewerHtml.ts`, `Medalla3DViewer`,
  `Medalla3DModal`, `labMedals.ts`),
  `components/preview-channel/MedallasLabPanel.tsx`,
  `components/PreviewChannelModal.tsx`, `__tests__/medalViewerHtml.test.ts`.

---

## 2026-09-26 18:53 — Calendario: títulos con "\," y descripciones de alarma

- **Bug 1.** Google escapa las comas y los punto y coma del `SUMMARY`
  (`Retiro\, oración`) y el parser solo desescapaba `DESCRIPTION` y
  `LOCATION`: el título salía con la barra invertida.
- **Bug 2.** Las propiedades de un `VALARM` anidado se trataban como del
  evento: la `DESCRIPTION:This is an event reminder` de la alarma pisaba la
  descripción real (y un `SUMMARY` de alarma de correo, el título). Ahora se
  ignora todo lo que va dentro de un subcomponente del `VEVENT`.
- `utils/icsParser.ts` (compartido con la Cloud Function `cacheCalendarIcs`:
  el nodo precacheado se corrige en el siguiente despliegue de functions).
  Tests en `__tests__/icsParserFeed.test.ts`.

## 2026-09-26 18:49 — El PDF de la playlist no transponía los acordes

- **Bug.** Al exportar una playlist a PDF con una canción transpuesta, la
  cabecera y el índice decían el tono nuevo (p. ej. "RE (orig. DO)") pero los
  acordes del cuerpo salían en el tono original. `renderSongBody` anteponía una
  directiva `{transpose: N}` al ChordPro, y `HtmlDivFormatter` de ChordSheetJS
  no la aplica.
- **Arreglo.** Se transpone con `Song.transpose()`, lo mismo que hace
  `useSongProcessor` en pantalla. Las transposiciones negativas ahora bajan de
  verdad (−2 desde DO da SIb, no LA#).
- `utils/playlistPdfHtml.ts`, test nuevo en `__tests__/playlistPdfSongs.test.ts`.

## 2026-09-26 18:42 — Caza de Carismochitos y su colección (escondida en el Laboratorio Alpha)

- **Qué hay nuevo.** Con el modo Carismochito activo, el que se asoma por los
  bordes se puede **atrapar tocándolo**: sale en 8 variantes (común → legendario,
  con pieles de los colores de marca), suma a una **colección** y avisa con un
  toast ("¡Nuevo! Carismochito dorado · Legendario" / "… llevas 5").
- **Solo para pruebas, decisión del usuario.** Todo va detrás de un interruptor
  nuevo en el **Laboratorio Alpha** (7 toques en la versión). Sin encenderlo, la
  app se comporta igual que antes. La pantalla de la colección
  (`app/carismochito.tsx`) no tiene enlace desde ningún otro sitio, y si se
  entra por enlace directo sin el interruptor, redirige a Inicio. Desde el
  laboratorio también se puede forzar una aparición y borrar la colección.
- **Datos.** AsyncStorage siempre; con sesión, además
  `users/{uid}/carismochitos/{variantId} = { count, firstAt }` (lo cubre la
  regla de `users/$uid` que ya existía). Se fusiona por el **máximo**, no la
  suma, para que abrir la app no duplique capturas.
- **Para todos, no solo con la caza:** Carismochito ya no se asoma en pantallas
  de lectura y presentación (evangelio, oración, canción a pantalla completa,
  materiales y profundiza) — `hooks/useSuppressCarismochito.ts`, por foco.
- En web el brillo de la asomada sigue la silueta (`drop-shadow`) en vez de
  pintar un rectángulo.
- Analítica: evento nuevo `carismochito_atrapado { rareza, nuevo }`.
- Archivos: `utils/carismochitoCollection.ts` (puro), `contexts/CarismochitoHuntContext.tsx`,
  `components/preview-channel/CarismochitoLabPanel.tsx`, `components/CarismochitoOverlay.tsx`,
  `components/CarismochitoMascot.tsx` (prop `palette`), `constants/colors.ts`
  (`CarismochitoPalettes`), `utils/authHelpers.ts`. Tests: 39 nuevos.

## 2026-09-26 11:56 — Comunica pasa de `/aptest/` a `/ap/` (producción)

- `COMUNICA_BASE_URL` (`utils/pendingComunicaLink.ts`) apuntaba todavía a la
  ruta de pruebas del portal (`/aptest/`); pasa a `/ap/`, la ruta de
  producción.
- Actualizado el test que fija esa URL (`__tests__/comunicaDeepLink.test.ts`)
  y el ejemplo de `docs/contratos/COMUNICA_WEBVIEW.md`.

## 2026-09-19 01:10 — Un solo botón de CTA, y cae el umbral de brillo de la encuesta

Cierra el `AppPrimaryButton` de `PLAN_UI_NATIVA` §5, con otra corrección del
diagnóstico del plan.

- **La evaluación no tenía "CTAs a mano": tenía su propio botón.**
  `components/evaluation/WizardButton.tsx` era un duplicado de
  `AppPrimaryButton` con `Pressable` + reanimated (la primitiva que §4 prohíbe
  para código nuevo), texto `#fff` fijo y la flecha a la derecha. Sus cuatro
  usos pasan al botón compartido —que gana `iconPosition` para la flecha de
  "siguiente"— y el duplicado se borra.
- **El texto del CTA ya no es `#fff` fijo**: lo decide el contraste. Se queda
  en blanco mientras llegue al 3:1 que pide un texto de ese tamaño y peso sobre
  el relleno (el azul de acción de iOS da 3,86:1, y el blanco es la convención),
  y si no llega, lo elige `onColor`. Con `color` variable el blanco fijo era el
  bug del §H4: sobre el amarillo del Vaticano da **1,25:1**.
- **Cae un umbral de brillo a ojo.** La encuesta elegía su acento con
  `getBrightness(tint) > 170` y, cuando saltaba, **cambiaba el color del evento
  por el azul de marca**: el evento perdía su identidad en su propia encuesta.
  Ahora es `readableOn`, que conserva el tono — el amarillo sigue siendo
  amarillo, más oscuro. Quedan dos de esa familia (`SurveyBanner`,
  `EventHomeScreen`) y NO se tocan de paso: ahí se elige un relleno, no una
  tinta, y eso es una decisión de diseño. Anotados en `PLAN_DISENO`.
- **`contrastRatio()` en `utils/colorUtils.ts`**: la razón de contraste WCAG,
  que estaba calculada por dentro de `onColor`, de `readableOn` y a mano en
  varios tests. Se saca para que quien tenga que decidir pueda preguntar el
  número en vez de estimarlo con un umbral de brillo.
- **SecretPanel y ExportPdfModal no tenían CTA que migrar**: su acción vive en
  otra forma. Estaban en la lista del plan por inercia.

Verificado: tsc limpio (app y tests), 0 errores de lint (38 warnings),
1.663 tests en verde, y el botón visto en pantalla en el modal de feedback.

---

## 2026-09-18 23:40 — Un chip canónico, y cinco de seis categorías que no se leían

Cierra los chips de `PLAN_UI_NATIVA` §5 y el §H5 de `PLAN_DISENO`.

- **`components/ui/AppChip.tsx` (nuevo)** — el chip informativo teñido, que
  estaba escrito **cinco veces**: la categoría y el destino de una notificación
  en la lista, en el detalle y en la campana de Inicio, siempre con la misma
  receta (relleno al 12-14 % del color, borde al 60 %, texto en el color).
- **El bug que escondía, que es el de verdad**: los seis colores de categoría
  son UN valor usado como texto en los dos modos, y medidos daban `#9D1E74` a
  **1,91:1** sobre el fondo oscuro, `#C62828` a 2,48, `#0E7490` a 2,60 y
  `#8A6D00` a 2,83 — **cinco de seis ilegibles en oscuro**, y dos también en
  claro. Es la familia del §H4 otra vez.
- **`readableOn()` en `utils/colorUtils.ts` (nuevo)** — el mismo color, movido
  hasta que se lee: conserva tono y saturación y solo toca la luminosidad. Es
  la versión automática de lo que se hizo a mano con `accentText` para el
  dorado de Contigo, y hacía falta porque el Panel puede mandar colores de
  categoría nuevos que nadie ha medido: una tabla de pares a mano se queda
  corta el día que añadan una. Con 8 tests propios y un trinquete en
  `designTokens.test.ts` que recorre las seis categorías en los dos modos.
- **Lo que NO se migra, y no es deuda** (el censo del plan contaba de más): el
  chip de FILTRO del calendario es pulsable, tiene estado seleccionado y vive
  en un solo sitio; el `TagChip` del cantoral ya es canónico para su función
  (relleno sólido con emoji, contador y botón de quitar); y las insignias de
  contador no son chips.

Verificado en pantalla: la lista y el detalle de notificaciones con las seis
categorías, en claro y en oscuro. tsc limpio (app y tests), 0 errores de lint
(38 warnings), **1.662 tests** en verde.

---

## 2026-09-18 21:15 — Red de humo: 14 pantallas montadas de verdad, en 3 escenarios

Lo que faltaba después de la semana pasada. El 2026-09-09 la app tenía dos
pantallas que **petaban al montar en cualquier plataforma** con `tsc` limpio,
el lint limpio y 1.600 tests en verde, y se encontraron abriendo la app a mano.
Esto convierte ese paseo en un test.

- **`__tests__/screenSmoke.test.tsx`** — monta 14 pantallas en tres escenarios
  (**vacía**, **con datos**, **offline**) y exige que monten y pinten algo. No
  comprueba que estén bien: comprueba que existen y arrancan, que es el suelo
  por debajo del cual no se publica. 42 tests nuevos que tardan ~1 s.
- **Comprobado que caza lo que dice cazar**: retirando `@gorhom/bottom-sheet`
  de `node_modules`, Reflexiones se pone roja en los tres escenarios. El bug que
  llegó a `main` habría sido un test en rojo.
- **`components/AppProviders.tsx` (nuevo)** — la torre de providers sale de
  `app/_layout.tsx` a su propio componente. No es cosmético: el test monta las
  pantallas DENTRO de los providers de verdad (varios de estos fallos solo
  aparecen con el árbol real puesto), y teniéndolo en un sitio, añadir un
  provider lo mete en la app y en el test a la vez. Si se copia otra vez en el
  layout, el test empieza a mentir el día que cambie el orden.
- **`jest.setup.js` (nuevo)** — mocks de los módulos NATIVOS para toda la
  suite: `expo-alternate-app-icons`, `expo-haptics`, `expo-notifications`,
  `expo-web-browser`, `expo-apple-authentication`, `expo-sensors`, el módulo
  local de subrayado, Aptabase y Sentry. Un módulo de Expo con parte nativa
  llama a `requireNativeModule()` al cargarse y mata la suite en el `import`,
  aunque el test no lo use. Estaban descubriéndose uno a uno en cada intento:
  ese era el muro que hacía que "añadir un test de pantalla" pareciera caro.
- **`__mocks__/firebase-auth.ts` (nuevo)**, mapeado en `jest.config.js` como
  ya lo estaban `firebase/app` y `firebase/database`: el paquete real es ESM y
  cualquier test que monte `AuthProvider` moría con «Unexpected token
  'export'». Estaba resuelto a mano y suelto en `authContext.test.tsx`.

Con esto, el "no hay ni un test que renderice una pantalla" del §Mantenimiento
de `TODO.md` deja de ser verdad, y el siguiente test de render no tiene que
volver a pelearse con la infraestructura.

Verificado: tsc limpio (app y tests), 0 errores de lint (38 warnings),
**1.653 tests** en verde.

---

## 2026-09-10 22:30 — Un solo conmutador para toda la app (UI Nativa, Fase 2)

Cierra el `SegmentedControl` de `PLAN_UI_NATIVA` §5, y de paso saca el mismo bug
de contraste de dos sitios más.

- **Cuatro conmutadores, un componente.** `SegmentedControl` (que solo usaba el
  calendario) se adopta en **Lectura/Comentario** del Evangelio —eran 114 líneas
  a mano, con el estado activo, el color del icono y el del texto repetidos en
  cuatro sitios—, en **Tema** de los ajustes de la app y en **Tema** del lector
  de Contigo. Los tres pasan a compartir forma, háptica y accesibilidad
  (`accessibilityRole="tab"`), cada uno con su acento: celeste de marca, azul y
  el dorado de Contigo.
- **El componente compartido traía dentro el bug del §H4.** Pintaba la etiqueta
  activa de `#FFFFFF` fijo, fuera cual fuese `accentColor`: con el celeste de
  marca —que es el DEFECTO, el del Mes/Agenda del calendario— daba **2,64:1**, y
  con el dorado de Contigo 2,80:1. La inactiva era un `#8E8E93` a mano: 2,60:1
  sobre la pista clara. Arreglado ANTES de extenderlo, que era la parte
  importante: la tinta la decide `onColor()` (contraste real) y la inactiva sale
  de `textSecondary`. Con test que lo fija para todos los acentos de la casa.
- **Y el mismo fallo en el botón "Listo"** de la barra de subrayado de Contigo:
  blanco sobre el dorado, 2,24:1. Ahora también por `onColor()`.
- **Lo que NO se migra, y no es deuda**: `SongFullscreen`. El censo del plan lo
  contaba como conmutador, pero son botones redondos numerados (velocidad de
  auto-scroll) en el panel translúcido del modo inmersivo. Otros dos de la lista
  (`EventDetailsBottomSheet`, `SelectedSongsScreen`) eran falsos positivos del
  grep: ahí `segment` es parseo de texto.
- **`jest.config.js`: `heroui-native` y `uniwind` pasan por Babel.** Se
  publican como ESM sin transpilar, así que cualquier suite que renderice un
  componente que use heroui —aunque sea de rebote, como este
  `SegmentedControl`— moría con «Unexpected token 'export'». Es el mismo muro
  que se encontraría cualquier test de render de los que pide
  `docs/desarrollo/COBERTURA.md`, así que queda desbloqueado para todos.

Verificado: tsc limpio (app y tests), 0 errores de lint (**38** warnings, uno
menos que antes), 1.611 tests en verde, y los cuatro conmutadores fotografiados
en claro y oscuro.

---

## 2026-09-10 03:40 — Radios que no eran radios, el corte del onboarding y las fechas en español

Sigue el cierre de `PLAN_DISENO`: §E5 (a medias), §F5 (hecho) y un fallo de
copia que se vio en pantalla.

- **53 radios a `radii.pillFull`** (§E5). No eran radios: en todos ellos el
  número era exactamente **la mitad del lado** del elemento (`width: 38,
  borderRadius: 19`; `height: 4, borderRadius: 2`), o sea "hazlo redondo"
  escrito a mano. `pillFull` (999) pinta idéntico —React Native recorta el
  radio a la mitad de la dimensión— y además no se rompe si el elemento cambia
  de tamaño, que es lo que sí pasaba con el número fijo. Verificado comparando
  las 20 capturas **al píxel** antes y después: idénticas.
  Los topes del trinquete bajan de 17 a 6 (`app/`) y de 95 a 54
  (`components/`). Quedan 60, que son los difíciles: valores que no son la
  mitad de nada y hay que decidirlos uno a uno.
- **El onboarding cambiaba de layout antes que el resto de la app** (§F5).
  Tenía dos `screenW >= 640` escritos a mano, y el corte del hook que usan las
  demás pantallas (`useResponsiveLayout`, `breakpoints.md`) es **720**: el
  onboarding se creía "ancho" 80 px antes. Ahora usa el hook.
- **Las fechas en español no llevan mayúscula en cada palabra.**
  `textTransform: 'capitalize'` de RN capitaliza TODAS las palabras, así que el
  detalle de una notificación decía «Jueves, 10 De Septiembre De 2026 A Las
  14:32», y el Evangelio del día «Jueves, 10 De Septiembre». Pasaba en cuatro
  sitios (notificaciones, `NotificationDetail`, Evangelio, Oración y Visitas).
  Nuevo `utils/textCase.ts` con `capitalizeFirst` y sus tests; el
  `textTransform` se queda solo donde el texto es UNA palabra (el mes del
  selector de fechas, el día de la semana de una cabecera), que es el único
  caso en que acierta.

Archivos: `utils/textCase.ts` (nuevo), `__tests__/textCase.test.ts` (nuevo),
`app/onboarding.tsx`, `app/notifications.tsx`,
`components/notifications/NotificationDetail.tsx`,
`app/screens/VisitasScreen.tsx`, `components/contigo/evangelioStyles.ts`,
`components/contigo/oracionStyles.ts`, más 20 ficheros de estilos por los
radios y `__tests__/noNewMagicNumbers.test.ts` (topes).

Verificado: tsc limpio (app y tests), 0 errores de lint (39 warnings, los
mismos), 1.610 tests en verde.

---

## 2026-09-10 02:05 — Cierre de la cola de diseño, y tres bugs que solo salen ejecutando la app

Al verificar el §H9 de `PLAN_DISENO` (las cinco pantallas que cambiaron de
aspecto, en claro y oscuro) **renderizando la app de verdad** —Chromium sobre
`expo start --web`, con datos de cantoral inyectados en la caché local— salieron
tres fallos que ninguna revisión de código había visto. El diseño está bien; lo
que estaba roto era otra cosa.

**Diseño (cierra `PLAN_DISENO` §H10/H12 y §A3):**

- **Borrado el token `textStrong`.** Era "el texto que destaca" y contrastaba
  MENOS que el cuerpo en los dos modos: en claro `#1C1C1E` contra el `#11181C`
  de `text`, en oscuro `#F5F5F7` contra `#FFFFFF`. Un 1% de luminancia en la
  dirección contraria a su nombre. Sus 43 usos pasan a `text`, que contrasta un
  pelín más; los títulos se distinguen por tamaño y peso, como en iOS. Un token
  menos, ningún caso nuevo.
- **Un solo dorado para Contigo, y uno que se lee.** Había tres (`#B8860B` en la
  raya de la pestaña, `#C4922A` en la paleta de la sección, `#B8860B` otra vez a
  mano en `ReadingCard` y en cuatro sitios de `evangelio.tsx`). Pero el problema
  gordo no era la incoherencia: el acento **pintaba texto** —el kicker
  "EVANGELIO DEL DÍA", la cita, el CTA, el día de hoy del calendario— a
  **2,60:1** sobre su propio fondo, por debajo del 4,5:1 mínimo y hasta del 3:1
  de los elementos no textuales. Es el mismo fallo que el azul de marca en
  oscuro (§H4): un color de marca vale como relleno, no como primer plano. Nace
  `accentText` (`#876208`: mismo tono y saturación, menos luminosidad → 5,16:1
  sobre `bg`, 5,55 sobre `bgCard`, 4,64 sobre `bgDeep`) y los rellenos se quedan
  con `accent`. La raya de la pestaña ya es el dorado de la sección.
- Dos trinquetes nuevos en `__tests__/designTokens.test.ts`: el contraste de
  `accentText` sobre las tres superficies cálidas, y que la raya de la pestaña
  siga siendo el mismo dorado que la sección.
- Corregido un typo visible en Contigo: "¿Cuándo empeazmos?" → "empezamos".

**Bugs encontrados al ejecutar (los tres, de verdad):**

- **`useAnimatedValue` no existe en `react-native-web`.** RN lo exporta desde la
  0.71 y la app lo adoptó en agosto para quitar los `useRef(new
  Animated.Value())` que marca el compilador de React — pero
  `react-native-web@0.21.2` no lo trae, así que en web el import valía
  `undefined` y **petaba todo `BottomSheet`**, y con él cualquier hoja de la app
  en web, más `TransposeBottomSheet`, `ReaderSettingsSheet`,
  `CarismochitoDialogs` y `OTAUpdatePrompt`. Sustituido por
  `hooks/useAnimatedValue.ts` (inicializador perezoso de `useState`, mismo
  contrato, funciona en las dos plataformas) + candado en
  `__tests__/animatedValueWebSafety.test.ts`. Ni los tests ni `tsc` lo veían:
  `jest-expo` resuelve el preset nativo y los tipos de RN sí declaran el hook.
- **Faltaba la peer dependency `@gorhom/bottom-sheet`.** `heroui-native` la
  declara "opcional", pero su `BottomSheet.Content` hace
  `withUniwind(paquete?.default)` sin comprobar nada: sin el paquete es
  `undefined` y **la pantalla entera revienta al montar** (ErrorBoundary), en
  cualquier plataforma, no solo en web. Afectaba a **Notificaciones** y a
  **Reflexiones**, las dos únicas que usan ese sheet. Se ve que la dependencia
  se perdió en algún `npm install` (los comentarios del código dicen que ese
  sheet funcionó y se afinó a mano). Instalada `@gorhom/bottom-sheet@^5.2.14`,
  que es **solo JS** (usa reanimated + gesture-handler, ya presentes).
- **Una canción sin `filename` tumbaba su categoría completa.** `filename` es
  opcional en `SongEntry`, y de los tres sitios de `SongListScreen` que lo leen
  para ordenar, uno usaba `?.` y los otros dos no: la lista entera se caía con
  "Error al cargar las canciones, lo sentimos :(". Guardados los tres.
- **`stripCategoryPrefix`** (`utils/songUtils.ts`, con tests): el regex que
  quitaba el prefijo de ordenación de las categorías (`"C. Entrada"` →
  `"Entrada"`) hacía el punto OPCIONAL, así que una categoría **sin** prefijo
  perdía su primera letra ("Adoración" → "doración"). Hoy no salta porque todas
  las reales traen su "X. ", pero basta con crear una desde el panel sin él.

Verificado: `tsc` limpio (app y tests), 0 errores de lint (39 warnings, los
mismos), **1.604 tests** en verde (9 nuevos), y las 8 pantallas renderizadas en
claro y oscuro sin un solo ErrorBoundary.

Lo que la web NO puede verificar y sigue pendiente de dispositivo: el glass de
iOS 26, la barra nativa de pestañas y el tinte de las cabeceras nativas (§A6-quater).

---

## 2026-09-10 00:20 — El CI estaba desactivado a mano: resucitado, y el scraper a la mitad de runs

**La causa del "el CI no ejecuta nada desde abril" (§0 de `TODO.md`) era mucho
más tonta de lo que buscábamos:** el workflow `ci.yml` estaba en estado
`disabled_manually` desde el 2026-05-25 — alguien le dio a "Disable workflow"
en la pestaña Actions. Con ese estado GitHub **no crea el run**: no sale en
rojo, no sale en gris, no sale. Por eso cada PR parecía "clean" al mergear y
por eso los 4 errores de tipos de la #334 llegaron a `main` sin que saltara
nada. No era la cuenta sin minutos ni un ajuste de organización: el repo es
**público**, así que los runners estándar son gratis y no tocan la cuota de la
cuenta.

- **`.github/workflows/pr.yml` (nuevo)** — el mismo guardarraíl (llama a
  `verify.yml`, que sigue siendo la única fuente de verdad de los 4 pasos) en
  una **ruta nueva**. Es la parte importante: el estado "desactivado" va pegado
  a la ruta del workflow, no a su contenido, así que en una ruta nueva nace
  activo y no depende de que nadie entre en la web a reactivarlo. Afinado para
  no gastar de más: solo en `pull_request`, `paths-ignore` de documentación y
  portadas (muchas PRs de este repo son solo `.md`), y `concurrency` con
  `cancel-in-progress` para que al empujar un commit nuevo a una PR se cancele
  el run anterior.
- **`.github/workflows/ci.yml` borrado** (era el desactivado) y
  **`.github/workflows/disabled/` borrada** — tres archivos con `on: {}` que no
  ejecutaban nada y que confundían a cualquiera que buscara "el CI".
- **`verify.yml`: `timeout-minutes: 20`** — los 4 pasos tardan ~4 min; sin
  timeout un job colgado ocupa un runner las **6 horas** que GitHub da por
  defecto.
- **Scraper de lecturas: de dos disparos diarios a uno.** Tenía dos crons (uno
  para CET y otro para CEST, porque GitHub no entiende el cambio de hora) y un
  job previo `check-time` que descartaba el sobrante. Resultado: dos runs al
  día, uno siempre tirado a la basura, más un runner extra en el bueno. Con un
  solo cron a las 00:10 UTC —01:10 en invierno, 02:10 en verano, las dos
  después de la 1:00, que era lo único que se pedía— sobra el job entero. El
  scraper ya resuelve por su cuenta qué día es en Europe/Madrid.

Neto de Actions: **se gasta menos que antes** aun con el CI encendido.

Archivos: `.github/workflows/pr.yml` (nuevo), `.github/workflows/ci.yml` y
`.github/workflows/disabled/` (borrados), `.github/workflows/verify.yml`,
`.github/workflows/scraper-lecturas.yml`, `mcm-app/TODO.md`,
`docs/planes/BACKLOG.md`.

---

## 2026-09-03 19:30 — Un solo criterio para "qué texto va sobre este fondo", y el resto de la cola de diseño

Cierre de PLAN_DISENO: §A6-bis, §E4, §G1.4, §H2-bis.

**`onColor()`** (`utils/colorUtils.ts`). La pregunta "¿qué color de texto va
sobre este fondo?" estaba resuelta **cinco veces con cinco umbrales de brillo
puestos a ojo** —150, 160, 170, 175 y 200— y tres parejas distintas de
blanco/negro. Ahora se decide por **razón de contraste real**: se calcula
contra los dos candidatos y gana el que más contrasta. Sin umbral que afinar.

De paso sale un dato que ningún umbral acertaba: **sobre el rojo MIC gana el
texto oscuro** (4,79:1); el blanco se queda en 3,55:1. Con tests que comprueban
que sobre todos los colores de marca y litúrgicos el resultado llega a 4,5:1.

**`EmptyState` compacto** (§H2-bis). Los vacíos de `ChoirSheet` se habían
escrito a mano porque el padding de 48 px del componente desbordaba la hoja.
Ahora hay una prop `compact` y los dos usan el componente. `ShareQrModal` no se
migra: no es un vacío, es un aviso con su botón al lado.

**`borderRadius: 100` → `radii.pillFull`** (§E4, 12 usos). Siempre significaba
"hazlo redondo" y funcionaba de chiripa: RN recorta el radio a la mitad de la
dimensión. `pillFull` pinta igual y deja de depender de que el elemento siga
siendo pequeño.

**Panel** (§G1.4): la "Vista previa móvil" del compositor de notificaciones
pintaba el icono de la app y los chips de acción con el cian del panel — el
admin veía una notificación que no se parecía a la que iba a recibir la gente.
Ahora salen del espejo de tokens de marca.

Topes de los trinquetes bajados: hex 231→218 y 409→406, radios 107→95.

---

## 2026-09-03 01:55 — Arreglado: en modo oscuro, Notificaciones tenía los controles invisibles

PLAN_DISENO §H4. Esto empezó como una mejora anotada ("los colores de marca no
tienen variante oscura") y al medirlo resultó ser un **bug de verdad**.

Sobre el fondo oscuro (`#2C2C2E`), el azul de marca `#253883` da **1,31:1**. No
es "poco contraste": es invisible. Y ese azul se usaba como color de iconos,
bordes y etiquetas de botón en **toda la pantalla de Notificaciones**, que sí
cambia de fondo con el tema. En modo oscuro, el botón de "marcar como leída",
los chips de destino, los botones de acción y los de "Ir a…" estaban ahí sin
verse.

- Arreglado en `notifications.tsx`, `NotificationListItem`, `NotificationDetail`
  y `notificationsStyles` usando `themeColors(isDark).link`: el mismo azul de
  marca en claro, y `#7AB3FF` en oscuro.
- **No hizo falta ninguna paleta nueva.** El rol ya existía; solo que se
  llamaba `link` y nadie lo asociaba con iconos y botones. Ahora está
  documentado como lo que es: el `tintColor` de iOS, que en el sistema cubre
  enlaces, iconos de acción y etiquetas de botón con un único color.
- Los rellenos (`backgroundColor: colors.primary` con texto blanco encima) se
  quedan: ahí el azul de marca está bien en los dos modos.

La regla queda escrita en `design.md` §3, con la tabla de qué color de marca
sirve de primer plano en cada fondo: en oscuro valen `secondary` (8,5),
`yellow` (9,5), `green` (6,6) e `info` (5,3), y NO valen `text` (1,1),
`primary` (1,3) ni `purple` (1,9).

**El barrido del resto encontró tres sitios más con el mismo bug** (§H4-bis):
el título de `ErrorBoundary` —la pantalla de error, ilegible justo cuando más
falta hace leerla—, el spinner de `SurveyScreen`, y el icono y el texto de
"Marcar todo" de `NotificationsBottomSheet`. Más `FormattedContent`, donde la
clase `color-primary` del contenido en BBCode la elige **quien escribe desde el
panel**, así que no podía quedarse fija.

`SongControls` no era un bug: ya tenía el par a mano (`#253883`/`#7AB3FF`), que
es exactamente `link`; tokenizado. Y `GruposScreen` tampoco: ahí el azul es un
relleno de tarjeta con texto blanco encima, y como relleno está bien.

---

## 2026-09-03 01:25 — EmptyState cumple por fin su contrato, y el foco de los botones

PLAN_DISENO §H2, §H1-bis y §A2-bis.

**`EmptyState` no era agnóstico de paleta**, que es justo lo que `design.md` §2
exige a todo lo que vive en `components/ui/`. Lo era a medias: `accentColor`
tocaba el icono y el CTA, pero el título y el subtítulo se cogían del tema
institucional — o sea que en Contigo salían grises fríos sobre fondo crema. Por
eso los dos vacíos de Contigo llevaban meses "pendientes de verificar" en el
plan: no era que hubiera que verlos, es que el componente no servía ahí.

- Añadidos `titleColor` y `subtitleColor`. Por defecto hacen lo de antes, así
  que los 11 sitios que ya usaban el componente no cambian.
- Migrados los dos que lo esperaban: **Contigo → marcadores** ("Sin guardados
  aún") y **Contigo → evangelio** ("No se encontraron lecturas para este día",
  con su botón de "Volver a hoy"). Los dos con la paleta cálida.

**Foco de teclado** (web y teclado externo):

- `AppPrimaryButton` no tenía ningún indicador. Ahora lleva un borde permanente
  en transparente que solo cambia de color al enfocar, así el botón no se
  mueve. Usa el color de su texto, que siempre contrasta con su propio fondo.
- **Revertido en `AppTextField`**: el engorde a 2 px que había puesto
  desplazaba el campo 1 px justo al empezar a escribir, y el salto se nota más
  que la mejora. Su foco sigue siendo el cambio de color de todo el borde.

**Los dos amarillos, documentados**: `brand.yellow` (#FCD200) es el de MARCA
—estrellas de valoración, categorías, tab de la Visita del Papa— y
`UIColors.accentYellow` (#f4c11e) el del CANTORAL —su tab, su FAB y el
destacado ámbar—. Están a cuatro puntos y hacen cosas distintas.

---

## 2026-09-03 01:00 — Los pesos tipográficos, ajustados a lo que la app hace

PLAN_DISENO §C4. Segunda vez que el token resulta ser el raro y no el código.

La escala de pesos que había escrito —500 para acciones, 600 para secciones— me
la había inventado yo. Contando: a 15 px la app usa 600 o 700 en **53 sitios**
y 500 en **3**. Lo mismo con 17 y 18 px, que van a 700. Y había una
incoherencia de escalera: `h2` (22 px) a 800 pesaba más que `h1` (28 px) a 700,
o sea peso subiendo al bajar de tamaño.

- Pesos del token ajustados: `h2` y `h3` a 700, `button` a 600. La escalera
  queda `h0 800 · h1/h2/h3 700 · title/button/overline 600 · resto normal`,
  bajando con el tamaño y sin superar nunca al nivel de arriba.
- Con eso, 45 sitios más pasan a token **sin cambiar de aspecto**: de 321
  `fontSize` a mano a **276**.
- `design.md` §4 y el inventario corregidos.

**Cambian de peso 5 sitios**, los que heredaban del token sin declarar el suyo:
`ComidaScreen` (label de acción), `ScreenHero` en modo compacto, el `subtitle`
de `ThemedText` y la cabecera de notificaciones. De 600 a 700 y de 500 a 600 —
en la dirección de lo que ya hace el resto de la app.

Los 276 que quedan son tamaños fuera de escala (26, 20, 30, 9, 48…) o
combinaciones con un peso que no es el del token: ahí ya no hay regla general
que aplicar (§C6).

---

## 2026-09-03 00:35 — El texto tenue del cantoral ahora se lee, y tres decisiones cerradas

**Corrijo un diagnóstico mío de la entrada anterior**: dije que tres pares
claro/oscuro estaban "del revés" porque el hex de modo oscuro era más oscuro
que el de modo claro. Eso no significa nada — cada color se mide contra SU
fondo. Medidos bien estaban deliberadamente igualados (placeholder 2,92 en
claro y 2,84 en oscuro; leyenda 2,16 y 2,67). No había ningún ternario
intercambiado.

Lo que sí era verdad, aunque no por el motivo que yo daba: **esos valores están
por debajo del mínimo legible** (4,5:1), y es el buscador y la leyenda del
cantoral, la pantalla más usada de la app.

- `Colors.light.textMuted` sube de `#8E8E93` a `#6E6E73`, el primer gris de la
  escala que pasa: 4,54:1 sobre el gris de los campos y 5,07 sobre blanco. En
  oscuro `#8E8E93` ya pasaba y se queda. 10 sitios migrados al token.
- `designTokens.test.ts` gana **tests de contraste** de todos los roles de
  texto contra las superficies donde se pintan de verdad, y `design.md` §5 un
  aviso para que nadie repita mi error de comparar los dos hex entre sí.
- `UIColors`: `activePrimary`/`secondaryText` no eran "el azul activo" y "el
  gris secundario" de la UI — están en el HTML que genera `useSongProcessor`,
  pintando los acordes. Renombrados a `chordBlue` y `chordSecondaryText`.
  Cuatro claves más no las usaba nadie: borradas.
- `design.md` §5 recoge la **regla del radio anidado** (el interior es el
  exterior menos el hueco), que es por qué `SegmentedControl` lleva un 10 con
  `padding: 2` y por qué eso no es deuda.

**Tres decisiones cerradas, para que no se vuelvan a proponer:**

- **Anchuras máximas / layout de iPad: no se tocan.** Decisión del usuario.
- **Capas de superficie en modo oscuro: no.** Dar color propio a las cards
  (`#3A3A3C`) dejaría el texto terciario encima en 3,48:1. Lo de ahora —plano
  con hairline— se lee. Queda un test que avisa si alguien lo intenta.
- **`borderRadius: 10`: no es deuda, es geometría.** Es la regla del radio
  anidado; ahora está escrita.

---

## 2026-09-03 00:05 — Segunda tanda de colores, y un posible bug de contraste anotado

PLAN_DISENO §A5.4 y §A5.5.

- El **destacado ámbar** (la canción o playlist marcada) pasa a `HighlightColors`:
  27 literales en `PlaylistRow`, `SongListItem`, `TransposeBottomSheet`,
  `SongFontBottomSheet` y `TagChip`. Unificada de paso la deriva que tenían
  entre ellos (`#3A2800` en uno, `#3A2D0A` en otro, para el mismo papel).
- **Aquí se acaba el barrido mecánico** (§A5.5). Lo que queda son hex cuyo VALOR
  coincide con un token pero cuyo PAPEL no: el mismo `#1C1C1E` es un gris de
  superficie en un sitio y "texto casi negro" en otro. Cambiarlo por un token
  mal nombrado es peor que dejarlo, porque el nombre pasa a mentir — que es lo
  que este plan vino a arreglar. A partir de aquí hay que abrir el fichero.

**Hallazgo pendiente de mirar en dispositivo (§H11)**: tres pares claro/oscuro
parecen estar del revés — el color de modo oscuro es más oscuro que el de modo
claro. Afecta al placeholder de búsqueda del cantoral y a texto tenue de
`PlaylistRow`, `SongListItem` y `CommandPalette`, con contraste por debajo de
3:1 en ambos modos. Puede ser un tenue deliberado o un ternario intercambiado al
copiar; no se ha tocado nada.

---

## 2026-09-02 23:45 — Los radios a mano bajan de 300 a 122

PLAN_DISENO §E2. Complementa el colapso de la escala de radios del commit
anterior.

- 114 sustituciones **byte-idénticas** (4, 8, 12, 16, 20, 28 y 999 ya coincidían
  con la escala).
- 64 de los valores que la escala colapsó (14, 18, 22), migrados **a propósito**:
  dejarlos a mano creaba el peor de los mundos, la misma card con 14 px si el
  fichero hardcodeaba y 16 si usaba el token. Son 2 px.
- `__tests__/noNewMagicNumbers.test.ts` suma el tercer trinquete: colores,
  tamaños de letra y ahora radios.

Los 122 que quedan son valores que no están en la escala (10 con 23 usos, y
luego 3, 6, 100, 5, 2, 13, 26…): unos son decorativos de un sitio concreto y
otros son un escalón inventado. Hay que mirarlos uno a uno (§E3).

---

## 2026-09-02 23:25 — La escala tipográfica ahora cubre los tamaños que la app usa

PLAN_DISENO §C. `constants/typography.ts` existía desde siempre y **solo lo
importaban 6 ficheros**, con 666 `fontSize` escritos a mano por toda la app.

La causa no era desidia: la escala declaraba siete tamaños (10/13/15/16/22/28/34)
y los cinco más usados del repo —12 con 100 usos, 14 con 71, 11 con 71, 17 con
22 y 18 con 25— **no estaban**. Un token que no cubre tu caso no se usa, se
rodea.

- Escala ampliada con los nombres de iOS, que es de donde vienen los tamaños:
  `h3` 18, `title` 17, `subhead` 14, `footnote` 12, `micro` 11.
- Un token solo trae `fontWeight` cuando el rol lo implica, para poder
  sobrescribirlo sin sorpresas.
- Migrados 345 `fontSize`: **de 666 a 321**, y de 6 ficheros importando el token
  a 96. Solo se tocaron los tokens sin peso propio (byte-equivalentes); los que
  llevan peso, únicamente donde el peso declarado ya coincidía.
- La escala de pesos queda escrita en `design.md` §4: 800 en `h0`, kickers y
  badges · 700 en títulos de card · 600 en secciones · 500 en acciones · normal
  en cuerpo.
- `__tests__/noNewMagicNumbers.test.ts` (antes `noNewHardcodedColors`) suma un
  trinquete de `fontSize` al que ya tenía de colores.

Los 321 que quedan llevan un `fontWeight` al lado que no coincide con el del
token: hay que mirarlos uno a uno y decidir si el sitio se equivoca de peso o si
el token no le vale. Es revisión, no trabajo mecánico (§C4).

- **Archivos**: `constants/typography.ts`, `__tests__/noNewMagicNumbers.test.ts`
  y 85 ficheros de `app/` y `components/`.

---

## 2026-09-02 22:55 — Unificación de tokens de diseño: los nombres ya no mienten

Primera pasada de [`docs/planes/PLAN_DISENO.md`](../docs/planes/PLAN_DISENO.md).
Sin cambios de comportamiento; los cambios visuales son tres, pequeños y
deliberados, y están listados abajo para verificarlos en dispositivo.

- **Colores de marca**: `brand` pasa a ser una paleta **cromática**
  (`success`→`green`, `warning`→`yellow`, `danger`→`purple`). El código dictó el
  alcance: el verde pintaba la pantalla de Reflexiones y el amarillo las
  estrellas de valoración — no eran estados. `accent` se queda, porque sí se usa
  como acento. El estado sigue en `ToastColors` y `SwipeColors`.
- **Roles de color que faltaban**: `textStrong`, `textSecondary`, `textMuted`,
  `link`, `backgroundSunken` y `separator` en `Colors.light`/`Colors.dark`, con
  `themeColors(isDark)` para resolverlos (mismo patrón que `warm(isDark)` de
  Contigo). Más `SystemGray`, `HighlightColors`, `CarismoColors` y
  `LiturgicalColors` (los colores del tiempo litúrgico, que estaban escritos a
  mano dentro de `LiturgicalBadge`).
- **De 1.363 hex literales a 793**: 202 ternarios `isDark ? '#X' : '#Y'` a
  roles, 126 literales a su token de siempre, 50 de la paleta cálida de Contigo.
- **Sombras** renombradas por función (`card`/`raised`/`hero`/`overlay`): con
  nombres de talla el orden mentía, `lg` (0.3) era más marcada que `xl` (0.18).
- **Radios** colapsados de nueve escalones a siete, en la rejilla de 4 px.
- **Responsive**: había **dos** hooks con umbrales distintos y el que
  documentaba `DESIGN.md` tenía cero usos; borrado. `useResponsiveLayout` es el
  único, y sus cortes salen ya de `constants/breakpoints.ts`.
- **Foco**: nuevo `focusRing` y aplicado en `AppTextField` — el foco no puede
  distinguirse solo por color.
- **Panel** (repo `mcmpanel`): `src/lib/brandTokens.ts`, espejo de
  `constants/colors.ts`, para que lo que representa datos de la app se pinte con
  los colores de la app. Y el panel queda declarado oscuro-only.
- **Guardarraíl**: `__tests__/designTokens.test.ts` comprueba que `global.css` no
  se desincroniza de `constants/colors.ts`, que ningún token de marca se llame
  como un estado, y que las escalas siguen siendo monótonas.

**Pendiente de ver en un dispositivo** (`PLAN_DISENO` §H9): la sombra de toasts
y FABs (0.30 → 0.22), los radios (`lg` 14→16, destacadas 18→20, hero 22→20) y el
gris de texto secundario, unificado en el par con más contraste de los dos que
había.

- **Archivos**: `constants/colors.ts`, `constants/uiStyles.ts`,
  `constants/breakpoints.ts`, `global.css`, `hooks/useResponsiveLayout.ts`
  (borrado `hooks/useResponsive.ts`), `__tests__/designTokens.test.ts` y ~95
  ficheros de `app/` y `components/`.

---

## 2026-09-02 22:20 — `design.md`: guía de diseño prescriptiva para agentes (+ plan de unificación)

- **Qué es**: nuevo [`design.md`](../design.md) en la raíz del monorepo,
  inspirado en el `design.md` público de Vercel. No es un catálogo: es el
  **criterio** con el que un agente construye interfaz — qué se prioriza cuando
  dos requisitos chocan, los tres territorios visuales (institucional, Contigo,
  evento) y qué se comparte entre ellos, la API de componentes que ya existen,
  los antipatrones que no se envían y la checklist previa a dar una pantalla
  por buena.
- **Reparto de papeles**: `design.md` = reglas (prescriptivo) ·
  `docs/desarrollo/DESIGN.md` = inventario de valores (descriptivo) ·
  `mcm-app/constants/*.ts` = fuente de verdad. Anotado en la cabecera de ambos
  documentos para que no vuelvan a divergir sin que se note.
- **`mcmpanel/design.md`** (repo `mcmpanel`): el panel mantiene su estética
  oscura tipo consola, pero queda por escrito lo que sí comparte con la app —
  pintar con los colores reales de MCM lo que representa datos de la app,
  espejar catálogos en vez de reinventarlos, vocabulario común y la forma de los
  datos por encima de la estética.
- **`docs/planes/PLAN_DISENO.md`** (nuevo): las incoherencias reales detectadas
  con evidencia (entre otras: `accent`/`danger` significan cosas distintas en la
  capa RN y en la capa CSS; 1.363 hex hardcodeados, casi todos grises de sistema
  que no existen como token; los nombres de `shadows` no siguen el orden de
  intensidad) más las mejoras propuestas, cada una con destino decidido y
  ejecutable en un commit. Registrado en `BACKLOG.md` §2.G y en
  `docs/planes/README.md`.
- **Archivos**: `design.md`, `docs/planes/PLAN_DISENO.md`,
  `docs/desarrollo/DESIGN.md`, `docs/README.md`, `docs/planes/README.md`,
  `docs/planes/BACKLOG.md`, `CLAUDE.md`, `mcm-app/AGENTS.md`. Sin cambios de
  código.

---

---

## 2026-09-01 20:30 — Enlaces de canción: Spotify, partituras de Drive y otras webs

- **Qué**: soporte de los tres campos nuevos del cantoral (`spotifyLinks`,
  `driveLinks`, `otherLinks`), que se pintan en una sección **Enlaces** de la
  hoja de multimedia. Antes solo existían vídeos y audios, así que un enlace de
  Spotify o una partitura no tenían dónde ir.
- **La distinción que importa**: `spotifyLinks` es el único que SALE de la app
  (con Spotify no hay embed posible: abre su app y el usuario vuelve a mano).
  `driveLinks` y `otherLinks` se abren a **pantalla completa dentro** de la app,
  en un visor nuevo. Un enlace de Drive en `audioLinks` sigue sonando en el
  reproductor flotante: el tipo lo decide el campo, no la URL — no hay
  auto-detección por dominio.
- **Visor** (`SongLinkViewer`): `Modal` a pantalla completa con WebView (iframe
  en web). Drive se carga por `/preview` (el `/view` de compartir no se deja
  embeber) y al abrirlo fuera va la URL original, que es la que captura la app
  de Drive. Si el embed falla, ofrece abrirlo fuera en vez de dejar la pantalla
  en blanco. No usa el reproductor flotante a propósito: una partitura se lee
  mientras se toca, y el PiP está pensado para lo contrario.
- **Archivos**: `types/songMedia.ts`, `components/song-media/SongLinkViewer.tsx`
  (nuevo), `components/song-media/SongMediaSheet.tsx`,
  `app/screens/SongDetailScreen.tsx`, `components/SongListItem.tsx` (indicador
  🔗 en la fila), `app/screens/SongListScreen.tsx`,
  `__tests__/songLinks.test.tsx` (nuevo).
- **Docs**: `docs/funcionalidades/ENLACES_CANCION.md`. Contrato de los campos:
  `docs/CAMPOS_CANCIONES.md` §3.1 del repo `mcmapp-cantoral`.

## 2026-08-30 13:49 — Los ajustes de lectura del evangelio se quedaban sin scroll (y sin control de tamaño)

- **El problema**: en "Ajustes de lectura" (Contigo → evangelio) el contenido
  iba en un `View` a pelo. El `BottomSheet` compartido tiene tope de altura y
  `overflow: hidden`, así que con la letra grande la vista previa —que se pinta
  al tamaño elegido, hasta 220%— crecía hasta comerse la hoja entera: la barra
  de tamaño y el selector de tema quedaban recortados fuera de pantalla, sin
  scroll posible y sin forma de volver a bajar la letra.
- **Arreglo**: dos topes. El contenido entero va en un `ScrollView` acotado
  (66% de la ventana) y la vista previa scrollea dentro de su propia caja
  (máximo 26% de la ventana, entre 110 y 240 px), de modo que los controles
  quedan siempre a la vista sea cual sea el tamaño de letra.
- La barra de tamaño lleva ahora `onPanResponderTerminationRequest: () => false`
  para que el `ScrollView` no le robe el gesto a mitad de arrastre.
- Guardarraíl en `__tests__/readerSettingsSheetScroll.test.tsx`: si alguien
  vuelve a poner un `View` sin acotar, el test falla.
- Archivos: `components/contigo/ReaderSettingsSheet.tsx`,
  `__tests__/readerSettingsSheetScroll.test.tsx`.

## 2026-08-27 13:32 — Los calendarios ICS se precachean en Firebase (20× más rápidos)

- **El problema, medido**: el `.ics` de Google Calendar se genera en caliente en
  cada petición. Contra el feed real de MCM Europa, TTFB de 0,87–1,33 s y
  transferencia de ~2 ms (81 KB en crudo, 21 KB con gzip, 149 eventos). El
  99,8 % de la espera es Google generando el fichero, y manda
  `Cache-Control: no-store` **sin ETag**: no hay caché HTTP ni revalidación
  posible. Ninguna optimización de red en el cliente puede arreglarlo (se
  evaluó `react-native-nitro-fetch` para esto y no aplica por este motivo).
- **Nueva Cloud Function `cacheCalendarIcs`** (schedule cada 2 h): descarga y
  parsea los ICS de `/calendars` y los deja en `/calendarEvents`. La app pasa de
  ~1,2 s por calendario a una lectura de tres campos sobre la conexión que ya
  tenía abierta con Firebase.
- **Parser extraído a `utils/icsParser.ts`** (puro, sin RN) y partido en dos
  fases: `parseICSPortable` (sin localizar → cacheable, la función corre en
  `us-central1`) + `localizeEvents` (convierte a la hora del dispositivo). Sin
  esa separación, cachear habría mostrado todos los eventos en hora de Chicago.
  La igualdad `parseICS === localizeEvents ∘ parseICSPortable` está blindada con
  un test.
- **`updatedAt` solo cambia si el contenido cambió** (se compara un sha256): una
  apertura normal de la app no descarga el nodo. `checkedAt`, que sí se escribe
  en cada ejecución, es lo que indica si el cron sigue vivo.
- **Fallback intacto**: si el nodo no cubre un calendario (delegación con
  `extraCalendars` recién añadidos), o si `checkedAt` tiene más de 24 h, se baja
  el ICS directamente como antes.
- **Fix: el proxy CORS se usaba también en nativo**, donde no hay CORS que
  sortear. Era un round-trip entero de más contra un feed que ya tarda 1 s, y si
  el proxy fallaba se pagaban dos esperas. Ahora es exclusivo de web.
- **Fix: la caché local se pinta antes de comprobar el estado de la red**
  (`getNetworkStateAsync` es un salto nativo y no hace falta para leer disco).
- Firebase: nodo nuevo `/calendarEvents` (lectura pública, escritura cerrada —
  solo lo escribe el Admin SDK). **Para activarlo basta con desplegar la función**
  (`cd mcm-app && firebase deploy --only functions`): las reglas vivas hoy son las
  antiguas y ya permiten la lectura. El bloque añadido a `database.rules.json` es
  para el día que se despliegue el fichero (que deniega por defecto en la raíz);
  desplegarlo NO es parte de este cambio y tiene sus propios requisitos, ver
  `docs/SEGURIDAD.md`. Ojo: el workflow `deploy-firebase-rules.yml` se dispara al
  mergear a `production` si cambia `database.rules.json` — hoy se salta por falta
  del secret, pero conviene saberlo.
- Documentación completa en `docs/funcionalidades/CALENDARIOS.md`.
- Archivos: `utils/icsParser.ts` (nuevo), `hooks/useCalendarEvents.ts`,
  `functions/src/index.ts`, `functions/scripts/sync-ics-parser.mjs` (nuevo),
  `functions/package.json`, `database.rules.json`,
  `__tests__/icsParser.test.ts` y `__tests__/useCalendarEventsCache.test.ts`
  (nuevos, +20 tests).

## 2026-08-26 09:21 — Añadida dependencia expo-observe (EAS Observe)

- Instalado `expo-observe` (~57.0.16) vía `npx expo install expo-observe`
  para poder enviar métricas de la app a EAS Observe.
- Es un módulo nativo (trae código iOS/Android) sin config plugin: no
  requiere cambios en `app.config.ts`, solo autolinking en el build nativo.
- **Requiere build de tienda antes de mergear a `production`** — no se puede
  entregar por OTA. Commit con `[skip-ota]`.
- Archivos: `mcm-app/package.json`, `mcm-app/package-lock.json`.

## 2026-08-23 19:35 — Mensaje de WhatsApp del coro: numeración correlativa, título dinámico y enlace a la nube

- **Numeración de canciones**: cada línea del mensaje formateado empieza ahora
  por `1. `, `2. `, `3. `… correlativos a lo largo de todo el mensaje (antes
  usaba la inicial de la categoría o un `•`), para que WhatsApp lo reconozca
  como lista numerada. El título de la canción va en negrita y el número de
  canción (`#123`) se mueve al final de la línea con formato código+negrita
  (``*`#123`*``).
- **Enlace a la nube**: si la playlist está subida (`sharing.link`), el
  mensaje cierra con el enlace (`☁️ https://mcm.expo.app/playlist?p=1234`) y
  el código de 4 dígitos.
- **Título del mensaje**: usa el nombre real de la playlist (`link.name`) en
  mayúsculas si existe; si no, el nombre por defecto (ver debajo).
- **Nombre por defecto de playlist**: `defaultPlaylistName()` (usada al
  subir al coro, exportar `.mcm` y exportar PDF) ya no propone «Playlist
  \<fecha\>» sino «Canciones \<fecha\>», y esa fecha ya no es la de hoy sino
  la del **próximo fin de semana**: si hoy es sábado o domingo se queda esa
  fecha, y de lunes a viernes salta al sábado que viene. Nueva función
  `nextChoirDate()` en `utils/playlistCodes.ts`.
- **Archivos**: `utils/playlistCodes.ts`, `app/screens/SelectedSongsScreen.tsx`,
  `__tests__/playlistCodes.test.ts`.

## 2026-08-22 19:00 — `useShakeDetector`: `expo-sensors` ahora se carga con `require` perezoso, no `import()` dinámico

- **Motivo**: al subir la cobertura de tests, se detectó que bajo Jest el
  `import('expo-sensors')` dinámico no se transforma a CommonJS y nunca
  resuelve — ni siquiera con un mock. La lógica de detección de sacudidas
  (picos de aceleración, ventana, cooldown) llevaba así desde siempre sin
  ningún test que la ejerciera de verdad.
- **Cambio**: mismo patrón perezoso que `getGoogleSignin` en
  `utils/platformAuth.native.ts` — `require('expo-sensors')` dentro del
  `useEffect`, envuelto en `try/catch` en vez de `.then()/.catch()`. Para
  Metro (sin code splitting) el comportamiento es equivalente: lo único que
  importaba era CUÁNDO se evaluaba el módulo, no si era `import()` o
  `require`. Sin cambios de comportamiento para el usuario.
- Ahora sí cubierto por tests: `__tests__/useShakeDetector.test.ts` (picos,
  ventana, cooldown, ref del callback, re-suscripción por cambio de opciones,
  degradación silenciosa si el módulo nativo no está).
- Archivo: `hooks/useShakeDetector.ts`.

---

## 2026-08-20 12:30 — Modo Coro: caducidad a 12h (antes 24h) con alargue por actividad, y arreglo de la restauración de sesión

- **Caducidad más corta y con alargue**: una sesión de "modo Coro" ahora dura
  **12h** desde que arranca (antes 24h). Si el líder publica canción o
  playlist dentro de las **2h previas** a esa caducidad, la sesión se alarga
  **12h más** desde ese momento — así una celebración larga no se corta a
  media canción, pero una sesión olvidada sin uso caduca igual. Nuevo:
  `shouldRenewChoirSession`/`extendChoirSession` en
  `services/choirSessionService.ts`, conectados en
  `contexts/ChoirSessionContext.tsx` (`publishCurrent`/`publishPlaylist`).
- **Fix**: una sesión de coro guardada (para retomarla al reabrir la app)
  nunca se restauraba. El efecto que limpia `AsyncStorage` cuando
  `mode === 'off'` corría ya en el primer render, con el estado inicial, y
  borraba la sesión persistida antes de que el efecto de restauración
  (que espera a `deviceId`) llegara a leerla. Arreglado con un flag
  `restored` que hace esperar la limpieza hasta que la restauración ha
  tenido su oportunidad.
- Tests: `__tests__/choirSessionService.test.ts`,
  `__tests__/choirSessionContext.test.tsx`.

## 2026-08-20 10:15 — "Reducir movimiento" completo, cierre de la auditoría de animaciones

Últimos dos huecos de la auditoría de `animate-expo` (ver
`docs/planes/archivo/ANIMACIONES.md`):

- **`SuccessPhase`** (pantalla de agradecimiento del wizard de evaluación): con
  "reducir movimiento" el icono aparece directamente escalado a 1 (sin el
  muelle con rebote) y el ripple —un bucle infinito de escala— no arranca. La
  celebración se confirma con el icono y el texto, no con algo que se repite
  solo de fondo.
- **`BreathingPhase`** ("Para un momento..." al entrar en Revisión): se queda
  con el ciclo de textos "Respira... / Inspira..." al mismo ritmo —es
  contemplativa y puntual, decisión del usuario de no tocarle el sentido— pero
  los tres anillos dejan de latir en escala.

Con esto, "reducir movimiento" queda cubierto en toda la app **menos
Carismochito**, que se deja tal cual a propósito: es un huevo de pascua que el
usuario activa agitando el móvil, y quien entra ahí con esa opción activada es
porque quiere.

Archivos: `components/evaluation/SuccessPhase.tsx`,
`components/contigo/BreathingPhase.tsx`. Sin cambios de comportamiento fuera de
"reducir movimiento": typecheck limpio, 1042 tests en verde, mismos 39 warnings.

## 2026-08-19 22:30 — `.value` → `.get()`/`.set()` en todos los shared values

Migración mecánica de los 229 accesos directos a `.value` de Reanimated en 32
ficheros. Misma API, pero **el React Compiler no puede seguir `.value`** y le
generaba un aviso a cada uno: **los warnings del linter bajan de 49 a 39**.

También comprobado que **no hace falta tocar nada para los 120 fps**:
`CADisableMinimumFrameDurationOnPhone: true` ya lo inyecta `@expo/config-plugins`
en el `Info.plist` por defecto, así que en iPhones ProMotion el presupuesto de
frame ya es de 8 ms. (Estaba anotado como pendiente en
`docs/planes/archivo/ANIMACIONES.md`; queda cerrado.)

Sin cambios de comportamiento: 1042 tests en verde y typecheck limpio.

## 2026-08-19 21:45 — Slider de lectura, `scheduleOnRN` y toasts

- **`ReaderSettingsSheet`** (tamaño de letra de Contigo): el agarre de la barra
  crece mientras el dedo está encima, háptica de tope al pasarse de los extremos
  (una sola vez por llegada, no una por frame) y arrastrar después de tocar los
  botones A/A vuelve a responder — el último valor no se resincronizaba, así que
  volver con el dedo al mismo sitio no hacía nada.
- **`runOnJS` → `scheduleOnRN`** (`react-native-worklets`) en los 9 ficheros que
  lo usaban: `runOnJS` está deprecado en Reanimated 4.
- **`AppToastContext`** respeta "reducir movimiento": el toast solo funde, sin
  traslación ni escala.

Archivos: `components/contigo/ReaderSettingsSheet.tsx`, `contexts/AppToastContext.tsx`,
`components/tabs/tabBarController.ts`, `components/CarismochitoOverlay.tsx`,
`components/calendar/SwipeableMonthCalendar.tsx`, `components/contigo/BreathingPhase.tsx`,
`app/screens/{ComunicaScreen,SongDetailScreen,HorarioScreen}.tsx`, `app/(tabs)/calendario.tsx`.

## 2026-08-19 21:05 — Cantoral: tono y cejilla se sienten (y ya no rozan el borde)

- **Todas las hojas** (`BottomSheet`) reservan ya el safe-area inferior. Antes
  solo ponían 8 px fijos, así que en móviles con barra de gestos el último
  control quedaba pegado al indicador. Nueva prop `safeAreaBottom` (por defecto
  `true`); `NotificationsBottomSheet` la pone a `false` porque ya se come el
  inset en su propia lista.
- Los ±1 de TONO y los ± de CEJILLA animan la pulsación (90 ms de bajada,
  140 ms de vuelta) en vez de saltar de golpe, y la CEJILLA gana el mismo "pop"
  del valor que ya tenía el tono, además de mantener-pulsado para repetir.
- Al tope de cejilla (0) el botón ya no es mudo: háptica de aviso (`h.limit`,
  nueva en `utils/haptics.ts`) y un meneo corto del valor. Un botón que no hace
  NADA se lee como app colgada, no como "hasta aquí".
- Háptica también en los dos botones de restablecer, que no tenían.
- Las animaciones de la hoja pasan de Reanimated al `Animated` de RN: viven
  dentro del `Modal` transparente, donde los estilos de Reanimated 4 no se
  aplican — o sea que el pop del tono probablemente no se veía nunca.

Archivos: `components/TransposeBottomSheet.tsx`, `components/BottomSheet.tsx`,
`components/NotificationsBottomSheet.tsx`, `utils/haptics.ts`.

## 2026-08-19 20:25 — BottomSheet: el arrastre se siente como debe

El arrastre para descartar la hoja compartida (la usan una veintena de pantallas)
tenía tres cosas mal, todas de "feel":

- El umbral de velocidad estaba en `400` contra el `vy` de `PanResponder`, que va
  en **px/ms**: eran 400.000 px/s, inalcanzable. La rama de velocidad no se
  ejecutaba NUNCA, así que el flick corto y rápido hacia abajo —el gesto natural
  para descartar— no cerraba la hoja. Ahora `0.5` px/ms.
- Tirar hacia arriba no movía nada: la hoja se quedaba clavada bajo el dedo.
  Ahora hay resistencia elástica (cede un 20%).
- El muelle de vuelta arrancaba de velocidad cero, como si la hoja se hubiera
  soltado sola. Ahora se le pasa la velocidad del gesto.

Además: háptica ligera en el instante en que el gesto se compromete a cerrar, y
`useWindowDimensions` en lugar de `Dimensions.get(...)` leído en el render (no se
recalculaba al girar el móvil, y el tope de altura se quedaba en el de portrait).

NO se migra a Reanimated pese a lo que pide la skill `animate-expo`: dentro de un
`Modal` transparente los estilos de Reanimated 4 no se aplican (ver la cabecera
de `components/BottomSheet.tsx`, incidente del 2026-08-09). Razonado en
`docs/planes/archivo/ANIMACIONES.md`.

Archivos: `components/BottomSheet.tsx`, `__tests__/bottomSheetLifecycle.test.tsx`
(6 tests nuevos sobre `shouldCloseOnRelease` / `dragOffsetFor`).

## 2026-08-19 19:40 — Auditoría de animaciones con la skill `animate-expo`

- Instalada la skill `animate-expo` de `emilkowalski/skills` (entrada nueva en
  `skills-lock.json`).
- Auditoría completa de las animaciones de la app contra ella en
  `docs/planes/archivo/ANIMACIONES.md`: qué ya está bien, qué eran falsos positivos
  y qué queda pendiente por orden de valor (el gordo: `BottomSheet.tsx` sigue
  con `PanResponder` + core `Animated`).
- `constants/animations.ts`: nuevas curvas canónicas (`motionEasings`) y muelles
  en la forma `duration` + `dampingRatio` (`springs`), añadidos AL LADO de
  `reaEasings` para no cambiar el feel de lo ya afinado.
- `components/ui/PressableScale.tsx` y `components/ui/CelebrationBurst.tsx`
  respetan ya "reducir movimiento" del sistema — antes no lo hacía ningún
  componente de la app. El emoji del burst deja de arrancar en `scale(0)`.

## 2026-08-15 21:30 — Aviso: el CI lleva parado desde abril

Al arreglar los 4 errores de `typecheck:tests` de la #334 salió a la luz que
**GitHub Actions no ejecuta nada en este repo desde el 2026-04-10**: por eso
llevaban meses en `main` sin que saltara nadie. Ningún PR se está verificando de
verdad, aunque el workflow siga en el repo.

Anotado como tarea de prioridad máxima en `TODO.md` §0 y en el puntero rápido de
`docs/planes/BACKLOG.md`. Mientras siga roto, los cuatro pasos de `verify.yml`
(`typecheck`, `typecheck:tests`, `lint`, `test -- --ci`) hay que pasarlos en
local antes de mergear.

También en `CLAUDE.md`: una regla que se puede romper sin enterarse va en un
test-guardarraíl, no en un documento (el modelo es `tabsLayoutWebSafety.test.ts`).

## 2026-08-15 20:15 — Repaso de warnings (111 → 51) y reordenación de los planes

**Warnings del compilador de React, sin silenciar ninguno:**

- `useRef(new Animated.Value(x)).current` → `useAnimatedValue(x)` en
  `BottomSheet`, `OTAUpdatePrompt` y `CarismochitoDialogs` (9 sitios). El patrón
  viejo construía un `Animated.Value` nuevo en cada render solo para tirarlo.
- Los dos `PanResponder` de `BottomSheet` pasan a un único `useMemo`, con la
  lógica de soltar/cancelar compartida en vez de duplicada (misma historia: se
  creaban y se descartaban en cada render).
- `ReadingCalendarSheet` re-centraba el mes leyendo y escribiendo un ref durante
  el render; ahora usa el patrón oficial de ajuste de estado.
- Los dos efectos de auto-import por enlace de `SelectedSongsScreen` (`?p=`,
  `?coro=`, `?c=`, `?d=`) estaban ~900 líneas ANTES de `handleJoinChoir` y
  `offlineFilenameResolver`, que es justo lo que leen: se mueven detrás de sus
  dependencias.
- `exhaustive-deps` reales: `onChoir` en `QrScannerModal`; `evangelio` y
  `SelectedSongsScreen` capturaban un objeto entero donde bastaba un método o un
  escalar. Y fuera imports muertos en `calendario`, `cancionero` y `mas`.

Los **51 restantes son irreducibles** y están clasificados uno a uno en
`docs/desarrollo/WARNINGS.md` (falsos positivos de Reanimated, patrón de "ref al
último callback", código congelado y los tres gigantes exentos). 860 tests en
verde, `tsc` limpio.

**Documentación** — que se vea de un tirón qué plan está hecho:

- `plans/` (los 15 planes de la auditoría, todos ejecutados) sale de la raíz del
  repo y pasa a `docs/planes/archivo/auditoria-2026-08/`; `PLAN_TAGS.md` también
  se archiva. Nuevo `docs/planes/README.md` con el estado de cada plan y la
  regla: **lo que está en `archivo/` está hecho, no se re-ejecuta**.
- Etiquetas del cantoral ✅ cerradas del todo (la fase del generador de
  `mcmapp-cantoral` ya está). Widget y Panel Pañuelo salen de la cola a "futuro
  lejano". La Fase 1 de calidad (trocear gigantes) queda descartada, con el
  razonamiento de cómo organizar código que solo edita una IA en
  `PLAN_CALIDAD.md` §0.
- Corregidas las referencias a la rama `claude/compact-tabs-bar-uxxaoz`, que se
  mergeó en la #313 y ya no existe.

## 2026-08-13 21:40 — Etiquetas del cantoral (`{tags:}`): botón del header, nube y pantalla de etiqueta

Sistema de **etiquetas libres y transversales** para las canciones ("viejunas",
"domingo de ramos", "infantiles"…), sobre el diseño 1d de Claude Design. Una
etiqueta no es un filtro: es una puerta de entrada al cantoral. Documentación
completa en `docs/funcionalidades/ETIQUETAS.md`.

Qué se ve:

- **Botón 🏷️ en el header del cantoral**, junto a la lupa, como bar item nativo
  (`CategoriesScreen`). **Solo aparece si hay canciones etiquetadas**: mientras
  no las haya, el cantoral está exactamente igual que hoy.
- **Hoja con la nube de etiquetas**, ordenadas por uso, con emoji opcional y el
  recuento dentro del chip; el tamaño del chip cuenta el uso.
- **Pantalla de una etiqueta** = `SongListScreen` con la categoría virtual
  `__TAG__:<slug>` (hermana de `__ALL__`), **agrupada por categoría** con
  cabeceras de sección, y una **barra de contexto** con la etiqueta activa (✕)
  y las etiquetas que coexisten en el resultado, para cruzar en AND sin modal
  de filtros. Nunca se ofrece una etiqueta que daría cero resultados.
- **El buscador entiende etiquetas**: los labels y slugs entran en el
  `searchableText`, así buscar "ramos" saca las canciones etiquetadas aunque no
  lleven la palabra en el título.
- **Chips de etiqueta en la ficha de la canción** (`SongMediaSheet`); tocarlos
  abre la pantalla de esa etiqueta.

Datos: las etiquetas nacen en `mcmapp-cantoral` como directiva `{tags:}` en el
`.cho` y llegan como `tags: string[]` en `songs/data`; el catálogo de metadatos
(label, emoji, alias) es **opcional** y vive en `songs/tags`. **No hay nodo
nuevo que proteger** ni cambios en `database.rules.json` (`songs` ya es
`.read: true`), ni caché nueva: el índice inverso se construye con un memo
sobre los datos ya descargados. Una etiqueta que no está en el catálogo
funciona igual, con el slug capitalizado.

⏳ Falta la parte de `mcmapp-cantoral` (parsear `{tags:}` en el generador y
publicar `songs/tags`); hasta entonces no se ve nada, por diseño.

Archivos: `utils/songTags.ts` (nuevo), `hooks/useSongTags.ts` (nuevo),
`components/song-tags/{TagChip,TagCloudSheet,TagContextBar}.tsx` (nuevos),
`app/screens/CategoriesScreen.tsx`, `app/screens/SongListScreen.tsx`,
`app/screens/SongDetailScreen.tsx`, `components/song-media/SongMediaSheet.tsx`,
`types/songMedia.ts`, `utils/filterSongsData.ts`, `__tests__/songTags.test.ts`
(nuevo). OTA-safe: sin dependencias nativas nuevas.

## 2026-08-13 18:20 — Reglas de Firebase listas para desplegar, con diagnóstico en ambos lados

**Reglas** (`database.rules.json`, reescrito). Los permisos que el panel
necesita cuelgan ahora de dos banderas en `/_config` (`legacyPanelWrites`,
`legacyNotificationsOpen`): con ellas en `true` todo funciona igual que hoy y
se apagan desde la consola sin desplegar. **Hay que sembrar `/_config` ANTES de
desplegar** (`firebase-seed/config.json`) o el panel se queda sin permisos.
Guía completa en `docs/desarrollo/FIREBASE_REGLAS.md`.

Bugs de las reglas que habrían roto la app:

- `activities/<ev>/evaluacion/updatedAt` lo escribe la app al enviar una
  evaluación y estaba denegado — sin él, ningún dispositivo se entera de que
  hay respuestas nuevas. Igual para `jubileo/evaluacion/**`, que no existía.
- **Escalada de privilegios en `users/$uid/isAdmin`**: el `.write` del nodo
  cascadeaba hasta el flag, así que cualquiera con sesión podía nombrarse admin
  y abrirse el panel secreto del cantoral. Cortado con un `.validate` (un
  `".write": false` debajo NO lo arregla: la cascada no se revoca).
- Los `.validate` de `playlistShares`/`choirSessions` estaban en el padre, donde
  los `update()` parciales no los reevalúan. Movidos a la hoja.

Fugas cerradas: `surveys/<id>/respuestas` y `<evento>/evaluacion/respuestas`
dejan de ser legibles en bloque (llevan `userName`, `userDelegation`, `userId`);
cada dispositivo lee la suya.

**App**:

- `useFirebaseData` ya no hace `get()` del nodo entero en la primera carga. Se
  traía las respuestas de todo el mundo para pintar un formulario. Ahora pide
  siempre `updatedAt`/`hidden`/`data` por separado.
- Acepta `path: null` para "sin nodo que mirar". `EventHomeScreen` consultaba un
  path inventado (`__noop__/<slug>`) por cada tarjeta de sección; con reglas
  cerradas eso es un `PERMISSION_DENIED` por render.
- Nuevo `utils/firebaseErrors.ts`: un `PERMISSION_DENIED` ya no se reintenta
  (nunca se arregla esperando) y **se reporta a Sentry** con la operación y el
  path, deduplicado por sesión para no reventar la cuota. Buscar
  `[firebase-rules]`.
- Test de contrato de las reglas (`__tests__/databaseRules.test.ts`, 170 casos)
  que las evalúa contra el inventario real de paths de la app y del panel, con
  las banderas puestas, apagadas y sin sembrar.

**Panel** (repo mcmpanel): deja de leer la raíz de la base de datos —
imprescindible, porque conceder `.read` en `/` es conceder `/users`— y modal
_ERROR DE REGLAS DE FIREBASE_ con el path denegado y qué mirar.

**Pendiente**: la sección Usuarios del panel y el contador de destinatarios del
composer dejan de funcionar al desplegar. No tienen bandera a propósito
(`/users` es el diario de Contigo; `/pushTokens` enumerable es poder mandar push
a todos). Se arreglan con auth real en el panel — decisión D2.

## 2026-08-12 21:40 — Archivar un evento desde el panel ya funciona de verdad

- **B1 completo.** La app solo aplicaba el `_meta` que edita el MCM Panel
  (`title`/`tintColor`/`bannerText`/`status`) al **evento activo**. Todo lo
  demás salía del registry hardcodeado, así que archivar o desarchivar
  cualquier otro evento desde el panel no tenía ningún efecto, y la lista de
  "Eventos pasados" ignoraba también el título y el color que dijera el panel.
- Ahora se leen los `_meta` de **todos** los eventos del registry y se mergean;
  "Eventos pasados" se construye de esa lista ya mergeada, así que el estado
  archivado sale siempre de lo que diga el panel, sin publicar versión.
- **C3**: tipados `global.appReviewMode` y `data.appReviewBackup` como
  opcionales (el modo revisión de las tiendas que gestiona el panel) y
  documentado el mecanismo en `docs/contratos/PANEL_PERFILES.md` §1.6. La app
  no los lee: el efecto le llega ya aplicado en las `tabs`.
- Archivos: `hooks/useEventMeta.ts` (nuevo `useEventsMeta`),
  `contexts/ActiveEventContext.tsx` (expone `events` mergeados),
  `app/screens/EventosPasadosScreen.tsx`, `types/profileConfig.ts`.
- Docs: `PANEL_PERFILES.md`, `PLAN_INTEGRACIONES.md`, `BACKLOG.md`, `COROS.md`.

## 2026-08-12 20:35 — Menú de la playlist: opciones vivas, orden por uso y arreglos

- **Solo se ofrece lo que se puede hacer**: con la lista vacía siguen visibles
  las de importar, el hub del coro y el enlace del coro (que no depende de tu
  selección) — antes ese enlace desaparecía sin motivo. Vaciar, exportar, subir
  y compartir siguen ocultándose.
- **Orden por frecuencia real**: Mi coro → Exportar y compartir → Coro en vivo →
  Códigos y QR → Archivo → Vaciar (Archivo baja, que es lo más raro de usar).
- **Arreglo**: en una sesión en vivo que cuelga de un coro ya no se ofrece
  «cambiar el código» — la clave _es_ el coro, así que cambiarla la desataba de
  él y el resto del coro no la encontraba. Su QR usa ahora `?coro=<id>`.
- **Un toque menos**: si abres «guardar» sin tener coro elegido, después de
  elegirlo la hoja vuelve a guardar en vez de dejarte en el inicio.
- Archivos: `app/screens/SelectedSongsScreen.tsx`,
  `components/playlist/ChoirSheet.tsx`.

## 2026-08-12 20:35 — Menú de la playlist: opciones vivas, orden por uso y arreglos

- **Solo se ofrece lo que se puede hacer**: con la lista vacía siguen visibles
  las de importar, el hub del coro y el enlace del coro (que no depende de tu
  selección) — antes ese enlace desaparecía sin motivo. Vaciar, exportar, subir
  y compartir siguen ocultándose.
- **Orden por frecuencia real**: Mi coro → Exportar y compartir → Coro en vivo →
  Códigos y QR → Archivo → Vaciar (Archivo baja, que es lo más raro de usar).
- **Arreglo**: en una sesión en vivo que cuelga de un coro ya no se ofrece
  «cambiar el código» — la clave _es_ el coro, así que cambiarla la desataba de
  él y el resto del coro no la encontraba. Su QR usa ahora `?coro=<id>`.
- **Un toque menos**: si abres «guardar» sin tener coro elegido, después de
  elegirlo la hoja vuelve a guardar en vez de dejarte en el inicio.
- Archivos: `app/screens/SelectedSongsScreen.tsx`,
  `components/playlist/ChoirSheet.tsx`.

## 2026-08-12 19:40 — Rediseño de «Tu selección»: las playlists cuelgan de un coro

- **Concepto nuevo: el coro es la entidad**. Se crea un coro («Coro Consolación
  Castellón»), se elige una vez en el dispositivo y a partir de ahí las
  playlists cuelgan de él. Importar la del domingo es **un toque** («Importar la
  última»); el histórico enseña nombre, fecha y el código en pequeñito. Los
  códigos y QR pasan a ser una opción secundaria, y todos los antiguos siguen
  funcionando (el contenido sigue en `/playlistShares/<code>`).
- **Nuevo nodo `/choirs/<choirId>`** con el índice de playlists del coro y
  `createdBy`, para que el panel pueda borrar coros y retocar nombres/fechas.
  Reglas de RTDB añadidas (lectura pública enumerable, escritura por coro).
- **Actualizar una playlist ya subida** deja de ser imposible: la app recuerda
  el enlace con la nube (código + coro + firma de la lista) y ofrece
  «Actualizar «X»» o «Subir como nueva». La cabecera dice si hay **cambios sin
  guardar**. Cualquiera puede machacar la de otra persona con la contraseña
  `coco`; si la subiste tú desde ese dispositivo, sin contraseña.
- **Importar ya no interroga**: venir de un enlace, un QR o el coro reemplaza la
  selección y deja **10 s de «Deshacer»** (canciones y enlace). El diálogo de
  «reemplazar / añadir» se queda solo para los archivos `.mcm`. **Vaciar** pasa
  a la cabecera, sin confirmación y con deshacer.
- **Coro en vivo por coro, no por código**: se entra por el nombre del coro,
  la sesión **caduca sola a las 24 h** desde que empezó (antes 2 semanas, y se
  estiraba sola) y se puede tomar el mando — sin contraseña si eres el mismo
  usuario desde otro dispositivo, con `coco` si es de otra persona.
- **Enlaces nuevos**: `/playlist?coro=<id>` (importa siempre la última) y
  `/coro?coro=<id>` (sesión en vivo). Reconocidos también por el escáner de QR.
- Archivos: `utils/choirIds.ts`, `utils/playlistSync.ts`,
  `services/choirDirectoryService.ts`, `services/choirSessionService.ts`,
  `services/cloudPlaylistService.ts`, `hooks/usePlaylistSharing.ts`,
  `hooks/useMyChoir.ts`, `hooks/usePlaylistLink.ts`,
  `components/playlist/ChoirSheet.tsx`, `components/playlist/PlaylistHeaderBar.tsx`,
  `app/screens/SelectedSongsScreen.tsx`, `app/playlist.tsx`, `app/coro.tsx`,
  `database.rules.json`. Documentación: `docs/funcionalidades/COROS.md`.

## 2026-08-12 19:40 — Rediseño de «Tu selección»: las playlists cuelgan de un coro

- **Concepto nuevo: el coro es la entidad**. Se crea un coro («Coro Consolación
  Castellón»), se elige una vez en el dispositivo y a partir de ahí las
  playlists cuelgan de él. Importar la del domingo es **un toque** («Importar la
  última»); el histórico enseña nombre, fecha y el código en pequeñito. Los
  códigos y QR pasan a ser una opción secundaria, y todos los antiguos siguen
  funcionando (el contenido sigue en `/playlistShares/<code>`).
- **Nuevo nodo `/choirs/<choirId>`** con el índice de playlists del coro y
  `createdBy`, para que el panel pueda borrar coros y retocar nombres/fechas.
  Reglas de RTDB añadidas (lectura pública enumerable, escritura por coro).
- **Actualizar una playlist ya subida** deja de ser imposible: la app recuerda
  el enlace con la nube (código + coro + firma de la lista) y ofrece
  «Actualizar «X»» o «Subir como nueva». La cabecera dice si hay **cambios sin
  guardar**. Cualquiera puede machacar la de otra persona con la contraseña
  `coco`; si la subiste tú desde ese dispositivo, sin contraseña.
- **Importar ya no interroga**: venir de un enlace, un QR o el coro reemplaza la
  selección y deja **10 s de «Deshacer»** (canciones y enlace). El diálogo de
  «reemplazar / añadir» se queda solo para los archivos `.mcm`. **Vaciar** pasa
  a la cabecera, sin confirmación y con deshacer.
- **Coro en vivo por coro, no por código**: se entra por el nombre del coro,
  la sesión **caduca sola a las 24 h** desde que empezó (antes 2 semanas, y se
  estiraba sola) y se puede tomar el mando — sin contraseña si eres el mismo
  usuario desde otro dispositivo, con `coco` si es de otra persona.
- **Enlaces nuevos**: `/playlist?coro=<id>` (importa siempre la última) y
  `/coro?coro=<id>` (sesión en vivo). Reconocidos también por el escáner de QR.
- Archivos: `utils/choirIds.ts`, `utils/playlistSync.ts`,
  `services/choirDirectoryService.ts`, `services/choirSessionService.ts`,
  `services/cloudPlaylistService.ts`, `hooks/usePlaylistSharing.ts`,
  `hooks/useMyChoir.ts`, `hooks/usePlaylistLink.ts`,
  `components/playlist/ChoirSheet.tsx`, `components/playlist/PlaylistHeaderBar.tsx`,
  `app/screens/SelectedSongsScreen.tsx`, `app/playlist.tsx`, `app/coro.tsx`,
  `database.rules.json`. Documentación: `docs/funcionalidades/COROS.md`.

## 2026-08-09 16:40 — Menú "..." del cantoral, eventos pasados y raya de sección

- **El menú "..." del cantoral ya no se traga las opciones.** Cada opción es
  "cierra la hoja y abre otra cosa" (código, coro, selector de archivos),
  porque iOS no presenta dos modales a la vez: la acción viaja diferida hasta
  que la hoja está cerrada del todo. Ese eslabón dependía en exclusiva del
  `onDismiss` del `Modal`, y si no llegaba, la acción se perdía **en silencio**
  — el menú entero parecía muerto (desde el estado vacío, sin hoja de por
  medio, funcionaba: por eso el contraste). Ahora `BottomSheet` garantiza
  `onCloseComplete` exactamente una vez por cierre, con red de seguridad si
  `onDismiss` no aparece.
- **Sin canciones seleccionadas, el menú deja de ofrecer lo imposible**:
  desaparecen compartir mensaje, exportar PDF, subir playlist, exportar
  archivo y vaciar. Se quedan las de IMPORTAR (código y archivo) y el modo
  coro, que son las que tienen sentido con la playlist vacía.
- **Entrar en un evento ARCHIVADO ya no te suscribe a sus avisos.** La
  auto-suscripción es para eventos vivos; mirar un encuentro que ya pasó desde
  "Más > Eventos pasados" no es pedir que te avisen. La campana sigue ahí para
  activarlo a mano.
- **Cantoral y Calendario estrenan su raya de color arriba** (amarilla y
  celeste), como la roja de Fotos: identifica la sección aunque el header sea
  transparente y no lleve título. `components/ui/TabTintBar.tsx`, iOS.
- **+10 tests** sobre lo que se rompió sin que nadie se enterara: ciclo de vida
  del `BottomSheet` (monta el Modal en el mismo render en que se abre, sigue
  montado mientras se cierra, `onCloseComplete` una sola vez) y el menú de
  acciones (ejecuta después de cerrar, respeta `disabled`, no pinta secciones
  vacías). Suite en **593**.

## 2026-08-09 04:10 — La hoja de multimedia se abre y el reproductor se VE

Dos secuelas del arreglo de los bottom sheets, las dos reproducidas y
verificadas en el simulador iOS:

- **La ficha de multimedia del cantoral no se abría** (y era la única que
  seguía sin hacerlo). No era la animación: el `Modal` no llegaba a montarse.
  `BottomSheet` encendía `modalVisible` con un **setState en fase de render**, y
  en pantallas que a su vez hacen su propio setState en fase de render —como el
  detalle de canción, que resetea estado al cambiar de canción— ese update se
  perdía: la hoja se quedaba con `visible` a true, sin `Modal`, y no aparecía
  hasta que algo ajeno forzaba otro render. Ahora `modalVisible` es **derivado**
  (`visible || closing`), que no se puede perder.
- **En pantalla completa, los botones del reproductor quedaban debajo del
  header.** El reproductor tapa toda la pantalla, pero el header del stack es
  NATIVO y se pinta ENCIMA: la barra con YouTube / salir de pantalla completa /
  cerrar caía justo debajo del botón de atrás y no había forma de tocarla. Ahora
  reserva el alto de la barra de navegación además del inset. (No se usa
  `useHeaderHeight()`: revienta si el reproductor se monta fuera de una pantalla
  con header.)
- **El reproductor flotante sonaba pero no se veía.** Nace justo cuando se está
  desmontando el `Modal` de la hoja, y su estilo animado (que empieza en
  `opacity: 0`) puede no llegar a aplicarse nunca: vídeo sonando, reproductor
  invisible y sin forma de pararlo. La opacidad sale del estilo animado; la
  entrada se queda en desplazamiento y escala, que si no se animan dejan el
  reproductor perfectamente visible.

**Sobre la duda que dejaba anotada la entrada de las 02:33** ("no es que en un
`Modal` no corra Reanimated a secas"): confirmado con una vista de prueba que
anima su opacidad de 0 a 1 dentro del propio `BottomSheet` —se queda invisible
tras un reinicio limpio de la app—. La regla que encaja con todo lo visto es
**`Modal` TRANSPARENTE**: ahí los estilos animados de Reanimated no se aplican;
en un `Modal` opaco (el escáner de QR) sí. Está escrito en la cabecera de
`BottomSheet.tsx`.

**Y de la ronda de ajustes de UI**: el chip de "Hoy" del evangelio ahora dice
**"Volver a hoy"** (parecía una etiqueta que anunciaba el día, no un botón), el
mes y sus flechas en el calendario de Contigo van alineados (el `smallLabel`
traía un `marginBottom` que descuadraba la fila) y el conmutador **Mes/Agenda
ocupa todo el ancho** hasta el botón de suscribirse, calculado desde el ancho
real de la ventana en vez de un número a ojo — así cuadra en cualquier pantalla
y al girar.

**Archivos**: `components/BottomSheet.tsx`,
`components/song-media/FloatingMediaPlayer.tsx`,
`app/(tabs)/contigo/{index,evangelio}.tsx`, `app/(tabs)/calendario.tsx`,
`components/ui/SegmentedControl.tsx`.

## 2026-08-09 02:33 — El marco del escáner de QR vuelve al centro de la pantalla

La "ventana" por la que se apunta al QR estaba pegada al **borde inferior** de
la pantalla, con las esquinas de abajo cortadas: en el JSX los paneles de
penumbra iban en el orden `arriba` → `abajo` → `fila del hueco`, así que la fila
con el hueco caía la última de la columna. Ahora van `arriba` → `hueco` →
`abajo` y el marco queda centrado. Verificado en el simulador iOS.

De paso, **revisados los dos ficheros que quedaban con Reanimated dentro de un
`Modal`** tras el arreglo de los bottom sheets, y **los dos están bien**:
`QrScannerModal` (el láser barre, las esquinas entran, los `entering={FadeIn}`
de cabecera y pie acaban visibles) y `PreviewChannelModal` (el bucle de `phase`
mueve gradientes y partículas). No hace falta migrarlos a `Animated`; queda
anotado en la cabecera de cada uno. Es decir, el fallo del 02:14 **no** es "en
un `Modal` no corre Reanimated" a secas — algo más específico le pasaba a
`BottomSheet`, y conviene volver sobre ello antes de generalizar la regla.

**Archivos**: `components/playlist/QrScannerModal.tsx`,
`components/PreviewChannelModal.tsx`.

## 2026-08-09 02:14 — Los bottom sheets vuelven a abrirse (y dejan de matar la pestaña)

El fallo gordo: **cualquier hoja inferior de la app abría un `Modal` invisible
que se comía todos los toques y dejaba la sección muerta hasta reiniciar** —
suscribirse a calendarios, sugerir canción, la ficha multimedia del cantoral, el
calendario de evangelios… Se reprodujo en simulador con binario nuevo, así que
no era cuestión de una build vieja.

**Causa**: la migración de `BottomSheet` a Reanimated (2026-08-03). Dentro de un
`Modal` de React Native, las animaciones de Reanimated 4 **no llegan a correr**:
la hoja se quedaba donde nacía (fuera de pantalla, fondo a opacidad 0) y el
callback de la animación de cierre —que es quien desmonta el `Modal`— no se
disparaba nunca. Las animaciones vuelven al `Animated` de React Native, con un
aviso en el fichero para que no se vuelva a migrar sin comprobarlo.

**Además:**

- **"Subrayar" ya sale en el menú nativo de iOS.** Nunca había salido, y no era
  (solo) el `.easignore`: `RCTUITextView` **ignora en silencio** cualquier
  `setDelegate:` de fuera ("it cannot be changed from outside"), así que el
  proxy del módulo `highlight-menu` no llegaba a instalarse. Ahora se pone
  llamando a la implementación de `UITextView`, y se reintenta también en
  `didAddSubview`. **Requiere binario nuevo** (no sale por OTA).
- **Subrayar desde el menú nativo pinta ya**, con un color al azar que se
  mantiene ~8 min (`utils/stickyHighlightColor.ts`): la barra de colores sale
  con ese color marcado, así que elegir otro es opcional en vez de un toque de
  peaje. 4 tests nuevos; suite en 583.
- **Entrar en modo subrayar ya no despliega todas las lecturas**: las tarjetas
  que tuvieras cerradas se quedan cerradas.
- **Las lecturas ya no crecen solas.** El `TextInput` del texto llevaba una
  altura puesta a mano desde `onContentSizeChange`, que se retroalimentaba (el
  evangelio se hacía grande poco a poco) y al cambiar de día conservaba la
  altura anterior (el salmo, corto, con medio folio en blanco). Ahora la mide
  React Native con `scrollEnabled={false}`.
- **Calendario de Contigo con meses.** El calendario de la home de Contigo
  estaba clavado en el mes en curso y con los días futuros bloqueados: ahora
  navega por meses (con atajo para volver al mes de hoy) y deja abrir días de
  más adelante, que las lecturas se publican con antelación. Y en el evangelio,
  un "Hoy" diminuto que solo aparece cuando estás mirando otro día.
- **Mes/Agenda pasa al header** del tab Calendario (con el botón de
  suscribirse), en vez de comerse una fila entera debajo. En el stack de "Más"
  se queda como estaba (allí hay título y back).
- **Cambiar de pestaña ya no reinicia el cantoral ni "Más"**: salías un momento
  a Contigo y volvías a la lista de categorías con la canción perdida. Volver a
  la raíz sigue siendo re-pulsar la pestaña activa. De paso desaparecen los
  `POP_TO_TOP was not handled by any navigator` de la consola.

**Archivos**: `components/BottomSheet.tsx`,
`modules/highlight-menu/ios/HighlightMenuView.swift`,
`utils/stickyHighlightColor.ts`, `hooks/useReadingHighlights.ts`,
`components/contigo/{ReadingCard,HighlightableReading,HomeWidgets}.tsx`,
`app/(tabs)/contigo/{index,evangelio}.tsx`, `app/(tabs)/calendario.tsx`,
`app/(tabs)/{cancionero,mas}.tsx`, `components/ui/SegmentedControl.tsx`.

## 2026-08-09 00:00 — Pantalla de "actualiza la app" rediseñada, con escape de gracia

La pantalla de bloqueo por versión mínima (`MaintenanceScreen`, `mode="update"`)
abría la Play Store en iOS cuando la app corría en web/PWA (`Platform.OS` daba
`'web'`, no `'ios'`) y siempre enlazaba a la ficha web de la tienda en vez de
abrir la app de la tienda directamente.

**Lo que se ha hecho:**

- **`utils/storeLinks.ts` (nuevo)**: `openAppStore()` detecta la plataforma
  correcta también en web (mira el user-agent) y abre primero el esquema
  nativo (`itms-apps://` / `market://`) para ir directo a la app de la tienda;
  si no está disponible, cae al enlace https.
- **`components/MaintenanceScreen.tsx`**: rediseño con animaciones
  (Reanimated: halo pulsante, icono con rebote) y botón "Ir a la tienda ya"
  más vistoso. Para `mode="update"` aparece a los 500ms un segundo botón
  ("Voy pa'dentro") con emojis revoloteando que deja pasar sin actualizar
  **por esta sesión** (`onSkip`).
- **`contexts/VersionGateContext.tsx` (nuevo)**: centraliza `updateRequired` /
  `updateSkipped` / `skipUpdate` / `openStore` para que tanto `_layout.tsx`
  (decide si bloquea) como el header de Home puedan compartir el estado.
- **`app/(tabs)/index.tsx`**: si el usuario salta la actualización obligatoria,
  aparece un icono de "tienes que actualizar" en el header (mismo patrón que
  el aviso de update OTA saltado) que abre la tienda directamente al tocarlo,
  sin diálogo de por medio.

**Archivos**: `utils/storeLinks.ts`, `contexts/VersionGateContext.tsx`,
`components/MaintenanceScreen.tsx`, `app/_layout.tsx`, `app/(tabs)/index.tsx`

---

## 2026-08-08 23:15 — Inicio de sesión en Android: Google nativo, ya de verdad

Android llevaba desde el 5 de junio con el cartel de **"Inicio de sesión
próximamente"**: los botones estaban ocultos y el onboarding se saltaba el paso
de login entero. Se acabó — **entrar con Google funciona en Android** igual que
en iOS, y de paso la capa de auth queda mejor en las tres plataformas.

**Lo que se ha hecho:**

- **Fuera el aviso de "próximamente"**: `SocialLoginSection` pinta el botón de
  Google en Android, y el onboarding vuelve a incluir el paso de login para los
  perfiles monitor y miembro (el indicador de pasos vuelve a marcar 3).
- **Apple no se pinta en Android** (no existe como proveedor nativo allí). La
  disponibilidad se pregunta de verdad con `isAppleSignInAvailable()` en lugar
  de deducirla de la plataforma, así que un iOS antiguo sin Apple Sign-In
  tampoco vería un botón que no funciona.
- **`utils/authErrors.ts` (nuevo)**: una sola tabla que traduce los códigos de
  las tres capas —`12501`/`10`/`7` del módulo nativo de Google,
  `ERR_REQUEST_CANCELED` de Apple, `auth/...` de Firebase— a códigos propios
  con mensaje de usuario. Antes cualquier fallo era un genérico "No se pudo
  iniciar sesión"; ahora el toast dice si falta conexión, si falta Google Play
  Services, o si ese correo ya tiene cuenta con otro proveedor. Y una
  cancelación sigue sin mostrar nada, que no es un error.
- **La configuración de Google se garantiza antes del `signIn()`**
  (`ensureGoogleSignInConfigured`), en vez de depender de que el efecto de
  arranque de `AuthContext` hubiera terminado. En Android eso importa: sin
  `webClientId` aplicado no llega `idToken` y Firebase no puede crear la
  sesión. Si la variable falta directamente en el build, ahora falla con un
  error explícito en lugar de en silencio.
- **Carga perezosa del módulo nativo con `require`** en vez de `import()`
  dinámico: mismo comportamiento en la app (Metro no hace code splitting) y
  además testeable. Si el binario no trae el módulo, el mensaje es "actualiza
  la app" en lugar de un fallo mudo.
- **Logo real de Google** (SVG en sus cuatro colores) sustituyendo la "G" de
  texto azul, y feedback háptico al entrar/fallar.
- **28 tests nuevos** (`authErrors.test.ts`, `platformAuthNative.test.ts`):
  suite en 579.

**Configuración pendiente fuera del código:** hay que registrar en Firebase las
huellas **SHA-1** del keystore de EAS y de Play App Signing, o Android falla con
`DEVELOPER_ERROR`. Paso a paso en
`docs/funcionalidades/LOGIN.md` (nuevo) y resumen en el §2.6 del documento de
build de agosto.

- Archivos: `utils/authErrors.ts` (nuevo), `utils/platformAuth.native.ts`,
  `utils/platformAuth.ts`, `contexts/AuthContext.tsx`,
  `components/SocialLoginSection.tsx`, `app/onboarding.tsx`,
  `__tests__/authErrors.test.ts`, `__tests__/platformAuthNative.test.ts`,
  `docs/funcionalidades/LOGIN.md`, `docs/desarrollo/BUILD_AGOSTO_2026.md`.
- **Sin paquetes nativos nuevos**: todo lo que usa ya estaba en el binario.

---

## 2026-08-08 20:25 — Navegación a tabs: un hueco más y 50 tests nuevos

Repaso del arreglo anterior. **Un hueco real que quedaba**: si el camino
resuelto era "entra por Más" pero **"Más" tampoco tenía ruta** —el perfil no lo
trae, o en iOS no cabe en la barra—, `router.push('/mas')` era otro no-op y el
botón volvía a no hacer nada. Ahora `resolveTabRoute` comprueba que "Más" sea
alcanzable antes de mandar por ahí y, si no lo es, devuelve el intento directo:
en Android/web funciona y en iOS no había camino de todas formas.

De paso, la condición "¿tiene ruta este tab?" se unificó en un solo predicado
(`hasRoute`) en vez de repartirse entre tres ramas: en iOS los tabs de la barra,
en Android/web los visibles del perfil.

**Cobertura: +50 tests en 4 ficheros nuevos**, con barridos exhaustivos en vez de
casos sueltos —el bug original vivía justo en una combinación que nadie había
recorrido—:

- `__tests__/tabNavigationInvariants.test.ts` (16): los **2^8 = 256 perfiles
  posibles × 3 plataformas**, comprobando que ningún tab visible se queda sin
  camino. Y dos invariantes atadas al código real: que cada espejo de
  `MAS_STACK_MIRROR` esté **registrado de verdad** en `mas.tsx` (se lee el
  fuente, incluido lo que entra por `renderEventScreens`), y que **todo tab que
  pueda caer en overflow tenga espejo** — sin él, en iOS es inalcanzable.
- `__tests__/useTabNavigation.test.tsx` (14): el cableado del hook con `router`
  mockeado — qué `push` sale y qué destino pendiente queda apuntado, incluido que
  no se ensucien los buzones.
- `__tests__/pendingNavigation.test.ts` (9): el contrato de los dos buzones de
  navegación pendiente (un solo uso, el nuevo pisa al viejo, independientes).
- `__tests__/splitTabsForBar.test.ts` (11): la premisa de todo, que no tenía
  tests propios — barra + overflow = los visibles sin perder ni duplicar, "mas"
  nunca en overflow, el orden lo manda `TABS_CONFIG` y no el perfil.

Suite: 60 ficheros, **551 tests** en verde (antes 56 / 501).

---

## 2026-08-08 19:40 — La Home ya no se equivoca de camino al ir a un tab

**Bug:** desde la Home, la tarjeta de un evento próximo y el botón "Ver
calendario" no llevaban al calendario. La causa: `navigateToCalendar` decidía el
camino con `Platform.OS === 'ios'` y entraba **siempre** por el stack de "Más".

Y eso solo acierta a veces. En iOS `IOSTabsLayout` crea un `NativeTabs.Trigger`
**solo por cada tab que cabe en la barra**, así que para un tab de overflow
`router.push('/calendario')` no falla: no hace nada. En Android y web están
registrados TODOS los tabs visibles del perfil, y allí el push directo siempre
vale. Y **qué tabs caben depende del perfil y de si hay evento en curso**: con
evento el calendario cae en overflow (y pasar por "Más" es lo correcto), sin
evento está en la barra (y pasar por "Más" aterriza en el tab equivocado, o en
ningún sitio si el perfil no tiene "Más").

Ahora eso lo resuelve un sitio, no cada botón a su manera:

- **`utils/tabNavigation.ts`** (puro, con tests): `resolveTabRoute` responde
  "¿ruta propia o entro por Más?" mirando el reparto REAL de la barra
  (`splitTabsForBar`), y `MAS_STACK_MIRROR` es la **fuente única** de qué tab
  tiene pantalla espejo en "Más".
- **`hooks/useTabNavigation.ts`**: `goToTab(tab, params?)` y
  `goToEventScreen(pantalla, params?)`.
- **Home**: el botón de calendario, las tarjetas de eventos próximos, el banner
  del evento activo y el CTA "Evalúa la actividad" pasan por ahí. De paso, dos
  cosas que estaban a fuego: el banner del evento hacía `router.push('/visitapapa')`
  ignorando el `tabId` del perfil, y el acceso de Fotos entraba por "Más" incluso
  siendo Fotos un tab de la barra.
- **`MasHomeScreen`**: sus tarjetas de overflow usaban su propia lista de espejos
  (`OVERFLOW_STACK_TARGETS`, sin `comunica`) — ahora usan la compartida, y el tab
  del evento resuelve al hub con su `eventId` en vez de a una ruta que en iOS no
  existe.

**Umbral de `max-lines`: 400 → 1.000** (y la guía de "trocear de verdad" 600 →
1.500), en `eslint.config.js` y `CLAUDE.md`. Con agentes de IA leyendo el código,
un archivo largo pero coherente cuesta menos que la misma lógica repartida en
seis ficheros. **Los gigantes se quedan**: la Fase 1 de `PLAN_CALIDAD.md` se
cierra por decisión, no por completada. Avisos de lint: 88 → 60.

**Nuevos**: `utils/tabNavigation.ts`, `hooks/useTabNavigation.ts`,
`__tests__/tabNavigation.test.ts` (10 tests). **Modificados**:
`app/(tabs)/index.tsx`, `app/screens/MasHomeScreen.tsx`, `eslint.config.js`,
`CLAUDE.md`, `docs/desarrollo/TABS_MAINTENANCE.md`, `docs/planes/PLAN_CALIDAD.md`.
Suite: 56 ficheros, 501 tests en verde.

---

## 2026-08-08 18:15 — Cuatro cosas pedidas que seguían sin estar `[skip-ota]`

### El ítem "Subrayar" del menú nativo NUNCA llegó a un binario (causa raíz)

El código estaba desde el 3 de agosto, pero **`.easignore` se comía las fuentes
nativas del módulo**. Es el mismo agujero que se arregló en `.gitignore` el 3 de
agosto (`a280e9d`) y que allí se quedó: reglas `ios/` y `android/` **sin barra
inicial**, que casan con cualquier carpeta con ese nombre a cualquier
profundidad. Y `.easignore`, cuando existe, **sustituye** a `.gitignore` para
decidir qué sube a EAS, así que arreglarlo allí no arreglaba esto.

Resultado: `modules/highlight-menu/` subía con su `expo-module.config.json` y su
JS pero **sin Swift, sin Kotlin, sin podspec ni `build.gradle`**. Autolinking lo
saltaba en silencio y todas las builds salieron sin el ítem del menú.
Comprobación de que no vuelve (no debe imprimir nada), añadida a
`docs/desarrollo/BUILD_AGOSTO_2026.md` §3:

```bash
git -c core.excludesFile=.easignore check-ignore -v --no-index \
  modules/highlight-menu/ios/HighlightMenuView.swift \
  modules/highlight-menu/android/build.gradle
```

Encima, tres cosas más del módulo:

- **Degradación limpia si el módulo no está en el binario.**
  `requireNativeView` NO lanza cuando falta: devuelve un componente cuyo nombre
  de vista nativa no existe y React Native lo sustituye por su placeholder de
  "componente sin implementar" — y como esta vista **envuelve** el texto de la
  lectura, eso se llevaba por delante el render del texto. Ahora se pregunta con
  `requireOptionalNativeModule` y sin módulo se renderiza un `View` pelado.
- **Reenganche en iOS y Android.** React Native se reasigna el delegate (iOS) y
  el `customSelectionActionModeCallback` (Android) al recrear el texto, así que
  con el enganche de una sola vez el ítem desaparecía en cuanto el texto se
  volvía a montar (cambio de día, de tamaño de letra, de modo) y no volvía hasta
  reiniciar la app. `attachIfNeeded` compara ahora con lo que hay puesto y nunca
  encadena dos proxies nuestros.

### Subrayar: seleccionas, tocas el lápiz y salen los colores

`HighlightableReading` solo reportaba la selección **dentro** del modo lápiz, así
que al entrar en el modo la barra decía "selecciona un texto" aunque hubiera
texto seleccionado, y no reaccionaba hasta mover las asas un pelo. Ahora la
reporta siempre que el texto sea un `TextInput` (en iOS, los dos modos). En
Android leyendo sigue siendo un `Text selectable`, que no da offsets: allí el
atajo es el ítem del menú nativo.

De paso, un bug que sacó el test nuevo: una selección hecha **de derecha a
izquierda** se descartaba como vacía (`end > start` en vez de `end !== start`; el
`Math.min`/`Math.max` de al lado era código muerto).

### Calendario: fuera el título del header

Volvió en la pasada del 7 de agosto y se comía el sitio del conmutador
Mes/Agenda, chocando con el botón de suscribirse. El **título lo pone ahora cada
anfitrión**, no la pantalla: en el tab no hay (`headerTitle: ''`), en el stack de
"Más" sí, porque allí es una pantalla apilada con su back. Y el cuerpo reserva la
altura real del header (`useHeaderHeight()`) en iOS, donde es transparente: antes
solo dejaba el hueco de la barra de estado y el contenido se metía debajo.

### Reproductor de audio/vídeo del cantoral

Cadena revisada de punta a punta y cubierta con tests (`songMediaFlow.test.tsx`):
la hoja avisa bien y el reproductor monta el embed correcto. Encima, tres cosas
que sí podían dejarlo en "no hace nada":

- **El reproductor nace cuando la hoja ya está DESMONTADA** (`onCloseComplete`,
  el gancho que el propio `BottomSheet` documenta para esto). En iOS la hoja es
  un `Modal` en su propia ventana: aparecer por debajo dejaba el reproductor
  tapado y el WebView arrancando en una ventana que no se ve.
- **El PiP de audio pasa de 64 a 116pt de alto.** El iframe de `/preview` de
  Drive pinta su propia cabecera encima de los controles: con 64 se veía una
  franja negra **sin el botón de play**.
- **Nunca es un callejón sin salida.** Se muestra "cargando", y si el embed falla
  (`onError`/`onHttpError`) sale un "toca para abrirlo fuera". El audio gana
  además su botón de abrir en Drive en la barra, que solo tenía el vídeo.

**Modificados**: `.easignore`, `modules/highlight-menu/` (JS + Swift + Kotlin),
`components/contigo/HighlightableReading.tsx`, `hooks/useReadingHighlights.ts`,
`app/(tabs)/calendario.tsx`, `app/screens/SongDetailScreen.tsx`,
`components/song-media/{SongMediaSheet,FloatingMediaPlayer}.tsx`,
`__tests__/{highlightSelection,songMediaFlow}.test.tsx`,
`docs/funcionalidades/SUBRAYADO.md`, `docs/desarrollo/BUILD_AGOSTO_2026.md`.
Suite: 55 ficheros, 491 tests en verde.

> ⚠️ **El ítem "Subrayar" del menú nativo necesita BUILD DE TIENDA.** Es código
> nativo: por OTA no va. El commit lleva `[skip-ota]`. Lo demás (lápiz,
> calendario, reproductor) sí sale por OTA.

---

## 2026-08-08 02:20 — Escáner de QR para importar playlists y unirse al coro `[skip-ota]`

Hasta ahora los QR que genera la app (`ShareQrModal`) solo se podían leer con la
cámara del sistema. Ahora se escanean **desde dentro**, en los dos diálogos en
los que se teclea un código: "Importar playlist con código" y "Unirse al coro".

- **Botón "Escanear QR"** en `CodeInputModal`, solo en las variantes
  `cloud-download` y `choir-join` (en las que uno GENERA el código no hay nada
  que escanear). Al leerlo se rellena y se envía solo: cero toques extra.
- **Lee los tres formatos** que produce la app: playlist en la nube
  (`/playlist?p=`), sesión de coro (`/coro?c=`) y playlist **sin conexión**
  (`mcmapp://playlist?d=`, con las canciones embebidas — se resuelve contra el
  catálogo cacheado, igual que el deep link). También acepta un QR con solo los
  4 dígitos.
- **Si el QR es del otro flujo** (enseñas el del coro en "importar playlist") no
  se cierra la cámara: sale un aviso y se sigue escaneando.
- **Animaciones**: el marco se dibuja esquina a esquina al abrir, un láser
  barre el hueco mientras busca, y al encontrarlo hay fogonazo verde, check,
  confeti (`CelebrationBurst`) y háptica de éxito antes de continuar.
- **Nueva dependencia NATIVA: `expo-camera`** → este cambio **NO puede ir por
  OTA**, necesita build de tienda. El commit lleva `[skip-ota]`. Aun así el
  módulo se carga con `require` dentro de un try/catch: si una OTA llegase a un
  binario antiguo, el botón simplemente no aparece en lugar de crashear.
- **Sin escáner en web**: ahí `expo-camera` depende del navegador y el enlace
  del QR se puede pinchar directamente.
- Archivos: `components/playlist/QrScannerModal.tsx`,
  `components/playlist/QrScanFrame.tsx`,
  `components/playlist/qrScannerStyles.ts`, `utils/qrScan.ts` (+ tests),
  `components/playlist/CodeInputModal.tsx` (estilos extraídos a
  `codeInputModalStyles.ts` para no pasar de 400 líneas),
  `app/screens/SelectedSongsScreen.tsx`, `app.json`.

## 2026-08-08 01:55 — El modo tester (Laboratorio Alpha) por fin recibe OTAs de `preview`

El modo alpha nunca llegó a funcionar. El intento anterior (2026-07-22) lo dejó
dependiendo de una build de tienda que no salió, y aun con ella habría seguido
sin funcionar bien. **Esta vez el arreglo va entero por OTA**: no hace falta
build nativa.

- **Causa raíz — API equivocada.** Se usaba
  `Updates.setUpdateURLAndRequestHeadersOverride()`, que (1) exige
  `updates.disableAntiBrickingMeasures: true` **en el binario** —config nativa,
  imposible de activar por OTA— y (2) aun con el flag, el override no surte
  efecto hasta cerrar y reabrir la app del todo, así que el
  `checkForUpdateAsync()` de esa sesión seguía yendo a `production`.
- **Fix — `Updates.setUpdateRequestHeadersOverride()`** (expo-updates ≥ 29;
  aquí 57.x). Sobreescribe solo la cabecera `expo-channel-name`, que es todo lo
  que hace falta. No necesita `disableAntiBrickingMeasures`, **muta la
  configuración viva** (el check inmediato ya va al canal nuevo) y se persiste
  en nativo, así que el chequeo del arranque también sale por `preview`.
  Funciona en cualquier build de EAS, incluida la que ya está en las tiendas.
- **`updates.disableAntiBrickingMeasures` se queda en `app.json` de momento, a
  propósito.** Ya no hace falta y conviene quitarlo (quita la protección que
  garantiza poder publicar un update que arregle un update roto; Expo
  desaconseja activarlo en tienda), pero **tocar `app.json` dispara el
  `guard-native` de `ota-production.yml`**, que obliga a `[skip-ota]` y con eso
  se saltaría la OTA entera — es decir, este arreglo no llegaría a los móviles
  ya instalados, que es justo el fallo que venimos a corregir. Quitarlo no tiene
  ningún efecto hasta la próxima build nativa, así que va a la bolsa nativa de
  `TODO.md` en vez de viajar con este cambio. El código funciona igual con el
  flag puesto o quitado.
- **Se acabó el fallo silencioso.** Antes todos los errores morían en un
  `logger.warn`: la palanca se movía, el pie ponía "· alpha" y el dispositivo
  seguía en `production`, sin ninguna señal. Ahora el modal cuenta qué ha pasado
  (cambiando / descargado / sin conexión / no soportado y por qué) y enseña un
  bloque de diagnóstico con el **canal realmente en uso** (`Updates.channel`),
  el canal tras reiniciar, la runtime version y el bundle. Si no se puede
  aplicar el canal, el flag **se revierte** en vez de mentir.
- **Se busca y descarga el update al momento**, con botón de "reiniciar y
  estrenarlo" en el propio modal, en vez de esperar al siguiente arranque.
- **Reconciliación en cada arranque, en las dos direcciones**: con el flag
  apagado se limpia el override explícitamente, para que nadie se quede
  atrapado en `preview` por un override heredado. También se limpia, si el
  binario lo permite, el override de URL que dejaba la versión antigua.
- **`OTAProvider` espera a que el canal esté reconciliado** antes de su primera
  comprobación (`useOTAUpdate({ ready })`): si no, la búsqueda de updates podía
  ganarle la carrera al override y pedirle el bundle a `production`.
- **La palanca.** No se ha podido reproducir el fallo sin dispositivo, así que
  la causa exacta no está confirmada. Lo que había: un `useSharedValue` escrito
  desde un `useEffect` colgado de la prop `active`, o sea que la palanca solo se
  movía cuando el estado del contexto daba la vuelta completa. Pasa a un
  `useDerivedValue` declarativo de `active` —la forma canónica de animar desde
  una prop en Reanimated, sin efecto de por medio—, el estado cambia de forma
  optimista antes de tocar la red, y el press da respuesta táctil inmediata.
  Además el knob deja de depender de cómo resuelve Yoga un hijo absoluto sin
  `left`. Si el cambio de canal se revierte, la palanca vuelve sola: esa vuelta
  ES la señal de que no ha cuajado.
- **Nuevos**: `services/previewChannel.ts` (mecánica aislada y testeable),
  `components/preview-channel/LabStatusPanel.tsx`,
  `__tests__/previewChannel.test.ts` (15 tests), y
  `docs/funcionalidades/CANAL_PREVIEW.md` con la prueba de humo y el porqué del
  fallo anterior. Suite completa: 42 ficheros, 405 tests verdes.
- **Modificados**: `contexts/PreviewChannelContext.tsx`, `contexts/OTAContext.tsx`,
  `hooks/useOTAUpdate.ts`, `components/PreviewChannelModal.tsx`,
  `components/preview-channel/GiantLever.tsx`, `TODO.md`, `docs/README.md`.
  **Ni un solo fichero de ruta nativa**: el arreglo sale entero por OTA.

## 2026-08-08 01:55 — El modo tester (Laboratorio Alpha) por fin recibe OTAs de `preview`

El modo alpha nunca llegó a funcionar. El intento anterior (2026-07-22) lo dejó
dependiendo de una build de tienda que no salió, y aun con ella habría seguido
sin funcionar bien. **Esta vez el arreglo va entero por OTA**: no hace falta
build nativa.

- **Causa raíz — API equivocada.** Se usaba
  `Updates.setUpdateURLAndRequestHeadersOverride()`, que (1) exige
  `updates.disableAntiBrickingMeasures: true` **en el binario** —config nativa,
  imposible de activar por OTA— y (2) aun con el flag, el override no surte
  efecto hasta cerrar y reabrir la app del todo, así que el
  `checkForUpdateAsync()` de esa sesión seguía yendo a `production`.
- **Fix — `Updates.setUpdateRequestHeadersOverride()`** (expo-updates ≥ 29;
  aquí 57.x). Sobreescribe solo la cabecera `expo-channel-name`, que es todo lo
  que hace falta. No necesita `disableAntiBrickingMeasures`, **muta la
  configuración viva** (el check inmediato ya va al canal nuevo) y se persiste
  en nativo, así que el chequeo del arranque también sale por `preview`.
  Funciona en cualquier build de EAS, incluida la que ya está en las tiendas.
- **`updates.disableAntiBrickingMeasures` se queda en `app.json` de momento, a
  propósito.** Ya no hace falta y conviene quitarlo (quita la protección que
  garantiza poder publicar un update que arregle un update roto; Expo
  desaconseja activarlo en tienda), pero **tocar `app.json` dispara el
  `guard-native` de `ota-production.yml`**, que obliga a `[skip-ota]` y con eso
  se saltaría la OTA entera — es decir, este arreglo no llegaría a los móviles
  ya instalados, que es justo el fallo que venimos a corregir. Quitarlo no tiene
  ningún efecto hasta la próxima build nativa, así que va a la bolsa nativa de
  `TODO.md` en vez de viajar con este cambio. El código funciona igual con el
  flag puesto o quitado.
- **Se acabó el fallo silencioso.** Antes todos los errores morían en un
  `logger.warn`: la palanca se movía, el pie ponía "· alpha" y el dispositivo
  seguía en `production`, sin ninguna señal. Ahora el modal cuenta qué ha pasado
  (cambiando / descargado / sin conexión / no soportado y por qué) y enseña un
  bloque de diagnóstico con el **canal realmente en uso** (`Updates.channel`),
  el canal tras reiniciar, la runtime version y el bundle. Si no se puede
  aplicar el canal, el flag **se revierte** en vez de mentir.
- **Se busca y descarga el update al momento**, con botón de "reiniciar y
  estrenarlo" en el propio modal, en vez de esperar al siguiente arranque.
- **Reconciliación en cada arranque, en las dos direcciones**: con el flag
  apagado se limpia el override explícitamente, para que nadie se quede
  atrapado en `preview` por un override heredado. También se limpia, si el
  binario lo permite, el override de URL que dejaba la versión antigua.
- **`OTAProvider` espera a que el canal esté reconciliado** antes de su primera
  comprobación (`useOTAUpdate({ ready })`): si no, la búsqueda de updates podía
  ganarle la carrera al override y pedirle el bundle a `production`.
- **La palanca.** No se ha podido reproducir el fallo sin dispositivo, así que
  la causa exacta no está confirmada. Lo que había: un `useSharedValue` escrito
  desde un `useEffect` colgado de la prop `active`, o sea que la palanca solo se
  movía cuando el estado del contexto daba la vuelta completa. Pasa a un
  `useDerivedValue` declarativo de `active` —la forma canónica de animar desde
  una prop en Reanimated, sin efecto de por medio—, el estado cambia de forma
  optimista antes de tocar la red, y el press da respuesta táctil inmediata.
  Además el knob deja de depender de cómo resuelve Yoga un hijo absoluto sin
  `left`. Si el cambio de canal se revierte, la palanca vuelve sola: esa vuelta
  ES la señal de que no ha cuajado.
- **Nuevos**: `services/previewChannel.ts` (mecánica aislada y testeable),
  `components/preview-channel/LabStatusPanel.tsx`,
  `__tests__/previewChannel.test.ts` (15 tests), y
  `docs/funcionalidades/CANAL_PREVIEW.md` con la prueba de humo y el porqué del
  fallo anterior. Suite completa: 42 ficheros, 405 tests verdes.
- **Modificados**: `contexts/PreviewChannelContext.tsx`, `contexts/OTAContext.tsx`,
  `hooks/useOTAUpdate.ts`, `components/PreviewChannelModal.tsx`,
  `components/preview-channel/GiantLever.tsx`, `TODO.md`, `docs/README.md`.
  **Ni un solo fichero de ruta nativa**: el arreglo sale entero por OTA.

## 2026-08-07 12:40 — Calendario deslizable, racha de 7 días interactiva y header de Fotos

- **Calendario (tab):** el mes ahora se desliza de verdad. El mes visible pasa a
  ser estado propio (`visibleMonth`), separado del día seleccionado; el swipe
  sigue al dedo y, al soltar, la rejilla sale por un lado mientras la nueva
  entra por el otro (`components/calendar/SwipeableMonthCalendar.tsx`, con
  `react-native-gesture-handler` + reanimated). Antes el gesto movía la lista de
  eventos pero la rejilla se quedaba clavada: `react-native-calendars` trata
  `current` como valor inicial, no reactivo. Las flechas del header usan la
  misma animación. La vista Agenda gana también swipe de mes.
- **Orden de calendarios:** el calendario de la delegación del perfil sale
  SIEMPRE el primero (los IDs de delegación y de calendario coinciden), después
  los `defaultCalendars` del perfil y luego el resto en el orden de Firebase.
  `CalendarConfig` incorpora `id` (`hooks/useCalendarConfigs.ts`).
- **Contigo — racha semanal:** la tira pasa de "lunes a domingo" a los
  **últimos 7 días** terminando en hoy (`getRollingDays`), así el lunes por la
  mañana ya no aparece vacía. Cada día es pulsable.
- **Contigo — días interactivos:** pulsar un día (en la racha o en el
  calendario del mes) abre lo que haya guardado; si hay varias cosas, sale un
  submenú (`components/contigo/DayActionSheet.tsx` + `hooks/useContigoDayMenu.ts`)
  para elegir entre revisión, oración y evangelio. Si no hay nada guardado va
  directo al evangelio de ese día, y ahora cualquier día pasado del calendario
  es pulsable (antes solo los que tenían algo marcado).
- **Fotos:** header nativo transparente (blur en iOS, barra semitransparente en
  Android/Web) SIN texto de título; las portadas pasan por debajo y se funden
  con él al deslizar, como en el cantoral.

---

## 2026-08-06 20:10 — Limpieza: 6 módulos sin importador y deps sin uso (Plan 015)

- Borrados `components/SongSearch.tsx`, `components/ExternalLink.tsx`,
  `components/ui/AppIconButton.tsx`, `components/ui/CloseIconButton.tsx`,
  `components/ui/GlassCard.tsx`, `hooks/useUnreadNotificationsCount.ts` —
  cero imports verificados. `TODO.md` tenía trabajo pendiente asignado a
  `AppIconButton` (inejecutable, nadie lo montaba); quitada la referencia.
  `CLAUDE.md` ya no los lista como vivos.
- Manifest: fuera `ts-jest`, `copy-webpack-plugin`, `tailwind-merge`,
  `tailwind-variants` (sin uso); `@expo/config` movido a devDependencies
  (solo build-time, `app.config.ts`).
- **⚠️ Cambio nativo**: `expo-system-ui` se quitó (sin uso, confirmado
  contra `expo-doctor` y `expo config`) — este paso requiere **build de
  producción** antes del próximo merge a `production` (el commit lleva
  `[skip-ota]`).
- `expo-insights` (EAS Insights) se quitó primero por el mismo motivo
  (sin uso), pero se decidió reincorporarlo: no necesita ningún código —
  con el paquete instalado, EAS manda automáticamente eventos de
  cold-start del app al dashboard "Insights" en el próximo build. También
  es cambio nativo, mismo aviso de build de producción.

## 2026-08-06 19:45 — Refactor: las escrituras de UI a Firebase ganan retry (Plan 014)

Las escrituras estaban repartidas por ~10 archivos, cada uno repitiendo el
ritual `getDatabase(getFirebaseApp())` → `ref` → `push`/`set` a mano, sin
ningún reintento — a diferencia de las lecturas (`useFirebaseData`), que ya
tenían `withRetry` con backoff. Una evaluación o un reporte de bug enviados
con wifi flojo se perdían con un toast de error, sin más.

- Nueva costura `services/firebaseWrites.ts`: `pushWithRetry`/`setWithRetry`.
  La key de `push()` se genera UNA vez y solo se reintenta el `set`
  (idempotente).
- Migrados: `AppFeedbackModal`, `ReportBugsModal`, `SuggestSongModal`,
  `EvaluacionScreen`, `EvaluacionAppScreen`, `SurveyScreen`, `SongDetailScreen`
  (fallitos + ediciones de arreglos), `ReflexionesScreen` (su `update()`
  multi-path se conserva tal cual, solo gana retry). Rutas y payloads
  idénticos a los previos.
- `WordleScreen` (congelado) y `SecretPanelModal` (lógica de escritura
  demasiado grande para la primitiva sin reordenar el archivo — gigante ya
  planificado en `PLAN_CALIDAD.md`) quedan fuera, a propósito.
- Corregida la frase falsa de `CLAUDE.md` ("Único punto de escritura:
  ReflexionesScreen").

## 2026-08-06 19:20 — Fix: poda la caché de lecturas diarias (crecía sin tope) (Plan 012)

`useDailyReadings` cacheaba cada día bajo su propia clave AsyncStorage y
nada la podaba nunca: un usuario diario acumulaba una clave por día para
siempre (varios MB al año), degradando el SQLite de AsyncStorage en Android.
El nodo remoto además se purga a 30 días, así que la copia local vieja podía
servir lecturas que el scraper ya había corregido.

- Nuevo `utils/dailyReadingsCache.ts`: `selectKeysToPrune` (pura) +
  `pruneDailyReadingsCache` (IO, se traga errores — la poda nunca rompe la
  carga de lecturas). Retención de 60 días.
- `useDailyReadings` dispara la poda UNA vez por sesión (fire-and-forget,
  sin bloquear el primer render) y gana el guard `isMounted` que le faltaba
  en el camino de caché.
- Los guardados del usuario no dependen de esta caché (los bookmarks llevan
  su propia copia del texto) — la poda no puede perder datos.
- Archivos: `hooks/useDailyReadings.ts`, `utils/dailyReadingsCache.ts`.

## 2026-08-06 19:05 — Perf: calendario litúrgico recortado a ventana rodante (−280 KB de bundle) (Plan 011)

`components/contigo/LiturgicalBadge.tsx` importaba estáticamente
`assets/calendario-liturgico.json`: 318 KB cubriendo 2025→2100, de los que
más del 95% no se usará en años. Metro inlinea ese JSON en el bundle JS, así
que cada OTA lo descargaba entero y cada arranque lo evaluaba.

- La tabla completa se preserva en `assets/calendario-liturgico-completo.json`
  (sin ningún import — no pesa en el bundle).
- `assets/calendario-liturgico.json` (el que sí importa el badge, mismo
  nombre) ahora es una ventana rodante de 5 años (actual −1 … actual +3):
  20,9 KB.
- Nuevo `npm run liturgical:window` (`scripts/generate-liturgical-window.js`)
  regenera la ventana; idempotente.
- Test de vigencia (`__tests__/liturgicalWindow.test.ts`): falla en CI con
  instrucciones si la ventana está a punto de caducar.
- `LiturgicalBadge.tsx` no cambia — mismo import, mismo nombre de archivo.

## 2026-08-06 18:45 — Perf: ICS del calendario en paralelo + ventana de frescura de 5 min (Plan 008)

Los calendarios ICS se descargaban en SERIE (`await fetch` dentro de un
`for`), así que el tiempo hasta calendario fresco era la suma de los
round-trips en vez del máximo — con el proxy caído, el doble. Además el
hook revalidaba TODO en cada montaje sin ninguna ventana de frescura: un
paseo Home→Calendario→Home re-descargaba y re-parseaba todos los ICS.

- Descarga con `Promise.allSettled` en paralelo, preservando el índice
  posicional de `calendarIndex` (el merge recorre `results` en orden).
- Ventana de frescura de 5 min por lista de URLs: un resultado completo
  reciente evita relanzar la descarga; un resultado parcial NO cuenta como
  fresco (el siguiente montaje sí revalida).
- La semántica de persistencia (completo→disco, parcial→según caché) no
  cambia.
- Tests nuevos en `__tests__/useCalendarEvents.test.ts`.
- Archivo: `hooks/useCalendarEvents.ts`.

## 2026-08-06 18:25 — Perf: `useFirebaseData` deja de re-transformar y re-renderizar sin cambios (Plan 007)

Tras la fase remota, el hook releía la caché y aplicaba `transform`
incondicionalmente, aunque el refresh hubiera salido por la vía rápida (el
`updatedAt` remoto coincide con el local, `parsed` es el MISMO objeto). Como
el transform crea un objeto nuevo, cada ciclo de navegación disparaba un
re-render y recomputaba todo `useMemo` aguas abajo para cero cambio visible
— en el cantoral, con 3 consumidores vivos del nodo `songs` y dos pasando
`filterSongsData` (copia + filtra el corpus entero), el coste es real.

- Memo por instancia (`useRef`, no en la caché de módulo compartida): si el
  `parsed` crudo no cambió de identidad entre la fase caché y la
  post-refresh, se reutiliza el resultado del transform en vez de
  re-ejecutarlo.
- Test de regresión: `__tests__/useFirebaseData.test.ts` (verificado que
  falla contra el código anterior).
- Archivo: `hooks/useFirebaseData.ts`.

## 2026-08-06 18:10 — Fix: serializa las escrituras concurrentes de historial de notificaciones y subrayados (Plan 006)

Varios módulos hacían el ciclo `getItem → mutar → setItem` sobre la misma
clave de AsyncStorage sin ninguna serialización: dos pushes casi
simultáneos, o el merge remoto de bookmarks al iniciar sesión corriendo
mientras el usuario subraya, podían intercalar sus escrituras — el segundo
`setItem` pisaba con una copia obsoleta y el cambio del primero
desaparecía en silencio (notificaciones que se esfuman del historial,
subrayados perdidos).

- Nuevo `utils/storageMutex.ts` (`withStorageLock`): mutex por clave, una
  cadena de promesas por detrás de los helpers de escritura.
- Envuelve `saveReceivedNotificationLocally`, `markNotificationAsRead` y
  `markAllNotificationsAsRead` (clave `@mcm_notifications_history`) y
  `upsertLocalBookmark`, `removeLocalBookmark`, `mergeRemoteBookmarks`
  (clave `@contigo_bookmarks`). Las firmas públicas no cambian.
- Tests de concurrencia real: dos escrituras sin `await` entre ellas ya no
  se pierden ninguna (`__tests__/storageMutex.test.ts`,
  `__tests__/contigoBookmarks.test.ts`,
  `__tests__/pushNotificationServiceStorage.test.ts`).

## 2026-08-06 17:50 — Tests de `cloudPlaylistService` + movimiento de playlist atómico (Plan 005)

`cloudPlaylistService` es el único sitio de la app donde se borran datos de
usuario en la nube (playlists compartidas por código de 4 dígitos) y no
tenía ningún test, a diferencia de su gemelo `choirSessionService`. Además
`changeCloudPlaylistCode` movía la playlist en dos pasos no atómicos
(subir al nuevo código, luego borrar el viejo): si el borrado fallaba
quedaban dos copias vivas.

- 13 tests nuevos (`__tests__/cloudPlaylistService.test.ts`): validación de
  código, borrado perezoso de caducadas (incluido el caso "vigente → NO se
  borra", centinela de la regresión destructiva), limpieza de `undefined` y
  el cambio de código con sus errores.
- `changeCloudPlaylistCode` ahora mueve con un solo `update()` multi-path
  (destino=payload, origen=`null`) en vez de `set` + `remove` separados —
  un fallo a medias ya no puede dejar dos copias vivas.
- Archivos: `services/cloudPlaylistService.ts`.

## 2026-08-06 17:30 — Fix: un solo dueño del mapa de hábitos de Contigo (Plan 004)

`useContigoHabits` guardaba TODO el mapa de hábitos desde el estado propio
de CADA instancia del hook, y hay 4 pantallas de Contigo montadas a la vez
(index, evangelio, oración, revisión). Si dos pantallas escribían sin
remontarse entre medias, la segunda pisaba el mapa entero con su copia
desactualizada — el usuario veía des-completarse en silencio un hábito que
acababa de marcar (racha y contadores incluidos).

- Nuevo `ContigoHabitsContext`/`ContigoHabitsProvider`: único dueño del
  estado, montado en `app/(tabs)/contigo/_layout.tsx`. Las mutaciones parten
  siempre de `recordsRef.current` (nunca de un closure de render viejo) y la
  persistencia a AsyncStorage se serializa con una cola de promesas.
  `useContigoHabits` pasa a ser una fachada de una línea — las 4 pantallas
  no cambian ni un import.
- El formato de `@contigo_habits` en AsyncStorage no cambia.
- Test de regresión: `__tests__/contigoHabitsContext.test.ts`.
- Archivos: `contexts/ContigoHabitsContext.tsx` (nuevo),
  `hooks/useContigoHabits.ts`, `app/(tabs)/contigo/_layout.tsx`.

## 2026-08-06 17:05 — Fix: expansión multi-día del calendario ante DST + horas UTC normalizadas (Plan 003)

**Parte A:** el bucle que expande eventos multi-día mezclaba `Date` en UTC
(parseo), `setDate()` en hora local (incremento) y `toISOString()` en UTC
(formato). Al cruzar el cambio de hora de Europa/Madrid, el instante se
desplazaba 1h y el día formateado saltaba o se duplicaba — un evento del
28-mar al 2-abr podía pintar `28, 29, 29 (dup), 31…`. Justo la ventana de
Semana Santa/retiros. Sustituido por aritmética de calendario pura
(`addDaysISO`, en UTC de punta a punta, sin pasar por hora local en ningún
punto). El mismo fix se aplicó al ajuste del `DTEND` exclusivo de eventos de
día completo (usaba `setDate` igual).

**Parte B:** verificado contra el feed real (`basic.ics`) — emite las horas
en UTC con sufijo `Z`, sin `TZID`. Los eventos con hora se mostraban 1-2h
antes de lo real. Ahora `DTSTART`/`DTEND` con `Z` se convierten a fecha/hora
local; los valores flotantes (sin `Z`) se dejan exactamente como estaban.

- Tests nuevos: `__tests__/useCalendarEvents.test.ts` (rango DST
  primavera/otoño, `addDaysISO`, parseo de horas UTC vs flotantes).
- Archivo: `hooks/useCalendarEvents.ts`.

## 2026-08-06 16:45 — CI: guard de cambios nativos en todo el push + gate de tests antes de publicar (Plan 002)

Los workflows de OTA solo miraban el último commit del push para detectar
`[skip-ota]`, y ni la OTA ni el deploy web corrían tests/typecheck/lint —
solo `ci.yml` en pull requests. Un push directo con cambios nativos sin
`[skip-ota]` en el último commit (o un `workflow_dispatch`, que se lo saltaba
siempre) podía crashear la base instalada entera.

- Nuevo job `guard-native` en `ota-production.yml` y `ota-preview.yml`:
  compara TODO el rango del push (`github.event.before`..`github.sha`)
  contra las rutas nativas del repo. Si hay diff nativo sin `[skip-ota]` en
  ningún commit del rango, el guard falla en rojo y no publica.
  `workflow_dispatch` ahora acepta un input `force` explícito para saltárselo
  a propósito (ya no es un bypass silencioso).
- Nuevo workflow reutilizable `verify.yml` (typecheck + typecheck:tests +
  lint + test) que ahora usan `ci.yml`, `ota-production.yml`,
  `ota-preview.yml` y `deploy-web.yml` — una sola fuente de verdad para los
  pasos de verificación.
- Archivos: `.github/workflows/{ci,ota-production,ota-preview,deploy-web,verify}.yml`.

## 2026-08-06 16:30 — Fix: los `off()` de coro y notificaciones no quitaban el listener (Plan 001)

`subscribeChoirSession` y `subscribeToNotifications` devolvían una función de
limpieza que llamaba a `off(ref, 'value', <valor devuelto por onValue>)` — pero
ese valor es el `Unsubscribe`, no el callback, así que `off` no encontraba
coincidencia y la suscripción quedaba viva para siempre (listeners acumulados
en "modo Coro" al cambiar de código, e igual en el historial de
notificaciones).

- Ambos servicios ahora devuelven directamente el `Unsubscribe` que da
  `onValue` — el patrón correcto del SDK modular de Firebase.
- Nuevo test de regresión en `choirSessionService.test.ts` que fija el
  contrato.
- Archivos: `services/choirSessionService.ts`, `services/pushNotificationService.ts`,
  `__tests__/choirSessionService.test.ts`.

## 2026-08-04 03:00 — Red: reintentos y resincronización al volver online

`useFirebaseData` se tragaba los fallos de red con un `logger.error` y ya: sin
reintento, y la pantalla se quedaba con lo que hubiera en caché **hasta el
siguiente montaje**. En un encuentro con el wifi saturado eso es exactamente "la
app no carga".

- **Reintentos con espera creciente** (0,4 s → 1,2 s, tres intentos) en la fase
  remota. Reintentar la operación entera es seguro porque sus escrituras en
  AsyncStorage son idempotentes. Se rinde a propósito tras el tercero: insistir
  sin red solo gasta batería, y dejar promesas colgadas impediría limpiar el
  `inflight` que coalesce las peticiones. Tests en
  `__tests__/firebaseRetry.test.ts`.
- **Resincronización al recuperar la red**: si la app arranca sin cobertura, en
  cuanto vuelve se revalida sola. Solo dispara en la transición sin red → con
  red, porque el listener también emite al pasar de wifi a datos estando ya
  conectado y ahí no hay nada que recuperar.

**Reglas de Firebase revisadas** (escritas, NO desplegadas):
`/scheduledNotifications` no estaba declarado. Ya estaba denegado —lo no listado
se bloquea— pero por omisión y no por decisión. Ahora es explícito y comentado.
Documento nuevo `docs/desarrollo/FIREBASE_REGLAS.md` con qué tiene que cambiar
el Panel, la decisión de auth pendiente y los comandos de despliegue (a mano y
por el workflow que ya existe y solo espera un secret).

## 2026-08-04 02:10 — `EmptyState` en el cantoral y en Grupos

Los dos "no he encontrado nada" que quedaban a mano —la lista de canciones y la
búsqueda de Grupos— pasan a `EmptyState`. Tenían la misma forma (icono/emoji +
titular + pista) reimplementada dos veces con tamaños y colores distintos.
Fuera sus siete estilos propios.

Con esto **el inventario de `TextInput` sueltos queda cerrado como decisión, no
como pendiente**: los buscadores son otro patrón, el de `CodeInputModal` es un
input invisible detrás de las celdas del código, y los de Revisión quedaron tras
el refactor del examen del día como campos sin borde dentro de una fila que sí
lo tiene — meterles `AppTextField` sería un borde dentro de otro.

## 2026-08-04 01:20 — UI Nativa Fase 2 cerrada

**`SegmentedControl` (nuevo)** — era el último componente que faltaba del plan.
La forma sale del conmutador Mes/Agenda del calendario, que era el que mejor
estaba resuelto; ahora el calendario lo usa a él y se han borrado sus cinco
estilos propios. Acepta `accentColor` para que Contigo y los eventos conserven
su paleta. No usa el `Tabs` de heroui a propósito: aquí no se navega, se cambia
una vista dentro de la misma pantalla, y `Tabs` arrastra gestión de foco y
accesibilidad de navegación que aquí confunde a los lectores de pantalla.

**`AppTextField` en Revisión: retirado.** Esa pantalla se refactorizó en
paralelo en la misma rama (el examen del día) y la migración chocaba de frente
con el cambio. Manda el refactor; el `AppTextField` de Revisión se replantea
cuando esa pantalla esté quieta.

**`AppPrimaryButton`** — el CTA de `ArrangementInputModal`.

**Los dos `TextInput` que quedan NO se migran, y es a propósito**: los buscadores
(`SongListScreen`, `grupos/SearchBar`) son otro patrón —icono dentro, botón de
limpiar— y meterlos en `AppTextField` los empeoraría; y el de `CodeInputModal`
es un input INVISIBLE detrás de las celdas del código, no un campo de
formulario.

**Pie de "Más" extraído** a `components/mas/MasFooter.tsx`: al añadirle los
enlaces legales, la pantalla se pasó del límite de 400 líneas del propio ESLint
del repo. Ahora son 388 y el pie no vive mezclado con la rejilla de tarjetas.

## 2026-08-04 01:20 — Examen del día: celebra siempre y ya no queda tapado por las pestañas

- **La celebración se lanza SIEMPRE al guardar**, no solo si la revisión es de
  hoy: el hábito se marca igual en retroactivas, así que la recompensa debe ser
  la misma. Además ahora se sale de la pantalla cuando el burst termina (2,1 s)
  en vez de a mitad (1,4 s), que era por lo que "no celebraba".
- **Los botones de Continuar / Guardar ya no quedan debajo de la barra flotante
  de pestañas**: el footer va en el flujo, así que es él quien reserva el hueco
  (`useTabBarClearance`) en lugar del contenido del scroll.
- **Una sola tipografía para todo lo que se escribe** en los dos pasos: la lista
  de gratitud usaba la fuente del sistema a 14 y los textos largos serif a 15,
  de modo que cada paso se veía distinto.
- **Los campos de la lista centran bien el texto**: la fila pasa a ser la caja
  (flex row) con la estrella y el input como hermanos centrados, en vez de una
  estrella absoluta con `lineHeight: 50` a mano y el padding vertical fantasma
  de Android sin desactivar.
- Repaso de UX: etiqueta "Paso N de 2 · Agradecer/Revisar", transición cruzada
  entre pasos, háptica al cambiar de paso, de modo y de fecha, y añadir/quitar
  agradecimientos en una sola fila con iconos.
- Archivo: `app/(tabs)/contigo/revision.tsx`

## 2026-08-04 00:30 — Versión 2.1.0 · fuera las barras opacas fijas

**Versión 2.1.0** (`app.json`: `version` y `runtimeVersion`). El bump de
`runtimeVersion` separa el canal de OTAs del de la 2.0, que es lo que toca al
cambiar el binario.

**Fotos y Calendario dejan de tener cabecera fija.** Eran las dos últimas
pantallas con una barra clavada arriba, y en Android además era opaca y de
color:

- **Fotos**: fuera el hero "Fotos · Galería de fotos MCM". La pestaña ya se
  llama Fotos y las portadas se explican solas; ese bloque de dos líneas se
  comía una pantalla entera de álbumes cada vez que entrabas.
- **Calendario**: `headerShown: false`. El conmutador Calendario/Agenda hace de
  ancla visual. En iOS se quitan también los 44pt que se reservaban para un
  header que ya era transparente.

**Hallazgo**: los headers de los eventos (hub y sub-pantallas) **ya eran
transparentes con glass del sistema en iOS** desde la pasada de junio
(`eventScreenOptions` + el `screenOptions` del stack). Lo que sigue opaco es
Android/web, donde no hay glass de sistema que usar — o sea que el item del
TODO estaba desfasado, no pendiente. Corregido allí.

**Widget de Contigo y Firebase App Check → build 2.2 (nov-dic).** Los dos son
nativos y no entran en la 2.1. Anotados en `docs/planes/BACKLOG.md` §C-bis con
el motivo.

## 2026-08-03 23:45 — Render tests de la barra de pestañas compacta

Primeros render tests del repo (`react-test-renderer`, ya presente en
`package.json` pero sin usar): `__tests__/CompactTabBar.test.tsx` cubre
`components/tabs/CompactTabBar.tsx` (ver `docs/desarrollo/TABS_MAINTENANCE.md`).
Mockea la vista nativa de `expo-native-compact-tabs` (no existe bajo Jest y
resolver los PNG de iconos vía `Image.resolveAssetSource` tampoco funciona ahí)
y comprueba lo que sí es responsabilidad nuestra: qué `items` recibe la barra,
qué tab marca `selectedIndex` según el pathname, y que `onTabSelected` navega
al tab pulsado o delega el re-tap en `tabBarController.handleReselect` sin
navegar.

## 2026-08-03 23:15 — Enlaces legales en "Más" y limpieza de documentación

**Enlaces legales.** Política de privacidad, términos y condiciones y aviso
legal en el pie de "Más", con las URLs centralizadas en
`constants/legalLinks.ts`. No era solo la tarea pendiente del backlog: Apple y
Google **exigen** que la política de privacidad se pueda abrir desde dentro de
la app, no solo desde la ficha de la tienda.

**Limpieza de documentación.** La carpeta `plans/` de la raíz (1.700 líneas, 8
planes tácticos, todos DONE o REJECTED) ocupaba un sitio de entrada del repo
como si fuera trabajo pendiente. Archivada en
`docs/planes/archivo/tacticos/`. El puntero de `BACKLOG.md` estaba desfasado
(decía "ahora mismo: UI Nativa" cuando todo gira alrededor de la build) y se ha
reescrito. En `TODO.md` se ha quitado la sección que duplicaba la Fase 1 de
`PLAN_CALIDAD.md` —con cifras que además se contradecían entre los dos
documentos— y las tareas ya terminadas, que es lo que el propio TODO pide en su
cabecera y llevaba tiempo sin cumplirse.

## 2026-08-03 21:30 — Analítica con Aptabase y "Subrayar" en el menú nativo

**Aptabase** (`@aptabase/react-native`). Se eligió por lo que NO guarda: ningún
identificador persistente de dispositivo ni de usuario. Lo único que agrupa los
eventos es un `sessionId` aleatorio que caduca a la hora de inactividad, así que
no hay forma de seguir a nadie entre sesiones. Con menores en el público, eso
era el criterio, no un extra. Servidores en la UE (la región va dentro de la
propia App Key: `A-EU-…`).

Lo que hace que sirva de algo es el **catálogo cerrado y tipado** de eventos
(`constants/analyticsEvents.ts`): `trackEvent` solo acepta nombres declarados
ahí y con sus propiedades exactas, así que inventarse un evento no compila.
Nueve eventos: `app_abierta`, `pantalla_vista`, `cancion_abierta`,
`modo_presentacion`, `playlist_usada`, `notificacion_abierta`,
`onboarding_completado`, `evento_abierto` y `carismochito_activado`.

`pantalla_vista` se dispara **solo**, desde `hooks/useScreenTracking.ts`, a
partir de la ruta de expo-router: cubre toda la app —incluidas las pantallas que
aún no existen— sin llamadas repartidas que alguien se olvide de poner. Las
rutas se normalizan (`/cancionero/alabare-a-mi-senor…` → `/cancionero/:id`) para
que los gráficos se puedan leer y para no mandar títulos.

Nada sale hasta que el perfil está cargado, así que los eventos llevan `perfil`
y `delegacion` de verdad y no `sin_perfil`. **Sin `EXPO_PUBLIC_APTABASE_KEY` no
se manda ningún evento**, igual que con Sentry.

**"Subrayar" en el menú nativo de selección** (`modules/highlight-menu/`, módulo
local de Expo). Al seleccionar texto en cualquier lectura de Contigo, el menú
del sistema trae un ítem "Subrayar" junto a Copiar/Traducir/Buscar; tocarlo abre
la barra de colores que ya existía. Ya no hace falta entrar antes en el modo
lápiz — **que se mantiene**: es el único camino en web y el respaldo si el menú
nativo fallara.

En iOS el menú se construye en `textView(_:editMenuForTextIn:suggestedActions:)`
y ese delegate **ya lo ocupa React Native**, así que el módulo interpone un
proxy que implementa solo ese método y reenvía todo lo demás con
`forwardingTarget(for:)`. En Android es un `ActionMode.Callback` que también
reenvía al anterior. La vista envuelve el texto en vez de buscarlo por su tag
(con la nueva arquitectura eso ya no es fiable) y sin
`onNativeHighlightRequest` el árbol de `HighlightableReading` queda idéntico.

Archivos: `utils/analytics.ts`, `constants/analyticsEvents.ts`,
`hooks/useScreenTracking.ts`, `modules/highlight-menu/*`,
`components/contigo/HighlightableReading.tsx`, `components/contigo/ReadingCard.tsx`,
`app/(tabs)/contigo/evangelio.tsx`, más los puntos de evento en onboarding,
cantoral, playlist, notificaciones, eventos y Carismochito.

## 2026-08-03 19:05 — Los enlaces de acceso de Comunica abren la app

Los correos del área privada («Acceder a mi área privada») llevarán un enlace
mágico. Hasta ahora ese enlace sólo podía acabar en el navegador, aunque la
persona tuviera la app instalada y aunque Comunica sea un tab de la propia app.
Ahora abre la app y entra ahí directamente — también pulsándolo desde Mail,
Gmail o el cliente de correo de Android.

**Cómo.** El correo enlaza a una ruta puente del dominio de Comunica
(`/app/acceso?acceso_magico=…`) declarada como universal link (iOS) y app link
(Android). Con la app instalada la intercepta el sistema operativo antes de que
haya petición web; sin app, WordPress la redirige al área privada de siempre con
el token intacto. Se reclama **sólo esa ruta**, no el portal entero: un enlace
cualquiera de Comunica compartido por WhatsApp sigue abriendo el navegador.

- `app.json` — `associatedDomains` de iOS + `intentFilters` con `autoVerify` para
  `comunica.movimientoconsolacion.com/app/acceso`
- `app/+native-intent.ts` (nuevo) — reescribe el deep link entrante a
  `/(tabs)/comunica` y deja el token en la cola
- `utils/pendingComunicaLink.ts` (nuevo) — la cola, y el montaje de la URL del
  área (sólo se reenvían `acceso_magico` y `token`)
- `hooks/useComunicaWebView.ts` — el WebView carga esa URL en vez de la de
  arranque, así WordPress valida el token y crea la sesión dentro de la app
- `__tests__/comunicaDeepLink.test.ts` (nuevo)
- Contrato actualizado: `docs/contratos/COMUNICA_WEBVIEW.md` §6

⚠️ **Requiere build de tienda**: `associatedDomains` e `intentFilters` son
configuración nativa y no viajan en una OTA. Y en Android no funcionará hasta
que se rellene la huella SHA-256 de firma en los ajustes del plugin de
WordPress (ver el contrato).

## 2026-08-03 18:10 — NSE de iOS, Sentry e icono de Carismochito

Las tres piezas nativas que faltaban para la build de tienda de agosto. Todo
requiere **build de producción**, nada sale por OTA.

**Notification Service Extension (iOS).** Hasta ahora las notificaciones con
imagen se veían en Android pero nunca en iOS, y no había forma de arreglarlo sin
una extensión. Como el proyecto es "managed" (no hay `ios/` en el repo), el
target de Xcode se crea en cada prebuild con un config plugin propio:
`plugins/withNotificationServiceExtension.js` + el Swift en
`targets/notification-service/`. La extensión busca la URL en `data.imageUrl`,
`richContent.image` y `attachment-url`, y si algo falla entrega la notificación
sin imagen — nunca se traga el aviso.
**Requiere del Panel**: `mutableContent: true` en los pushes con imagen; sin ese
flag iOS ni arranca la extensión. Contrato actualizado (§4 y TL;DR).
**Requiere de Apple**: la extensión es un bundle id nuevo
(`com.familiaconsolacion.mcmapp.MCMNotificationService`) y EAS pide credenciales
la primera vez que se compila.

**Sentry** (`@sentry/react-native` 7.11). `utils/logger.ts` ya tenía el enganche
`setReporter` desde hace meses; ahora se usa: todo `logger.warn`/`logger.error`
de la app —incluido el `ErrorBoundary`— llega a Sentry, más los crashes nativos
y las excepciones no capturadas. **Sin `EXPO_PUBLIC_SENTRY_DSN` no reporta
absolutamente nada** y el árbol de componentes queda idéntico: el SDK nativo va
en el binario precisamente para poder encenderlo después por OTA. El plugin de
subida de source maps se configura con `SENTRY_ORG`/`SENTRY_PROJECT`/
`SENTRY_AUTH_TOKEN` en el build. Los workflows de OTA ahora propagan el DSN: sin
eso, la primera OTA habría apagado el crash reporting sin avisar.

**Icono alternativo de Carismochito** (`expo-alternate-app-icons`). Al activar el
modo, el icono del launcher pasa a la mascota sobre verde COM; al desactivarlo,
vuelve el normal. Los iconos se generan con `npm run icons:alt`. `utils/appIcon.ts`
sólo llama al nativo cuando el icono no coincide ya con el estado: en iOS cada
cambio real dispara una alerta del sistema que no se puede suprimir, así que
hacerlo a ciegas en cada arranque sería insufrible. Al arrancar se repara el
icono si quedó descolgado del estado guardado.

**Documento nuevo**: `docs/desarrollo/BUILD_AGOSTO_2026.md` — paso a paso de la
build, qué variables configurar y dónde, y el checklist de pruebas.

Archivos: `plugins/withNotificationServiceExtension.js`,
`targets/notification-service/*`, `utils/sentry.ts`, `utils/appIcon.ts`,
`scripts/generate-alt-icons.js`, `assets/app-icons/*`, `app.json`,
`app.config.ts`, `app/_layout.tsx`, `contexts/CarismochitoContext.tsx`,
`.env.example`, `.github/workflows/ota-{production,preview}.yml`.

## 2026-08-03 15:40 — Canales de notificación de Android por categoría

Android tenía un único canal (`default`, importancia `MAX`): todo salía igual de
agresivo y silenciar el cantoral significaba silenciarlo todo. Ahora hay siete,
uno por cada categoría de negocio que ya manda el Panel en `data.category`:

| Canal                           | Importancia | Efecto                   |
| ------------------------------- | ----------- | ------------------------ |
| `default` (general) · `urgente` | `MAX`       | Heads-up + sonido        |
| `eventos` · `celebraciones`     | `HIGH`      | Heads-up + sonido        |
| `cancionero` · `fotos`          | `DEFAULT`   | Sonido, sin heads-up     |
| `mantenimiento`                 | `LOW`       | Silencioso, solo bandeja |

Los ids son literalmente los valores de `category`, con `general` → `default`
(el id de un canal es inmutable en Android: renombrarlo habría perdido los
ajustes del usuario en las instalaciones actuales). Los canales se dan de alta
antes de pedir permisos —crearlos no lo requiere— y al sincronizar se borran los
que la app ya no declara.

**Requiere cambio en MCM Panel**: hay que mandar `channelId` top-level con el
mismo valor que `data.category`. Sin él todo sigue llegando a `default`, igual
que antes; con un `channelId` que la app no declare, Android **no entrega** la
notificación. Contrato actualizado en `docs/contratos/NOTIFICACIONES_CONTRATO.md`
§8 con la tabla cerrada y un ejemplo de payload.

Archivos: `constants/notificationChannels.ts` (nuevo, catálogo puro),
`notifications/androidChannels.ts` (nuevo, alta en el sistema),
`notifications/usePushNotifications.ts`,
`__tests__/notificationChannels.test.ts` (nuevo).

## 2026-08-03 15:05 — La barra de pestañas ya no se expande sola

Reescrita la regla de compactar/expandir de la barra flotante. Se ha sacado de
`tabBarController.ts` a `components/tabs/collapseRule.ts` como función pura con
directiva `'worklet'`, para que la usen los dos caminos que había duplicados (el
worklet de Reanimated y el `onScroll` por JS del WebView de Comunica) y para
poder probarla: `__tests__/collapseRule.test.ts`, 16 casos.

Tres bugs arreglados:

- **Al llegar al final del scroll la barra se ponía grande.** El rebote elástico
  llevaba el offset por encima del máximo y al volver se leía como "el usuario
  está subiendo". Ahora el offset se recorta contra los límites reales
  (`-contentInset.top` y `contentSize - viewport + contentInset.bottom`).
- **Costaba compactar.** Los umbrales eran simétricos (6 px en ambos sentidos).
  Ahora compactar cuesta 5 px hacia abajo y expandir 40 px hacia arriba, y el
  ancla persigue el extremo alcanzado en cada sentido, así que el recorrido se
  mide desde donde el usuario dio la vuelta.
- **Entrar en una pantalla anidada expandía la barra.** El scroller recién
  montado emitía su primer evento en el offset inicial y eso disparaba la regla
  de "arriba del todo siempre expandida". Ahora esa regla solo aplica después de
  que el usuario arrastre de verdad (`onBeginDrag`), así que el estado compacto
  se hereda al navegar dentro de un tab.

Además, los worklets de scroll ya no llaman a `setCompact` en cada fotograma:
llevan un espejo del estado en un shared value (`compactMirrors`), que se
actualiza desde JS sin suscribir la pantalla entera a re-render.

Archivos: `components/tabs/collapseRule.ts` (nuevo),
`components/tabs/tabBarController.ts`, `app/screens/ComunicaScreen.tsx`,
`__tests__/collapseRule.test.ts` (nuevo),
`docs/desarrollo/TABS_MAINTENANCE.md`.

## 2026-08-03 06:20 — Recupera de `production` los arreglos del reproductor multimedia

Auditoría de `production` frente a esta rama. `main` y `production` divergieron
el 28-jun y se han mantenido a mano en paralelo, así que se comparó por
CONTENIDO (equivalencia de parches), no por historia: de todos los commits de
`production` que tocan código de app, **solo 11 no estaban aquí, y de esos solo
4 faltaban de verdad** — el resto ya estaba reimplementado (URL `/aptest` de
Comunica, `disableAntiBrickingMeasures`, `AppPrimaryButton`, hidratación de
hábitos, el oscuro de Comunica y el plan de integraciones).

Los 4 que faltaban son la saga del reproductor del cantoral (`a3395fc`,
`ede0478`, `78e0866`, `bba0dd6`), y explican por qué **los vídeos de YouTube no
funcionaban en esta rama y sí en producción**:

- **La causa**: YouTube exige una cabecera HTTP `Referer` real en la petición
  del embed. Todo lo que se carga con `loadHTMLString` —HTML inyectado, con o
  sin `baseUrl`, con o sin la IFrame API— sale SIN Referer, y YouTube lo rechaza
  con "vídeo no disponible" (152/153). Esta rama tenía justamente esa versión
  con shell de iframe, que fue el intento fallido. La solución es cargar la URL
  de embed real con `source.headers.Referer`.
- **Audio de Drive**: el PiP de audio pasa a casi todo el ancho de pantalla y
  menos alto (64 en vez de 100) — con el ancho estrecho del PiP de vídeo los
  controles de Drive se veían apretados.
- **Pantalla completa sin recargar**: ya no monta un segundo WebView en un
  Modal; el propio contenedor se expande con `LayoutAnimation` y el WebView es
  siempre la misma instancia, así que el vídeo no se corta al entrar o salir.
- **Enlaces nativos**: los saltos a `watch?v=` se interceptan y abren la APP de
  YouTube; los de Drive pasan de `WebBrowser` a `Linking` para que los capture
  la app de Google Drive (`SongMediaSheet`).

Se conservan sobre esa base las dos cosas propias de esta rama: el hueco de la
barra de pestañas flotante (`useTabBarClearance`) y el arrastre en Reanimated +
gesture-handler.

## 2026-08-03 05:40 — Migración a Reanimated TERMINADA (`refs` 277 → 34)

Último bloque. Ya no queda ni un `useRef(new Animated.Value())` en la app, salvo
el Wordle (código congelado). Los 34 avisos que quedan **no son animaciones**:
son refs legítimas (`.panHandlers`, timers, callbacks estables, el ref del
WebView…).

En esta tanda: `CarismochitoOverlay` (31), `BottomSheet` (23),
`CarismochitoMascot` (11), `HorarioScreen` (11), `SongFullscreenScreen` (10),
`AppToastContext` (8), `ReadingCalendarSheet` (8), `CarismochitoDialogs` (7),
`TransposeBottomSheet` (7), `HighlightActionBar` (7), `ComunicaScreen` (6),
`SongDetailScreen` (5) y `SongControls` (2).

**Lo que se gana** es que las animaciones corren en el hilo de UI y dejan de
entrecortarse cuando JS está ocupado. Se nota sobre todo en la portada de
Comunica (se ve MIENTRAS arranca el WebView), el burst de celebración (se lanza a
la vez que se guarda el hábito) y el arrastre del reproductor flotante.

**Decisión consciente**: el GESTO de `BottomSheet` se queda en `PanResponder`.
Ese sheet lo comparten una decena de modales y muchos llevan un ScrollView
dentro; pasarlo a gesture-handler cambiaría cómo compiten los dos por el toque,
que es lo delicado. Sus animaciones sí están migradas.

De paso, dos arreglos que salieron por el camino:

- `ComunicaScreen` cierra el último `set-state-in-effect` de la migración
  (quedan 6, todos justificados en `TODO.md`).
- Los `PanResponder` de `BottomSheet` se crean UNA vez y se quedaban con el
  `onClose` del primer render. Ahora va por ref.

**`jest.config.js`**: Reanimated arranca su módulo nativo al importarse y bajo
Jest revienta (`loadUnpackers`). Se añade el resolver que trae
`react-native-worklets` para tests. Sin esto, cualquier fichero que acabe
importando Reanimated —aunque sea de rebote a través de un contexto— tumbaba su
suite entera; de hecho pasó al migrar `AppToastContext`.

⚠️ **NADA de esto está validado en dispositivo**: son animaciones, y sólo se
comprueban mirándolas. Es lo primero a repasar en la build de tienda.

## 2026-08-03 04:45 — Migración a Reanimated (segundo bloque): OTA prompt y reproductor flotante

Sigue la migración. `react-hooks/refs` baja de 196 a **160** (117 de los 277
originales).

- `OTAUpdatePrompt` (19): entrada del modal, rotación del icono y pulso del halo.
- `FloatingMediaPlayer` (17): entrada del reproductor y, sobre todo, **el
  arrastre**, que pasa de `PanResponder` a `Gesture.Pan()` de gesture-handler.
  Ahora el reproductor sigue al dedo en el hilo de UI aunque JS esté ocupado —
  que es lo habitual, con un WebView reproduciendo vídeo al lado.

Dos cosas aprendidas que quedan apuntadas en `TODO.md` para el resto:

- **Los bucles infinitos hay que pararlos a mano** con `cancelAnimation`. En
  Reanimated siguen corriendo en el hilo de UI aunque el componente esté oculto;
  con `Animated.loop` bastaba el `.stop()` del cleanup.
- Los `PanResponder` se replican guardando la posición inicial en `onStart`, que
  es lo que hacían `extractOffset`/`flattenOffset`.

⚠️ **Sin validar en dispositivo**: son animaciones y un gesto.

## 2026-08-03 04:10 — La barra de pestañas ya no sale cortada al salir del onboarding

Al terminar el onboarding, la barra flotante aparecía con las etiquetas ~34pt
más abajo de la cuenta, cortadas contra el borde de la cápsula. Con el
onboarding ya hecho de antes no pasaba, y se arreglaba solo al reiniciar.

**Causa (nativa, de la librería).** En iOS 26 el hueco del home indicator lo
reserva UIKit DENTRO de la `UITabBar`, a partir del `safeAreaInsets` de la
vista. El onboarding se presenta como `fullScreenModal` y mientras está encima
iOS **saca de la ventana** la vista que queda debajo, así que ese inset pasa a
valer cero: la barra reparte sus items por los 78pt enteros en vez de por los 44
de arriba. Al cerrarse el modal no cambia ningún tamaño, no llega otro
`layoutSubviews` y la posición mala se queda pegada.

**Arreglo (nativo).** `patches/expo-native-compact-tabs+0.2.0.patch` añade
`didMoveToWindow()` y `safeAreaInsetsDidChange()`, que invalidan el layout de la
vista **y el de la `UITabBar`** (lo que hay que recalcular es su reparto interno
de items, no solo el frame). Cubre también el camino pre-iOS 26, donde
`resolvedTabFrame` lee `window?.safeAreaInsets.bottom` y caía a 0.

⚠️ **Es código nativo: necesita build de tienda.** Se retiró el apaño en JS que
remontaba la barra (commit anterior), que ya no hace falta.

## 2026-08-03 03:20 — Migración a Reanimated (primer bloque): 6 componentes

Primer tramo de la migración de animaciones de `Animated` de React Native a
Reanimated. **Beneficio real**: Reanimated corre las animaciones en el hilo de
UI, así que dejan de entrecortarse cuando JS está ocupado — que es justo lo que
pasa en dos de los casos migrados (la portada de Comunica se ve MIENTRAS arranca
el WebView, y el burst de celebración se lanza a la vez que se guarda el hábito).

Migrados (81 avisos de `react-hooks/refs` menos, de 277 a 196):

- `ComunicaLoader` (24) — onda del logo, anillo, barra de progreso y shimmer.
- `CarismochitoChargeDots` (14)
- `ComunicaTopProgress` (13)
- `BreathingPhase` (10) — los tres anillos de la respiración de Revisión.
- `CelebrationBurst` (10)
- `CelebrationAnimation` (10) — **resultó ser una copia literal de
  `CelebrationBurst`** (mismas 12 partículas, mismos colores, mismas duraciones
  900/800 ms y la misma curva bezier). Ahora delega en él, así que la animación
  vive en un solo sitio.

Los arrays de `Animated.Value` (partículas del burst, barras de la onda) pasan a
ser un subcomponente por elemento con su propio shared value, porque los hooks no
se pueden llamar en un bucle de longitud variable.

`constants/animations.ts` gana `reaEasings`: las mismas curvas que `easings` pero
en la versión de Reanimated. Son dos módulos `Easing` distintos y **no son
intercambiables** — el de react-native no puede ejecutarse dentro de un worklet.

Queda pendiente el resto (`CarismochitoOverlay`, `BottomSheet`, `OTAUpdatePrompt`,
`FloatingMediaPlayer`…), listado por tamaño en `TODO.md`.

⚠️ **Sin validar en dispositivo**: son animaciones, y solo se comprueban mirándolas.

## 2026-08-03 01:55 — Comunica se desliza bajo el notch en Android y 28 efectos de sincronización menos

### Comunica (Android): zona segura dentro de la página

En iOS la web ya quedaba en zona segura y se deslizaba bajo la barra glass del
notch gracias al `contentInset` del WKWebView. **El WebView de Android no tiene
`contentInset`**, así que allí la franja del notch era una barra en el layout y
la web arrancaba debajo, sin deslizarse. Y abajo pasaba algo peor: nadie
reservaba el hueco de la barra de pestañas flotante, que **tapaba el final de
cada página de forma permanente**.

Ahora el hueco lo reserva la propia página: la app le inyecta un `<style>` con
`padding-top` / `padding-bottom` (`safeAreaBridgeJS` en
`hooks/useComunicaWebView.ts`) y la franja del notch pasa a ser un overlay
opaco del color de la página. El resultado es el mismo que en iOS.

- Los insets se publican SIEMPRE como variables CSS (`--mcm-app-inset-top` /
  `--mcm-app-inset-bottom`) en las dos plataformas, para que la web pueda
  usarlas en sus elementos `position: fixed` — que ningún inset del contenedor
  mueve.
- La conversión dp → px CSS se hace con el ancho real del viewport, así que
  aguanta un `<meta viewport>` que no sea `width=device-width`.
- Es idempotente (reutiliza el mismo `<style>` por id) y se reinyecta en cada
  carga y al rotar.
- **Opt-out para la web**: con `<html data-mcm-insets="self">` la app no toca el
  layout y solo publica las variables.
- Contrato actualizado: `docs/contratos/COMUNICA_WEBVIEW.md` §3. Tests nuevos en
  `__tests__/comunicaThemeBridge.test.ts`.

⚠️ **Sin validar en un Android real todavía.**

### React Compiler: `set-state-in-effect` de 35 a 7

Efectos que solo copiaban a estado algo que ya se podía calcular. Además del
aviso, varios escondían comportamientos molestos que se van con el arreglo:

- **`hooks/useAlbumPagination.ts` (nuevo)** — la paginación de álbumes, que
  estaba duplicada en `app/(tabs)/fotos.tsx` y `app/screens/AlbumListScreen.tsx`.
  La lista visible pasa a ser un `slice` derivado: **un refresco de Firebase ya
  no devuelve al usuario a la primera página** perdiendo todo lo cargado. Con
  tests (`__tests__/useAlbumPagination.test.ts`).
- **`SongListScreen`** — la construcción de la lista era un `useEffect` declarado
  `async` que no esperaba a nada. Ahora es una función pura (`buildSongList`) +
  `useMemo`; se van tres estados.
- **`useAdminStatus`, `useEventMeta`, `ChoirSessionContext`** — el resultado se
  guarda junto a la clave a la que pertenece (uid / eventId / código de sesión),
  así lo viejo deja de contar solo al cambiar. De paso se cierra la rendija por
  la que un `isAdmin: true` del usuario anterior seguía en pie hasta la primera
  respuesta del nuevo.
- **`HorarioScreen` y `MaterialesScreen`** — el día abierto se deriva; **un
  refresco de Firebase ya no te devuelve al día de hoy** si estabas en otro.
- **`ReflexionesScreen`** — la lista se deriva de Firebase y las recién
  publicadas se pintan al instante hasta que llegan confirmadas (casadas por id).
- **`AuthContext`** — si falta la config de Firebase, el fallo es un valor desde
  el primer render en vez de un setState en el efecto.
- **`useColorScheme.web.ts`** — el flag de hidratación pasa a
  `useSyncExternalStore`.
- Modales que se resetean al abrir (`ArrangementInputModal`,
  `PasswordPromptModal`, `CodeInputModal`, `ShareQrModal`, `ExportPdfModal`,
  `SecretPanelModal`, `NotificationsBottomSheet`) y pantallas que reaccionan a un
  parámetro de navegación (`calendario`, `oracion`, `SongDetailScreen`): pasan al
  patrón documentado de **ajuste durante el render**. Mismo comportamiento, sin
  el render intermedio con los datos de la vez anterior. **No** se ha usado
  `key={visible}`: habría matado la animación de salida del `BottomSheet`.

Los **7 restantes son decisiones, no deuda**, y quedan justificados uno a uno en
`TODO.md`: Wordle (código congelado), el auto-abrir por deep-link de
`notifications.tsx` (una acción, no estado), `AddToHomeBanner` (lee `window`, no
puede subir al render sin romper la hidratación en web), `useSongProcessor`
(pasarlo a `useMemo` metería el formateo ChordPro→HTML dentro del render en la
pantalla más usada — decisión de rendimiento a medir) y el loader de
`ComunicaScreen` (va atado al `Animated.Value`, entra en la migración a
Reanimated).

Sin cambios nativos: el commit **no** necesita `[skip-ota]` por este motivo.

## 2026-08-02 03:10 — Fotos sin header fijo y dos antipatrones de estado menos

- **Fotos: el título ya no es una barra clavada arriba.** Pasa a un `ScreenHero`
  dentro de la propia lista, así que se va con el scroll igual que en el hub de
  eventos o en Más. Antes en Android era un header opaco fijo y en iOS no había
  título ninguno. `headerShown: false` para ese tab en `TABS_CONFIG`.
- **`LiturgicalBadge` y `VersionDisplay`**: guardaban en estado algo que se
  puede calcular y lo sincronizaban con un efecto. Pasan a `useMemo`: un render
  menos cada vez, y el pie de la Home ya no parpadea vacío en el primer render.
  Eran dos de los avisos de `react-hooks/set-state-in-effect`.

Los 35 avisos restantes de esa regla quedan **clasificados uno a uno** en
`TODO.md`: cuáles son legítimos (suscripciones de Firebase, cargas async),
cuáles son resets de formulario al abrir un modal (se arreglan con
`key={visible}`, pero hay que probarlos en dispositivo) y cuáles son paginación
derivable.

**Comunica**: en iOS ya hace lo que se pedía (barra glass en el notch con el
contenido deslizándose por debajo, vía `contentInset`). En Android no se puede
igual porque su WebView no admite `contentInset`: el principio de la página
quedaría tapado para siempre. Queda anotado en `TODO.md`.

---

## 2026-08-02 02:20 — Arreglos de la barra de pestañas tras la primera dev build

Se sustituye `createCompactTabBarController()` de la librería por un
controlador propio (`components/tabs/tabBarController.ts`), porque hacían falta
tres cosas que aquel no daba:

- **El doble tap ya no volvía a la pantalla anterior** en Más y Cantoral.
  Regresión de la barra nueva: `cancionero`, `mas` y `visitapapa` hacían
  `popToTop()` desde un listener de `tabPress` del navegador, y con la barra del
  sistema oculta ese evento no se dispara. Ahora la barra emite el re-tap y los
  tres se suscriben con `useTabReselect`; si hay pantallas que cerrar cierra, y
  si no, sube el scroll.
- **El scroll-arriba se quedaba detrás del header.** Subía a 0, que con
  `contentInsetAdjustmentBehavior="automatic"` cae POR DEBAJO de la cabecera.
  Ahora sube a `-contentInset.top`, aprendido de los propios eventos de scroll.
- **La barra tardaba en compactarse en el cantoral.** El controlador de la
  librería recorta el offset a >= 0, así que durante todo el recorrido del
  header grande el valor se quedaba pegado a 0.

Además:

- La lista de canciones no subía al re-tapear: las pantallas anidadas pasaban
  `null` como clave y no se registraban. Ahora usan la clave de su tab y gana la
  última montada. Igual en las subrutas de Contigo y en el modo calendario.
- **Dentro de una canción la barra se queda compacta** (`useForceCompact`).
- **Comunica**: el WebView también compacta la barra ahora (no es un scroller de
  RN pero emite `onScroll`), y las flechas de navegación bajan a
  `TAB_BAR_HEIGHT + safe area + 8`.

---

## 2026-08-02 01:30 — React Compiler: 7 avisos menos y el diagnóstico bien hecho

Los avisos de `preserve-manual-memoization` NO eran por llamadas impuras como
decía la entrada anterior — el mensaje completo del compilador lo aclara:

> The inferred dependency was `user`, but the source dependencies were
> [scope, `user?.uid`, …]. Inferred less specific property than source.

O sea: el compilador infiere `user` entero como dependencia, el código declara
`user?.uid`, no coinciden y **se salta el componente entero**. El arreglo es
mecánico: sacar `const uid = user?.uid` fuera del `useCallback`. Aplicado en
`EvaluacionAppScreen`, `EvaluacionScreen`, `SurveyScreen` y
`EventDetailsBottomSheet` (mismo patrón con `event?.description`).

**7 de 12 arreglados**; quedan 5 de otra clase ("memoized in source but not in
compilation output": `useMemo` que mutan un Map, callbacks async con setState)
que sí piden reestructurar caso a caso.

`TODO.md` queda reescrito y **priorizado** con el coste y el beneficio REAL de
cada familia, incluida la migración de animaciones a Reanimated (los 276 avisos
de `react-hooks/refs` salen de ~41 `useRef(new Animated.Value(0)).current`; la
migración no es cosmética: Reanimated corre en el hilo de UI y las animaciones
dejan de entrecortarse cuando JS está ocupado).

---

## 2026-08-02 00:40 — iPad landscape, subrayado que reconoce lo ya subrayado y limpieza

- **iPad rota de verdad.** `UISupportedInterfaceOrientations~ipad` con las 4
  orientaciones en `app.json`; el iPhone se queda en portrait. Los layouts de
  iPad estaban listos desde junio, sólo faltaba activarlo a nivel nativo.
  Verificado en el `Info.plist` que genera `expo prebuild`. ⚠️ Cambio NATIVO.
- **Subrayado: al seleccionar texto ya subrayado, la barra lo reconoce.** Marca
  con un aro el color que ya tiene y la goma se anuncia como "quitar el
  subrayado", en vez de comportarse como si fuera texto nuevo. Nueva función
  pura `selectionHighlight()` en `utils/highlightRanges.ts` (si la selección
  pisa varios colores gana el que cubra más caracteres), expuesta por
  `useReadingHighlights` como `selection`. 7 tests nuevos.
- **Dos avisos del React Compiler que eran bugs de verdad, arreglados**:
  `useSectionFontScale` construía `settings.sectionFontScales ?? {}` suelto en
  el cuerpo, así que sin overrides creaba un objeto nuevo en cada render y sus
  dos `useCallback` cambiaban de identidad siempre — la memoización no servía
  de nada. (El otro, `ActionButton` en `SongControls`, iba en la entrada
  anterior.) El resto de familias están medidas y explicadas en `TODO.md`.

Sigue **pendiente** el ítem "Subrayar" dentro del menú nativo del sistema: eso
pide un módulo nativo (UIMenu en iOS, ActionMode en Android) y es una iteración
propia — ver `docs/funcionalidades/SUBRAYADO.md`.

---

## 2026-08-01 23:05 — Actualización de dependencias de terceros y limpieza

Segunda mitad de la puesta al día: el salto de SDK sólo movió lo que
gestiona Expo, esto es todo lo demás. **Regla seguida: no se toca nada que
fije el SDK** (react, react-native, reanimated, screens, svg,
safe-area-context, webview, gesture-handler, async-storage, worklets,
TypeScript, babel) — `expo install --fix` confirma que están donde deben.

- **Subidas**: firebase 12.10 → 12.17, heroui-native 1.0 → 1.0.8,
  **chordsheetjs 14 → 15.6.1**, react-native-calendars, tailwindcss +
  tailwind-merge + tailwind-variants, uniwind 1.6 → 1.10, prettier 3.2 → 3.9,
  eslint-plugin-prettier, @expo/vector-icons, @react-native-community/cli,
  google-signin, ts-jest. Majors: **@testing-library/react-native 13 → 14**,
  eslint-config-prettier 9 → 10, cross-env 7 → 10, @types/node 22 → 26.
- **chordsheetjs 15** sólo rompe una cosa (hace opcional su soporte PDF) y no
  nos afecta: el PDF de playlists va por `HtmlDivFormatter` → HTML →
  expo-print, no usamos su `PdfFormatter`.
- **RNTL 14** hizo `renderHook` asíncrono (envuelve el render en `act`): los
  tres tests de hooks pasan a `await`. En `useFirebaseData` se cae la aserción
  del `loading === true` inicial, que con la API nueva ya no es observable.
- **Descartadas por incompatibilidad real, comprobada**: `eslint 10` (rompe el
  eslint-plugin-react que trae eslint-config-expo) y `jest 30` (jest-expo 57
  está construido contra jest 29 y mezclarlos rompe el runtime entero).

### Bug real arreglado de camino

`ActionButton` se definía **dentro** de `SongControls`, así que React lo
trataba como un tipo de componente nuevo en cada render y desmontaba y volvía
a montar todo el menú de acciones del cantoral. Sacado a nivel de módulo con
`isDark` por prop. Lo señalaba `react-hooks/static-components`, una de las
reglas del React Compiler que activa el SDK 56.

El resto de esas reglas se han **medido** y el veredicto está en `TODO.md`:
el 78% son el idiom de RN `useRef(new Animated.Value(0)).current` y los
`sharedValue.value = …` de Reanimated, que no tienen arreglo razonable.

---

## 2026-08-01 21:10 — Arreglo del tamaño de los iconos de la barra de pestañas

Los iconos salían enormes, montados unos sobre otros y encima de las
etiquetas. Eran **dos** bugs a la vez:

- **El generador de iconos normalizaba cada glifo a su propio bounding box.**
  Los glifos de MaterialIcons comparten una caja em de 512 unidades y están
  diseñados dentro de ella, así que ajustar cada uno a su caja los descuadra
  entre sí: `more-horiz` (86 unidades de alto) acababa dibujado tan grande como
  `home` (363), 4x de más. Ahora se dibuja sobre la caja em, que es exactamente
  lo que pinta `<MaterialIcons />` en el resto de la app. De paso la caja baja
  de 28 a 24pt, que es lo que espera la barra nativa.
- **Bug de escala en iOS de `expo-native-compact-tabs`.** `UITabBarItem` dibuja
  la imagen a su tamaño natural en puntos (píxeles ÷ escala) y no la
  redimensiona, pero la librería carga los ficheros con
  `UIImage(contentsOfFile:)`, que siempre reporta escala 1.0 → un asset @3x se
  pinta 3x más grande. En dev con Metro no se veía porque el fichero llega por
  http y ahí sí se decodifica con la escala correcta.

Se añade **`patch-package`** (con `postinstall`) y el parche
`patches/expo-native-compact-tabs+0.2.0.patch`, que normaliza la escala a
partir del ancho real en píxeles: el icono mide 24pt venga del fichero que
venga. No vale mirar el nombre del fichero, porque los bundlers que hashean
los assets embebidos se comen el sufijo `@3x`. Android no estaba afectado (su
icono va en una caja fija de 28dp con `CENTER_INSIDE`).

Archivos: `scripts/generate-tab-icons.js`, `assets/tab-icons/*`, `patches/`,
`package.json`

---

## 2026-08-01 19:30 — Expo SDK 57 + barra de pestañas flotante compacta

> ⚠️ **Incluye código nativo (Swift + Kotlin) y un salto de SDK: NO entra por
> OTA.** Todos los commits llevan `[skip-ota]`. Esta rama queda **pendiente de
> validar en una dev build** antes de mergear.

### Expo SDK 55 → 56 → 57

- **SDK 56** (RN 0.85, TypeScript 6). Cambios obligados:
  - `StyleSheet.absoluteFillObject` desaparece de RN (también en runtime) →
    `StyleSheet.absoluteFill`, que ahora es un objeto plano y spreadable.
  - **expo-router 56 ya no admite `@react-navigation/*` como dependencia
    directa**: trae su copia vendorizada. Se eliminan los 4 paquetes y los ~40
    imports pasan a `expo-router/react-navigation` y
    `expo-router/build/react-navigation/*`.
  - `eslint-config-expo` 56 activa las reglas del React Compiler como error
    (~330 avisos sobre patrones preexistentes). Quedan como `warn`; sanearlas
    está apuntado en TODO.md.
  - `jest-expo` 56 requiere `@react-native/jest-preset` aparte.
- **SDK 57** (RN 0.86): sin cambios de código, solo alineación de versiones. Es
  lo que exige `expo-native-compact-tabs` (peers `expo>=57`, `rn>=0.86`).

### Barra de pestañas

- Nueva dependencia **`expo-native-compact-tabs` 0.2.0**: barra flotante nativa
  que al compactarse con el scroll **mantiene todos los iconos visibles**, en vez
  de colapsar a la píldora del sistema que los esconde. Liquid Glass real en
  iOS 26+, píldora sólida con cápsula animada en iOS 16.4–18.x y Android.
- El layout pasa de **dos ramas a tres**: iOS y Android comparten la barra
  flotante; **web se queda exactamente como estaba**.
  - iOS: `NativeTabs` sigue de navegador pero con la barra del sistema oculta.
  - Android: se mantiene el navegador `Tabs` con `tabBar={() => null}`, para no
    perder los headers que salen de las options de cada `Tabs.Screen`.
- **Tope de items 5 → 6** (`MAX_TAB_BAR_ITEMS`), aplicado ahora también en
  Android: ya no lo impone `UITabBarController`. `splitTabsForIOS` →
  `splitTabsForBar`, y MasHomeScreen muestra las tarjetas de overflow en las dos
  plataformas.
- **Iconos**: la librería pinta desde PNG, no admite SF Symbols ni MaterialIcons.
  `scripts/generate-tab-icons.js` (`npm run icons:tabs`) rasteriza el mismo glifo
  que ya declaraba `androidIcon`, más 5 fotogramas de animación de selección.
- **La barra flota**: no ocupa layout. `components/tabs/useTabScroll.ts` da a cada
  pantalla el `onScroll` del colapso y el `paddingBottom` a reservar; sustituye a
  los paddings 100/120/140 que estaban a mano y casi siempre detrás de un
  `Platform.OS === 'ios' &&` (en Android no había reserva ninguna). Se recolocan
  también FAB, mini reproductor, barra de subrayado y puntos de Carismochito.
- Comunica (WebView) no colapsa la barra: no hay scroller de RN al que
  engancharse. El hueco se da por `contentInset`.
- Se eliminan `TabBarBackground.tsx` / `.ios.tsx` y `GlassTabBarBackground.ios.tsx`:
  no los usaba nadie y reexportaban `useBottomTabBarHeight()`, que con la barra
  del navegador oculta ya no significa nada.

### Archivos principales

`app/(tabs)/_layout.tsx`, `components/tabs/*` (nuevo), `constants/tabsCatalog.ts`,
`constants/tabIcons.ts`, `constants/spacing.ts`, `hooks/useTabBarClearance.ts`,
`utils/tabRoutes.ts`, `scripts/generate-tab-icons.js`, `assets/tab-icons/*`

---

## 2026-07-30 01:15 — Comunica: modo oscuro completo + pantalla de carga de marca

- **Franjas de arriba y de abajo en claro con la app en oscuro (bug).** Las zonas
  del `contentInset` (notch arriba, hueco del tab bar abajo) y el rebote del
  scroll las pintaba **WKWebView con su blanco por defecto**, no la pantalla: se
  veían dos bandas claras sobre contenido oscuro y no cambiaban nunca de color.
  El WebView ahora lleva el fondo del tema (`opaque={false}` en iOS + `style`).
- **El tema del sistema mandaba sobre el de la app en todo lo nativo.** La barra
  glass del notch, la tab bar nativa de iOS, el teclado y el fondo por defecto de
  los WebView seguían la apariencia del **sistema operativo**, así que con la app
  en Oscuro y el móvil en Claro se quedaban claros (y al cambiar el modo del
  dispositivo con Comunica abierto la parte de arriba no reaccionaba).
  `AppSettingsContext` ahora llama a `Appearance.setColorScheme()` con el tema
  elegido — afecta a TODA la app, no solo a Comunica.
- **Barra glass del notch teñida con el tema** (antes usaba el material del
  sistema sin tinte) y hairline visible también en oscuro
  (`GlassSurface` acepta `bottomBorderColor`).
- **Pantalla de carga de marca** (`ComunicaLoader`): onda del logo animada,
  barra de progreso real (`onLoadProgress`), esqueleto de formulario y salida en
  fade. Comunica tarda en responder y antes no se mostraba nada: `renderLoading`
  no se aplicaba porque faltaba `startInLoadingState`. En error se ofrece
  **Reintentar** en la propia pantalla; los fallos de navegaciones posteriores
  siguen siendo un toast y muestran un hilo de progreso arriba
  (`ComunicaTopProgress`) en vez de tapar la web.
- La mecánica del WebView (tema hacia la web, historial, progreso, errores) se
  extrae a `hooks/useComunicaWebView.ts`; la pantalla se queda con el layout.
- **Lado web** (repo `comunicaFormularios`): `crm_comunica_estilos.css` gana una
  capa de modo oscuro por variables, colgada de `html.dark` /
  `data-mcm-theme="dark"` (y de `prefers-color-scheme` fuera de la app), con el
  fondo de página `#121316` que espera la app; los formularios añaden
  `viewport-fit=cover` y `<meta name="color-scheme">`, y los elementos fijos
  reservan `env(safe-area-inset-bottom)`. El tema claro queda igual (verificado
  pixel a pixel; solo cambian los iconos de enlace externo de los botones
  legales, que eran oscuros sobre fondo de color).
- Archivos: `app/screens/ComunicaScreen.tsx`, `hooks/useComunicaWebView.ts`,
  `components/ui/ComunicaLoader.tsx`, `components/ui/ComunicaTopProgress.tsx`,
  `components/ui/GlassSurface{,.ios}.tsx`, `contexts/AppSettingsContext.tsx`,
  `__tests__/comunicaThemeBridge.test.ts`,
  `docs/contratos/COMUNICA_WEBVIEW.md`.

## 2026-07-29 19:20 — Visita Papa archivada y Comunica como tab (después de Contigo)

- **Archivar un evento ahora hace algo.** El "archivar" del panel MCM
  (`activities/<id>/_meta.status = 'archived'`) se leía y se mergeaba sobre el
  registry, pero **ningún sitio de la app consumía el `status`**: la tab del
  evento dependía sólo de la lista `tabs` del perfil, el botón de la Home de
  `homeButtons` y el banner de "tener acceso al evento", así que archivar no
  cambiaba nada visible. Nuevo `hooks/useVisibleTabs.ts` (quita el `tabId` del
  evento archivado en `(tabs)/_layout.tsx` y en las tarjetas de overflow de
  `MasHomeScreen`), más el gating del banner y del botón del grid en
  `app/(tabs)/index.tsx`. `EventosPasadosScreen` ya incluye el evento en curso
  cuando el panel lo archiva en caliente (antes leía sólo el registry).
- **Visita Papa León XIV 2026 pasa a `status: 'archived'`** en
  `constants/events.ts`: sin tab, sin botón en la Home y sin banner; se accede
  desde **Más > Eventos pasados**. El panel puede devolverla a `active`.
- **Comunica es tab propia, justo después de Contigo.** Faltaba la ruta:
  `TABS_CONFIG` y `KNOWN_TABS` ya listaban `comunica`, pero no existía
  `app/(tabs)/comunica.tsx`, así que ponerla en `tabs` no podía funcionar. Se
  crea la ruta (envuelve `ComunicaScreen`, `headerShown: false` porque el WebView
  gestiona su propia zona segura) y se mueve su entrada del catálogo detrás de
  `contigo`. El botón de la Home apunta a `/comunica` cuando el perfil tiene el
  tab, en vez de abrir la pantalla dentro del stack de "Más".
- **`firebase-seed/profileConfig.json`:** los tres perfiles (familia, monitor,
  miembro) añaden `comunica` a `tabs`, quitan `visitapapa` de `tabs`/
  `homeButtons` y quitan `comunica` de `masItems` (ya no hace falta duplicarla en
  "Más"). ⚠️ El mismo cambio hay que aplicarlo en `/profileConfig/data/profiles/*`
  de Firebase (desde el panel) para que surta efecto sin publicar.
- Orden resultante de la barra: Inicio · Cantoral · Contigo · Comunica ·
  Calendario · Fotos · Más (en iOS, Calendario y Fotos siguen cayendo como
  tarjetas en "Más", igual que antes).
- Archivos: `constants/events.ts`, `constants/tabsCatalog.ts`,
  `hooks/useVisibleTabs.ts`, `app/(tabs)/comunica.tsx`, `app/(tabs)/_layout.tsx`,
  `app/(tabs)/index.tsx`, `app/screens/MasHomeScreen.tsx`,
  `app/screens/EventosPasadosScreen.tsx`, `firebase-seed/profileConfig.json`,
  `docs/funcionalidades/EVENTOS.md`.

## 2026-07-27 23:45 — Comunica: el tema de la web ya no se congela antes de tiempo

- **Tema correcto en la primera petición.** La URL inicial (`?theme=`) se
  congelaba en el primer render, antes de que `AppSettingsContext` terminara de
  leer el tema guardado de AsyncStorage. En arranque en frío eso mandaba el tema
  del **sistema operativo**, no el elegido en la app: alguien con la app en Claro
  y el móvil en oscuro veía Comunica cargar en oscuro y corregirse después. Ahora
  la pantalla espera a tener el tema guardado (muestra el loader) y solo entonces
  monta la web.
- **Web (iframe):** al ser cross-origin no admite inyección de JS, así que el
  cambio de tema en caliente no le llegaba nunca y se quedaba siempre en claro.
  Ahora el `src` del iframe lleva el tema actual y se recarga al cambiarlo.
- **Costura de color al hacer overscroll:** el fondo bajo el WebView pasa de
  `#1C1C1E` a `#121316` para coincidir con el fondo de página de la web.
- Archivos: `app/screens/ComunicaScreen.tsx`,
  `docs/contratos/COMUNICA_WEBVIEW.md` (contrato al día: quién resuelve
  «Sistema», colores de fondo, excepción de la web).

## 2026-07-26 18:05 — Contigo: revisión a fondo del sistema de subrayado

- **Copiar/pegar y menú nativo de verdad**: `HighlightableReading` renderiza el
  texto en iOS como un `TextInput` de solo lectura (un `UITextView` real) en los
  **dos** modos, en vez de cambiar de componente al entrar en modo subrayar. Se
  gana la selección nativa completa: asas, lupa, Copiar, Traducir, Buscar y las
  Herramientas de escritura de iOS. En Android se sigue usando `Text selectable`
  al leer (evita que "Pegar" escriba dentro de la lectura) y `TextInput` al
  subrayar. Todas las lecturas usan ya el mismo componente, sean subrayables o
  no.
- **Los subrayados ya no desaparecen en modo subrayar**: los tramos de color se
  pasan como hijos `<Text>` del `TextInput` (cadena atribuida nativa) en lugar de
  un `value` plano. Como consecuencia, aplicar un color ya **no** cierra el modo
  subrayar: se pueden marcar varias frases seguidas viendo lo ya pintado.
  (Excepción conocida: en web RNW no admite hijos en el `textarea`, así que ahí
  el color se ve al salir del modo.)
- **Se pueden subrayar TODAS las lecturas del día**: primera lectura, salmo,
  segunda lectura y también el **comentario**, no solo evangelio y salmo.
  `HighlightSource` pasa a `evangelio | comentario | lectura1 | salmo | lectura2`
  y el estado se centraliza en el hook nuevo `useReadingHighlights`, de modo que
  añadir una fuente es añadir una entrada a `HIGHLIGHT_SOURCES` (antes había que
  duplicar memos y handlers a mano, que es por lo que la primera lectura se
  quedó sin subrayado).
- **Fix de los toggles de las tarjetas**: al entrar en modo subrayar la tarjeta
  se abre una vez y a partir de ahí manda el usuario. Antes `isOpen` la forzaba
  abierta mientras durase el modo, así que pulsar la cabecera no hacía nada
  visible y las tarjetas parecían abrirse y cerrarse solas.
- **Texto**: "Otras lecturas de la misa" → "Todas las lecturas del día".
- **Documentación**: nuevo `docs/funcionalidades/SUBRAYADO.md` con el modelo de
  datos, por qué el texto es un `TextInput`, y los pasos concretos (iOS `UIMenu`
  vía `editMenuForTextIn`, Android `ActionMode.Callback2`) para meter "Subrayar"
  en el menú nativo — eso requiere **build de tienda**, no OTA. Tarea añadida a
  `TODO.md`.
- Archivos: `components/contigo/HighlightableReading.tsx`,
  `components/contigo/ReadingCard.tsx`, `hooks/useReadingHighlights.ts` (nuevo),
  `app/(tabs)/contigo/evangelio.tsx`, `utils/contigoBookmarks.ts`,
  `docs/funcionalidades/SUBRAYADO.md`.

## 2026-07-26 11:20 — Comunica: cápsula atrás/adelante legible en oscuro + tema hacia la web

- **Fix (modo oscuro)**: la cápsula atrás/adelante era ilegible. `GlassSurface`
  sin `tintColor` pinta **blanco al 95% en Android/web** ignorando el tema, y en
  iOS usa `systemChromeMaterial`, que sigue la apariencia del **sistema** y no el
  tema elegido a mano en la app → iconos blancos sobre cristal blanco (o al
  revés). `GlassActionGroup` acepta ahora un `tintColor` opcional (aditivo, no
  cambia el resto de usos) y `WebViewNavControls` lo fija según el tema de la
  app; el rim blanco se atenúa sobre cápsula oscura y sube el contraste del
  estado deshabilitado.
- **Tema hacia la web**: la app propaga claro/oscuro a Comunica por tres vías
  complementarias — `?theme=` en la URL inicial (render server-side sin
  parpadeo), **cookie `mcm_theme`** (viaja en todas las peticiones siguientes,
  legible desde PHP) y clase/atributo en `<html>` + `color-scheme` (para webs
  que resuelven el tema solo con CSS). Si el usuario cambia el tema con Comunica
  abierto se reinyecta **sin recargar**, para no perder formularios a medias.
  La URL se congela con el tema del montaje para que un cambio de tema no mute
  `source.uri` y fuerce recarga. Fondo del contenedor según tema (sin flash
  blanco al cargar en oscuro).
- **Nuevo** `docs/contratos/COMUNICA_WEBVIEW.md`: contrato para el repo PHP de
  Comunica (`?app=1`, tema, zona segura con `env(safe-area-inset-*)`, saneado de
  los parámetros). Indexado en `docs/README.md`.
- Archivos: `components/ui/GlassActionGroup.tsx`,
  `components/ui/WebViewNavControls.tsx`, `app/screens/ComunicaScreen.tsx`.
  Cambio OTA-safe.

---

## 2026-07-24 18:42 — UI Nativa Fase 2: `AppTextField` en más formularios + `EmptyState` en Calendario

- Migrados a `AppTextField`: pregunta de texto libre del wizard de encuestas
  (`QuestionInput`), nombre de fichero al exportar playlist
  (`SelectedSongsScreen`), formulario de "Compartiendo" en Reflexiones
  (título/contenido/autor), nombre de sesión al subir/cambiar código
  (`CodeInputModal`) y título/fecha del modal de exportar PDF
  (`ExportPdfModal`). Cada campo respeta su acento existente (verde de
  Reflexiones, azul de playlists, rojo de PDF) vía `accentColor`.
- Descartados a propósito en esta pasada: el input oculto de dígitos de
  `CodeInputModal` (hack de opacidad casi nula para el UI de celdas — no es
  un campo visible), el `TextInput` de solo-selección de
  `HighlightableReading` (no es un formulario, es un truco de
  selección/resaltado de texto de lectura) y los formularios de Contigo
  (`revision.tsx`) que usan la paleta cálida propia — se dejan para cuando
  se pueda verificar en dispositivo, igual que `evangelio.tsx` en el lote
  anterior. `SecretPanelModal` (panel de depuración, 16 campos) se deja
  fuera por ser una superficie grande sin verificar en dispositivo.
- `EmptyState` adoptado en el tab Calendario: "Sin eventos" del día
  seleccionado y "Sin eventos este mes" / "Todos los calendarios ocultos"
  de la vista agenda.

## 2026-07-24 04:10 — UI Nativa Fase 2: más `EmptyState` (Eventos pasados, Contactos)

- `EventosPasadosScreen` (texto pelado "todavía no hay eventos pasados") y el
  vacío de búsqueda de `ContactosScreen` pasan al componente canónico
  `EmptyState` (icono + título + subtítulo unificados). `CommandPalette` se
  deja fuera a propósito: es un dropdown compacto y el padding de `EmptyState`
  lo desbordaría.

## 2026-07-23 06:51 — Comunica (familias): navegación atrás/adelante en la web

- Nuevo `components/ui/WebViewNavControls.tsx`: cápsula **glass flotante**
  (reutiliza `GlassActionGroup`, el look segmentado del cantoral/eventos) con
  botones **atrás/adelante** para WebViews a pantalla completa. Se **auto-oculta
  cuando no hay historial** en ninguna dirección (en la primera página no
  aparece nada) y atenúa el segmento cuyo sentido no está disponible. Háptica
  al pulsar (`h.tap`).
- `ComunicaScreen`: cablea `onNavigationStateChange` → estado
  `canGoBack/canGoForward`, `ref.goBack()/goForward()`, y la cápsula flotante
  abajo-izquierda (por encima del tab bar). En **Android** el botón/gesto atrás
  del sistema navega primero por el historial de la web (`BackHandler` bajo
  `useFocusEffect`) y solo sale de la pantalla al agotarlo.
- Componente reutilizable: preparado para colgarlo también de Gestión y MCM
  Panel si se quiere. Cambio OTA-safe (sin módulos nativos nuevos).
- Archivos: `components/ui/WebViewNavControls.tsx`, `app/screens/ComunicaScreen.tsx`.

---

## 2026-07-23 06:37 — Comunica (familias): barra superior glass y scroll bajo el tab bar

- **Barra superior**: se sustituye la franja azul sólida del notch por una
  barra **glass nativa** (`GlassSurface`, mismo material `systemChromeMaterial`
  del tab bar y de los headers del cantoral) en iOS; la web queda a pantalla
  completa por detrás y se desliza bajo el cristal al hacer scroll. El texto de
  la status bar pasa a ser **adaptativo** (oscuro en claro / claro en oscuro),
  así siempre es legible. En Android (sin cristal fiable) se usa una franja
  lisa blanca/oscura según el tema.
- **Scroll inferior (iOS)**: se añade `contentInset` inferior (alto del tab bar
  - margen) para poder arrastrar el contenido por encima del tab bar
    translúcido — antes el último botón de la web (p. ej. «Guardar») quedaba
    tapado. Además la web arranca en zona segura vía `contentInset` superior.
- Archivo: `app/screens/ComunicaScreen.tsx`. Cambio OTA-safe (sin módulos
  nativos nuevos; `GlassSurface`/`expo-blur` ya están en el binario).

---

## 2026-07-22 23:55 — UI Nativa Fase 2: adoptar `EmptyState` en estados vacíos

- Estados "no hay…" reinventados a mano migrados al componente canónico
  `EmptyState`: `ReflexionesScreen` ("aún no hay reflexiones"),
  `app/notifications.tsx` y `NotificationsBottomSheet` ("no hay notificaciones").
  Mismo look de vacío unificado (icono en círculo tintado + título + subtítulo).

## 2026-07-22 23:45 — UI Nativa Fase 2: más migraciones a `AppTextField`

- `AppTextField` gana dos props: `error` (borde rojo, con prioridad sobre
  foco/contenido) y `accentColor` (color de acento configurable, por defecto el
  verde de iOS) — así las pantallas con paleta propia lo respetan.
- Migrados a `AppTextField`: `PasswordPromptModal` (usa `error` para la
  contraseña incorrecta) y `ArrangementInputModal` (usa `accentColor` con el
  rojo de marca `#E15C62`).

## 2026-07-22 23:15 — UI Nativa Fase 2: `AppPrimaryButton` (CTA unificado)

- Nuevo `components/ui/AppPrimaryButton.tsx`: botón CTA estándar
  ("Enviar/Guardar/Aceptar") que sustituye el `TouchableOpacity` + estilo a mano
  que cada modal reimplementaba (azul lleno, icono opcional, spinner al enviar,
  estado deshabilitado). Usa `PressableFeedback` (heroui) con `Scale` —la
  primitiva de pulsación decidida para la app— y una prop `color` para que
  Contigo (warm) y los eventos (color por evento) mantengan su paleta propia.
- Migrados los CTAs de `SuggestSongModal`, `AppFeedbackModal` y `ReportBugsModal`.
- Además, los `TextInput` crudos de `AppFeedbackModal` y `ReportBugsModal`
  pasan a `AppTextField` (mismo look de input unificado, borde verde al
  rellenar) — SuggestSong ya lo usaba.
- **Decisiones de UI tomadas** (ver `docs/planes/PLAN_UI_NATIVA.md` §4): headers
  nativos en pantallas "lista+detalle" y floating glass solo en heros de evento;
  pulsación estándar `PressableFeedback`; Contigo/Eventos conservan su paleta.

## 2026-07-22 22:30 — Plan 008: caché de datos compartida (dedupe) + calendario stale-while-revalidate

- **`useFirebaseData`**: nueva caché a nivel de módulo compartida entre las
  instancias del mismo `storageKey`. Antes cada consumidor del mismo path
  repetía el `JSON.parse` de la caché de AsyncStorage y su propio round-trip a
  Firebase — el nodo `songs` tiene 3 consumidores vivos a la vez (Categories,
  SongList, SelectedSongs por `freezeOnBlur`). Ahora el fetch remoto se
  **coalesce** (una sola descarga aunque monten varios a la vez) y el parseo se
  reutiliza. La API del hook no cambia (`{ data, loading, offline, hidden }`).
- **Datos crudos en caché**: la caché de módulo y AsyncStorage guardan ahora el
  dato **sin transformar**; el `transform` se aplica por instancia al leer (dos
  consumidores del mismo path pueden filtrar distinto). Antes AsyncStorage
  guardaba lo que transformara el último en escribir —dependiente de una
  carrera—; la vista de cada pantalla es idéntica porque el transform se aplica
  siempre al leer.
- **Calendario (`useCalendarEvents`)**: stale-while-revalidate — la caché se
  muestra al instante también **online** (antes solo offline; online se
  esperaba a bajar todos los ICS aunque hubiera datos válidos). El fetch+parseo
  se coalesce entre Home y Calendario. El `catch {}` vacío por calendario ahora
  loguea con `logger.error`, y un fallo parcial **no pisa** la caché buena en
  disco ni degrada la vista si ya había caché.
- Tests: +3 casos de dedupe en `__tests__/useFirebaseData.test.ts` (los 6
  existentes intactos). Suite: 32 ficheros, 305 tests.

## 2026-07-22 21:13 — Comunica (familias): nueva URL de la web embebida

- El WebView de "Comunica" (portal para familias) apunta ahora a
  `https://comunica.movimientoconsolacion.com/aptest/?app=1` en lugar de la
  raíz del dominio. El parámetro `?app=1` permite a la web detectar que se
  carga desde la app.
- La URL sigue hardcodeada como constante en el propio componente (no viene
  de Firebase ni de un JSON de config) — mismo patrón que
  `ComunicaGestionScreen.tsx` (administradores).
- Archivo: `app/screens/ComunicaScreen.tsx`

---

## 2026-07-22 21:00 — Fix: el modo alpha (7 taps) no conectaba al canal OTA preview

- **Causa raíz**: `Updates.setUpdateURLAndRequestHeadersOverride()` exige que el
  binario esté construido con `updates.disableAntiBrickingMeasures: true` en
  `app.json`. Sin ese flag, expo-updates lanza un error que el `try/catch` de
  `PreviewChannelContext` silenciaba — el toggle parecía funcionar pero el
  dispositivo seguía en el canal `production`.
- **Fix**: añadido `"disableAntiBrickingMeasures": true` al bloque `updates` de
  `app.json`, y el `catch` ahora loguea con `logger.warn` para que el fallo sea
  visible. (`app.json`, `contexts/PreviewChannelContext.tsx`)
- ⚠️ **Requiere build de tienda**: el flag se hornea en el binario nativo
  (Expo.plist / AndroidManifest). Los binarios ya instalados seguirán ignorando
  el toggle hasta que se publique una nueva build de producción con este cambio.
  Las OTAs no pueden activar el flag — este commit en sí es OTA-safe (no añade
  módulos nativos nuevos), simplemente el toggle no surtirá efecto hasta la
  próxima build de tienda.
- El resto de la cadena ya estaba bien: 7 taps (`SecretMenuTrigger` →
  `useSecretTap`) → modal Laboratorio Alpha → flag en AsyncStorage → override al
  arrancar → `useOTAUpdate` hace `checkForUpdateAsync` contra el canal `preview`.
  El workflow `.github/workflows/ota-preview.yml` publica en la branch EAS
  `preview` con cada push a la rama git `preview`.

## 2026-07-22 20:15 — Plan 004: hábitos y revisiones de Contigo se restauran al iniciar sesión

- **Bug arreglado**: los hábitos diarios (`users/{uid}/contigo/habits`) y las
  revisiones (`users/{uid}/contigo/revisions`) se subían a RTDB al marcar,
  pero nada los leía de vuelta — reinstalar la app o cambiar de dispositivo
  con sesión iniciada borraba rachas, heatmap y el texto de revisiones
  antiguas aunque siguieran en la nube.
- **`utils/authHelpers.ts`**: nuevas `fetchContigoHabits`/`fetchContigoRevisions`
  (mismo patrón que `fetchContigoBookmarks`), y `stripUndefined` pasa a
  exportarse para poder testearla directamente.
- **`hooks/useContigoHabits.ts`**: al montar o cambiar de sesión, hidrata
  desde RTDB y fusiona con lo local vía el nuevo helper puro
  `utils/contigoMerge.ts` — por fecha, gana el registro con más hábitos
  marcados, a igualdad el local (un remoto desactualizado nunca "desmarca"
  progreso reciente); las fechas donde lo local aportó algo se re-suben.
  `reloadRecords` (recarga al enfocar la pantalla) sigue siendo solo local,
  sin tocar red.
- **`app/(tabs)/contigo/revision.tsx`**: si no hay entrada local para el día
  seleccionado y hay sesión, hidrata el texto completo (gratitud + revisión)
  desde RTDB y lo persiste en local para no repetir la descarga.
- **Tests nuevos**: `__tests__/authHelpers.test.ts` (14, cubre también
  `writeUserOnLogin`/`deleteUserData` que no tenían ninguno) y
  `__tests__/contigoMerge.test.ts` (5, semántica de fusión). Suite completa:
  32 ficheros, 302 tests verdes.
- Plan `plans/004-contigo-sync-bidireccional.md` → DONE. Ver
  `docs/planes/BACKLOG.md` — siguiente en la cola: Plan 005 (scraper).

## 2026-07-22 19:10 — Backlog único de planes (`docs/planes/BACKLOG.md`); anulado el plan 007; archivado MEJORAS.md

- **Nuevo `docs/planes/BACKLOG.md`**: fuente única de verdad del orden de
  ejecución de todos los planes (tácticos de `plans/` + estratégicos de
  `docs/planes/`), con protocolo de trabajo explícito — qué hacer cuando se
  dice "seguimos" (avanza la cola principal) o "me sobran tokens" (muestra
  el backlog y deja repriorizar sin avanzar la cola), y qué ítems están
  bloqueados por una decisión del usuario (con dónde consultar el contexto y
  qué preguntar antes de ejecutar). Referenciado desde `CLAUDE.md` (raíz,
  regla 9) y `docs/README.md` como punto de entrada.
- **Cola principal fijada**: Plan 004 → Plan 005 → Plan 008 (Opus, con foco
  extra en medir rendimiento real) → UI Nativa → Integración D (repriorizada,
  ver abajo) → Widget de Contigo (al final) → Carismochito + Panel Pañuelo
  (cierre). Fuera de la cola: Calidad Fase 1 (solo si piden hueco),
  Integraciones resto, y una "bolsa nativa" para la próxima build de tienda
  (el fix del modo alpha de arriba ya está mergeado, solo pendiente de build).
- **Plan 007 anulado** (privacidad de respuestas de encuestas): decisión de
  producto — el panel debe poder ver nombres/respuestas, no es un bug.
  Banner de anulación en `plans/007-privacidad-respuestas-encuestas.md`,
  estado `REJECTED` en `plans/README.md`.
- **Integración D repriorizada**: ya no es urgencia de incidente (la app está
  en beta privada, no en gran producción); sigue siendo importante hacerla
  pero sin prisa. Nota añadida en `docs/planes/PLAN_INTEGRACIONES.md`.
- **`docs/planes/MEJORAS.md` archivado** a `docs/planes/archivo/MEJORAS.md`
  (superseded por `BACKLOG.md` + `TODO.md` + `PLAN_CALIDAD.md`). Multilenguaje
  queda anotado como "deuda futura" (no ahora); enlaces legales en "Más"
  queda como tarea pequeña pendiente de que el usuario pase las 3 URLs.
- **Nuevo concepto anotado** (sin plan funcional, solo idea):
  `docs/planes/PLAN_PANEL_PANUELO.md` — espacio con modelo 3D del pañuelo del
  MCM donde colocar chapas ganadas por participar en actividades. Cierre
  final de la cola junto con Carismochito.
- Archivos: `docs/planes/BACKLOG.md`, `docs/planes/PLAN_PANEL_PANUELO.md`,
  `docs/planes/PLAN_CARISMOCHITO.md`, `docs/planes/PLAN_INTEGRACIONES.md`,
  `docs/README.md`, `CLAUDE.md` (raíz), `plans/README.md`,
  `plans/007-privacidad-respuestas-encuestas.md`, `mcm-app/TODO.md`; retirado
  `docs/planes/RESUMEN_EJECUTIVO.md` (fusionado en BACKLOG.md).

## 2026-07-19 18:30 — Seguridad cantoral (XSS), bug de fecha UTC, reflexiones atómicas, limpieza de deps

- **Seguridad (cantoral)**: `author`/`title`/el badge de tono se escapan
  antes de inyectarse en el WebView de la canción. Además, se descubrió que
  `HtmlDivFormatter` de ChordSheetJS no escapa NADA de lo que extrae del
  ChordPro (título, comentarios, letra) — como `/songs/data` es escribible
  públicamente, cualquier canción podía ejecutar HTML/JS arbitrario en el
  WebView de todos los dispositivos que la abrieran. Ahora el ChordPro se
  escapa completo antes de parsear. También se endurece `SongDisplay`
  (`originWhitelist` + bloqueo de navegación) para que el WebView del
  cantoral no siga marcado como superficie de confianza total.
- **Fix de fecha (bug UTC)**: "hoy" en Home y Calendario, y la fecha de una
  reflexión, se calculaban con `toISOString()` (convierte a UTC) — en España
  eso desplazaba "hoy" al día anterior entre medianoche y la 1-2 de la
  madrugada, colando eventos de ayer como "próximos". Nuevo helper
  `utils/localDate.ts` (`localISO`) usado en los tres sitios y en
  `useContigoHabits` (que ya lo tenía, ahora compartido).
- **Reflexiones**: la publicación ahora es una única escritura atómica
  (`update()` multi-path para `data`+`updatedAt`, antes eran dos `set()`
  separados que podían dejar una reflexión invisible para otros
  dispositivos si el segundo fallaba). Si falla el guardado, el texto ya NO
  se borra del formulario y se muestra un toast de error.
- **Dependencias**: eliminadas 4 sin ningún uso en el código
  (`@gorhom/bottom-sheet`, `react-native-modal` —iba en versión _release
  candidate_—, `@react-native-picker/picker`, `@react-native-community/slider`)
  y `jest` deduplicado (estaba a la vez en `dependencies` y
  `devDependencies`). Pineadas las versiones de `eas-cli`/`firebase-tools`
  en los workflows de release (antes `@latest`, con riesgo de que una major
  nueva rompiera un deploy sin cambios en el repo).
- Archivos: `hooks/useSongProcessor.ts`, `components/SongDisplay.tsx`,
  `utils/localDate.ts` (nuevo), `utils/reflexiones.ts` (nuevo),
  `app/(tabs)/index.tsx`, `app/(tabs)/calendario.tsx`,
  `app/screens/ReflexionesScreen.tsx`, `hooks/useContigoHabits.ts`,
  `package.json`, `.github/workflows/{deploy-web,deploy-firebase-rules,
  ota-preview,ota-production}.yml`, `plans/README.md`.

---

## 2026-07-19 16:45 — Quick wins de la auditoría: logging de registro push y limpieza

- El registro de notificaciones push (`registerAndSaveToken`) ya no traga
  errores en silencio: fallos de permisos/token/escritura se loguean con
  `logger.error` (antes "no me llegan notificaciones" era indepurable).
- `ReflexionesScreen` usa el toast de la app (`AppToastContext`) en vez del
  de heroui (único straggler del repo).
- `TabScreenWrapper.ios.tsx` → `TabScreenWrapper.tsx` (era cross-platform;
  el sufijo `.ios` era engañoso y los imports llevaban extensión explícita).
- Docs sincronizados con la realidad: conteo de tests y ruta de
  `utils/firebaseApp.ts` en CLAUDE.md, React Compiler ya activo (fuera del
  TODO), README sin `expo-cli` deprecado y con la chuleta de builds vía
  `npm run eas:build*`.
- Archivos: `notifications/usePushNotifications.ts`,
  `app/screens/ReflexionesScreen.tsx`, `components/ui/TabScreenWrapper.tsx`,
  `CLAUDE.md`, `TODO.md`, `README.md` (raíz), `plans/README.md`.

## 2026-07-19 16:20 — Celebración al publicar reflexión + metadatos OG del web

- Al compartir una reflexión con éxito, se lanza el `CelebrationBurst` (ya
  existente en `components/ui/`, hasta ahora sin consumidores pese a que su
  docstring nombraba este caso de uso). Overlay de 1,1s, solo
  transform/opacity con native driver, no bloquea toques.
- Web/PWA: añadidos `og:site_name` y `og:locale` (es_ES) en `app/+html.tsx`;
  anotado que `og:image`/`og:url`/canonical necesitan el dominio público
  definitivo (URLs absolutas) cuando se fije.
- Instalados packs de skills para agentes: `shadcn/improve` e
  `ibelick/ui-skills` (`.agents/skills/`), con auditoría técnica completa en
  `plans/` (8 planes priorizados).
- Archivos: `app/screens/ReflexionesScreen.tsx`, `app/+html.tsx`,
  `plans/*`, `.agents/skills/*`.

## 2026-07-16 14:20 — Fix: modo subrayar con capa única (se veía el texto doblado)

- La capa de selección (TextInput con glifos "transparentes" superpuesta al
  texto) se pintaba igualmente en iOS y quedaba doblada y desalineada. Ahora el
  modo subrayar muestra UNA sola capa: el propio `TextInput` de solo lectura con
  el texto visible (misma tipografía), con altura autoajustada.
- Al elegir color (o borrar con la goma) se aplica y se sale automáticamente del
  modo subrayar, de forma que el pastel recién pintado se ve al instante.
- La selección ahora es "pegajosa": tocar el chip de color ya no puede perder la
  selección por el colapso nativo previo al onPress.

## 2026-07-16 13:45 — Contigo: subrayado con selección nativa y colores pastel + calendario de evangelios

- **Subrayado v2 (reemplaza al de frases).** En modo subrayar se superpone al
  texto un `TextInput` de solo lectura con glifos transparentes: la selección
  es la NATIVA del sistema (asas de arrastre, lupa, menú de copiar y
  herramientas de escritura/IA de iOS) y marca inicio y fin exactos. Una barra
  flotante ofrece **5 colores pastel** y goma de borrar; el modelo pasa de
  frases a **rangos de caracteres con color** (`utils/highlightRanges.ts`,
  offsets sobre el texto canónico de `normalizeReadingText`). Retrocompatible:
  las frases guardadas por la versión anterior se convierten al vuelo.
- **Calendario de evangelios** (`ReadingCalendarSheet` + botón en el header):
  navegación por meses con animación, días con lectura disponible (consulta
  las claves de `seccion_oracion/lecturas` vía REST `shallow=true`, cacheado
  6 h — `hooks/useAvailableReadingDates.ts`), guardados y subrayados marcados,
  leyenda y salto a hoy.
- **Ajustes de lectura**: la barra de tamaño ahora se puede pulsar y
  arrastrar; se elimina el botón «Sincronizar con la app» (la herencia del
  tamaño global sigue funcionando en silencio). El header del evangelio pierde
  el título y gana el botón de calendario.
- **Cantoral — sheet de transponer**: sección TONO rediseñada con −1/+1
  grandes y fijos (pensados para pulsar varias veces rápido), mantener
  pulsado repite, y valor central con animación de confirmación. Se retiran
  los pasos ±2.
- Refactor: créditos de fuentes extraídos a
  `components/contigo/CreditsSheet.tsx`; `HighlightableText` sustituido por
  `components/contigo/HighlightableReading.tsx`.

## 2026-07-15 18:30 — Contigo: subrayado de lecturas, bookmarks duraderos y tamaño de letra propio

- **Bookmarks duraderos en Firebase.** El Job del scraper borra
  `seccion_oracion/lecturas/{fecha}` pasados 30 días, así que un evangelio
  guardado perdía su texto al reinstalar o cambiar de dispositivo. Ahora el
  bookmark guarda el **texto completo** también en el subárbol del propio
  usuario (`users/{uid}/contigo/bookmarks/{date}`): crecimiento acotado
  (solo lo que cada usuario guarda) y se conserva para siempre sin hinchar el
  nodo común. Al abrir la sección se **hidrata** lo local desde RTDB, de modo
  que los guardados sobreviven a reinstalaciones y al borrado a 30 días.
- **Subrayado de lecturas (evangelio y salmo).** Nuevo modo «subrayar»: un toque
  marca la frase; la selección nativa (copiar, buscar, herramientas de escritura
  de iOS) sigue disponible con pulsación larga. Subrayar **auto-guarda** el día
  como bookmark y almacena las frases subrayadas (visibles en «Guardados»).
- **Tamaño de letra propio de Contigo + modo oscuro.** El botón de ajustes de la
  lectura abre un bottom sheet dedicado (`ReaderSettingsSheet`) con vista previa
  en vivo, tamaño de letra y tema. El tamaño es **independiente del global**,
  pero si no se ha configurado uno propio, **hereda** del general (transición
  suave). Mecanismo reutilizable (`useSectionFontScale`) para futuras secciones
  de lectura (p.ej. materiales de eventos). Las lecturas secundarias suben de 16
  a 17 pt para acercarse al evangelio.
- **Datos:** nuevo campo con texto completo y `highlights` en
  `users/{uid}/contigo/bookmarks/{date}`. Sin cambios en las reglas RTDB (el
  nodo ya era privado del dueño).
- Archivos: `hooks/useSectionFontScale.ts`, `hooks/useReaderBookmarks.ts`,
  `utils/contigoBookmarks.ts`, `utils/readingSegments.ts`,
  `components/contigo/HighlightableText.tsx`,
  `components/contigo/ReaderSettingsSheet.tsx`,
  `components/contigo/ReadingCard.tsx`, `contexts/AppSettingsContext.tsx`,
  `utils/authHelpers.ts`, `app/(tabs)/contigo/evangelio.tsx`,
  `app/(tabs)/contigo/bookmarks.tsx`.

## 2026-07-07 19:20 — B4 (panel): escrituras granulares de Actividades

- Cambio en el repo **mcmpanel** (aquí solo se documenta, es contrato de datos).
  El panel guardaba `/activities` con `set()` del nodo completo, lo que pisaba
  lo que escribe la app: `activities/<evento>/evaluacion/respuestas/<device>` y
  `activities/<evento>/compartiendo` (reflexiones). Ahora escribe con `update()`
  multi-path SOLO las subrutas que el admin editó, así esos subnodos ya no se
  sobrescriben. Corrige además un clobber preexistente: cada edición de
  Actividades reescribía todo `/jubileo`.
- Sin cambios en la app. Ejecuta B4 de PLAN_INTEGRACIONES (queda un smoke test
  contra Firebase real). Con esto la **Integración B está completa** (B1–B4).

## 2026-07-07 18:40 — B1: la app consume `activities/<id>/_meta` del evento activo

- El panel edita por evento `title`, `tintColor`, `bannerText` y `status`, pero
  la app los ignoraba (todo salía del registry hardcodeado
  `constants/events.ts`). Ahora, para el **evento activo**, la app mergea ese
  `_meta` remoto sobre la config del registry: el banner de la Home y el hub del
  evento reflejan los cambios del panel **sin publicar versión** (p. ej. cambiar
  el banner o el color del evento activo).
- `utils/mergeEventMeta.ts` (merge puro, valida hex/campos) +
  `hooks/useEventMeta.ts` (lee el nodo `_meta` PLANO con caché offline; ese
  nodo NO es `{updatedAt,data}` como el global, por eso no usa
  `useFirebaseData`), aplicado en `contexts/ActiveEventContext.tsx`. Test:
  `__tests__/mergeEventMeta.test.ts`. Retrocompatible: sin `_meta` remoto se
  usa el registry.
- Pendiente (follow-up bajo riesgo): mergear `_meta` de eventos NO activos para
  que "Eventos pasados" respete `status: archived` del panel.
- Lado panel (mcmpanel): avisos honestos en el card de metadatos (B2) y en el
  diálogo de crear actividad (B3). Ejecuta B1–B3 de PLAN_INTEGRACIONES; queda B4
  (escrituras granulares, pendiente por riesgo — toca el guardado compartido).

## 2026-07-07 18:00 — A4.3: deep link de notificación a un evento concreto

- El panel puede mandar `data.eventId` (id del registry, p. ej. `jubileo` o
  `visitapapa26`) y, al tocar la notificación, la app abre el hub del evento en
  vez de solo el centro de notificaciones. Evento con tab propia → su tab;
  archivado sin tab → "Más"; id desconocido → fallback normal. Prioritario
  sobre `internalRoute`. También botón "Ir al evento" en el modal de detalle.
- Sin código nativo → entra por OTA. Aditivo y de impacto cero hasta que un
  admin lo use. Archivos: `utils/notificationEventRoute.ts` (nuevo helper),
  `notifications/usePushNotifications.ts` (handler de tap),
  `app/notifications.tsx` (botón en el modal), `types/notifications.ts`
  (`eventId`). Test: `__tests__/notificationEventRoute.test.ts`. Contrato §4/§(e).
- Lado panel (repo mcmpanel): opción "🎉 Abrir un evento…" en el composer,
  propagada por send/schedule/process-scheduled y persistida en el registro.
- Ejecuta el punto 3 de la acción **A4**. Con A4.1 ya hecho, de A4 solo quedan
  A4.2 (channels Android) y A4.4 (NSE de iOS, requiere build de tienda).

## 2026-07-07 17:15 — A4.1: chip visual de categoría en el centro de notificaciones

- `data.category` ya no es solo una etiqueta guardada: la tarjeta del centro de
  notificaciones y el modal de detalle pintan un chip de color con icono según
  la categoría (Eventos, Cantoral, Fotos, Urgente, Mantenimiento, Celebración).
  `general`, ausente y valores desconocidos no pintan chip (sin ruido).
- Sin código nativo → entra por OTA. Archivos:
  `utils/notificationCategory.ts` (nuevo, helper puro),
  `app/notifications.tsx` (chip en fila y modal). Test:
  `__tests__/notificationCategory.test.ts`. Contrato §6 y §(e) actualizados.
- Ejecuta el punto 1 de la acción **A4** de `docs/planes/PLAN_INTEGRACIONES.md`
  (el único sin build nativo). Pendientes A4.2 (channels Android), A4.3 (deep
  link a evento) y A4.4 (NSE de iOS, requiere build de tienda).

## 2026-07-07 16:45 — Plan de integraciones: A3 hecha (en mcmpanel) y A4 valorada

- `docs/planes/PLAN_INTEGRACIONES.md`: marcadas A1 y A3 como hechas y añadida la
  valoración de A4 (cuatro mejoras separadas por riesgo; recomendación de
  abordar solo el uso visual de `data.category` en la siguiente iteración y
  dejar channels Android, deep link a evento y NSE de iOS como acciones aparte).
- A3 se implementó en el repo `mcmpanel` (selector de eventos del composer
  poblado desde `/activities`); aquí solo se documenta.

## 2026-07-07 16:30 — A1: filtrar el historial in-app de notificaciones por audiencia

- El centro de notificaciones (la campana) pintaba TODO el nodo `/notifications`,
  así que un aviso segmentado ("solo monitores de Madrid") lo veía cualquiera.
  Ahora la app filtra cada registro contra el usuario actual usando el objeto
  `audience` que el panel ya guarda en el registro, con la MISMA semántica de
  envío (4 ejes + AND/OR). Un registro sin `audience` → visible para todos
  (retrocompatible con el histórico).
- El "usuario" es `profileType` + `delegationId` + unión de `notificationTopics`
  y topics `event-<id>` — la misma metadata que va a `/pushTokens`. El filtro se
  aplica tanto a la lista visible como al contador del badge.
- Archivos: `utils/notificationAudience.ts` (nuevo, lógica pura),
  `contexts/NotificationsContext.tsx` (consume perfil/config/eventos y filtra),
  `services/pushNotificationService.ts` (el contador acepta un predicado),
  `types/notifications.ts` (campo `audience`). Tests:
  `__tests__/notificationAudience.test.ts` (12 casos). Contrato actualizado:
  `docs/contratos/NOTIFICACIONES_CONTRATO.md` §7.ter.
- Ejecuta la acción **A1** de `docs/planes/PLAN_INTEGRACIONES.md`.

## 2026-07-06 17:00 — Auditoría de integraciones app ↔ panel ↔ cantoral (solo docs en este repo)

- Nuevo `docs/planes/PLAN_INTEGRACIONES.md`: hallazgos de la auditoría, arreglos
  ya aplicados en mcmpanel (id de evento `visitapapa26` en el composer, forma
  canónica de `activities/_meta`, preservación de colas de `/songs`, guardado
  del JSONManager sin pisar ediciones) y acciones pendientes ejecutables una a
  una (A1…E2).
- Docs corregidos: `PANEL_PERFILES.md` (la app deriva `delegationList` de
  `delegations`; catálogos con `visitapapa`/`eventos-pasados`; checklist
  cerrado), `EVENTOS.md` (documenta `activities/_meta` y que la app no lee los
  `_meta` por evento), `SEGURIDAD.md` (⚠️ el panel NO usa Admin SDK: no
  desplegar las reglas hasta darle auth), `NOTIFICACIONES.md` (título máx. 50).
- Sin cambios de código en la app.

## 2026-07-02 12:30 — Fix reproductor flotante de YouTube + audios de Drive en la app

**Vídeos (fix):** el player flotante cargaba `youtube.com/embed/<id>` como
documento principal del WebView y YouTube lo rechaza ("vídeo no disponible",
error 153: el embed exige vivir dentro de un `<iframe>` en una página con
referer válido — por eso en doceacordes funciona y aquí no). Ahora en nativo
se carga un shell HTML mínimo con el embed dentro de un iframe y
`baseUrl: https://www.youtube.com`; en web se mantiene el `<iframe>` directo.
No hace falta tocar el repo del cantoral: valen tanto URLs `watch` como
`embed` (la app ya normalizaba con `toYouTubeEmbedUrl`).

**Audios (nuevo):** los enlaces de Google Drive ya no se abren en el
navegador — suenan en el mismo reproductor flotante usando el endpoint
oficial de embed de Drive (`/file/d/<id>/preview`), con botón secundario
para abrir en el navegador. URLs no reconocidas como Drive siguen cayendo
al navegador.

- `components/song-media/FloatingYouTubePlayer.tsx` →
  `FloatingMediaPlayer.tsx` (soporta `kind: 'youtube' | 'drive'`; sin botón
  de pantalla completa para audio; altura reducida para el player de audio)
- `utils/googleDrive.ts` (nuevo) + `__tests__/googleDrive.test.ts`:
  `extractDriveFileId` / `toDrivePreviewUrl`
- `components/song-media/SongMediaSheet.tsx`: prop `onPlayVideo` →
  `onPlayMedia`; filas de audio reproducen in-app
- `app/screens/SongDetailScreen.tsx`: estado `floatingVideo` → `floatingMedia`

## 2026-06-28 15:45 — Refactor: trocear GruposScreen (parcial, Fase 1.7)

`app/screens/GruposScreen.tsx` pasa de **1100 → 561 líneas** (sale de la lista
de archivos >800). Extraído a una carpeta nueva `components/grupos/`:

- `SearchBar`, `MemberRow`, `GrupoCard`, `SearchHitRow` — los subcomponentes
  (ya recibían `styles` por prop, así que la extracción es directa).
- `gruposStyles.ts` — el `createStyles` + el tipo `GruposStyles`.
- `gruposHelpers.ts` — tipos (`Grupo`/`Data`/`SearchHit`) y helpers puros
  `normalize`/`isMe`, **con test** (`__tests__/gruposHelpers.test.ts`, 7 tests).
  `highlightText` se movió dentro de `SearchHitRow` (su único uso).

Cero cambios de comportamiento. **Parcial a propósito**: el cuerpo del
componente (4 ramas de render, ~511 líneas) NO se ha troceado — requiere
verificación en dispositivo y la posible migración a `SectionList` cambiaría
comportamiento (queda como follow-up en PLAN_CALIDAD §1.7). Gigantes >800:
11 → 10. typecheck/typecheck:tests/lint(0 err)/test(204) ok.

## 2026-06-28 15:10 — Refactor: trocear EvaluationWizard (Fase 1.9)

`components/EvaluationWizard.tsx` pasa de **976 → 360 líneas**, quedando como
pura orquestación (máquina de estados, barra de progreso, top bar y footer).
Piezas extraídas a una carpeta nueva `components/evaluation/`:

- `WelcomePhase.tsx` — pantalla de bienvenida.
- `QuestionInput.tsx` — el control de entrada por tipo de pregunta
  (stars/text/yesno/scale/single/multi).
- `SuccessPhase.tsx` — pantalla de agradecimiento.
- `WizardButton.tsx` — botón principal con micro-animación (usado por el
  wizard y por SuccessPhase).
- `ScaleInput.tsx` — escala numérica (NPS 0..10).
- `wizardStyles.ts` — estilos del armazón (`createWizardStyles(isDark)`).

Cero cambios de comportamiento (mismo JSX/estilos repartidos, callbacks pasados
por props). Se mantiene el export nombrado `EvaluationAnswers` en el mismo path
(lo importan EvaluacionScreen/EvaluacionAppScreen/SurveyScreen). Gigantes >800:
12 → 11. typecheck/typecheck:tests/lint(0 err)/test(197) ok.

## 2026-06-28 14:40 — Refactor: trocear NotificationsBottomSheet (Fase 1.9)

`components/NotificationsBottomSheet.tsx` pasa de **938 → 365 líneas**. Piezas
extraídas a una carpeta nueva `components/notifications/`:

- `NotificationDetail.tsx` — vista "en grande" de una notificación.
- `NotificationListItem.tsx` — tarjeta de la lista (swipe-para-leída, dot, chips
  de destino/acción). La lógica de marcado/navegación sigue en el padre y se le
  pasa por props.
- `notificationDisplay.ts` — helpers puros (`normalizeRoute`, `getRouteLabel`,
  `formatDate`, `ROUTE_LABELS`), **con test** (`__tests__/notificationDisplay.test.ts`,
  14 tests).

El sheet queda como datos + composición. Cero cambios de comportamiento (la
acción del chip de botón se movió a un handler `handleActionButtonPress` con la
misma lógica; se eliminaron dos estilos que ya no se usaban). Solo
`app/(tabs)/index.tsx` consume el sheet y su import no cambia. Tests: 19
ficheros / 197.

## 2026-06-28 14:05 — Refactor: trocear PreviewChannelModal (Fase 1.9)

Descuartizado el más pequeño de los gigantes (PLAN_CALIDAD §1.9):
`components/PreviewChannelModal.tsx` pasa de **847 → 349 líneas**. Las piezas
decorativas animadas del "Laboratorio Alpha" se extraen a una carpeta nueva
`components/preview-channel/`, cada una con sus propios estilos y constantes:

- `AnimatedGradients.tsx` — fondo de gradientes morphing.
- `FloatingParticle.tsx` — emojis flotantes.
- `ConfettiBurst.tsx` — explosión de confeti (variantes explode/puff).
- `GiantLever.tsx` — palanca MUNDANO ↔ ALPHA.
- `LabDecorations.tsx` — título wobble, sparkles y ticker de frases.

El modal queda como composición + contenido + estilos de layout. Cero cambios
de comportamiento (mismo código, estilos repartidos sin solapamiento); solo
`app/_layout.tsx` consumía el modal y su import no cambia. Gigantes >800
líneas: 13 → 12. typecheck/typecheck:tests/lint(0 err)/test(183) en verde.

## 2026-06-28 14:00 — Cantoral: pantalla amable para canciones con error de sintaxis

Antes, cuando una canción tenía un error de sintaxis en su ChordPro y no se
podía parsear, el visor mostraba un texto plano feo (`❌ Error preparando la
canción.`) en Times New Roman. Ahora:

- Se pinta una **pantalla de error con estilo** (centrada, emoji, colores de
  marca y modo oscuro) que dice _"Ay, mecachis · Hay un error procesando esta
  canción"_ y, en pequeñito, _"Hemos avisado a la gente maja que mantiene el
  cantoral para arreglarlo"_.
- Se muestra la **línea (y columna) del error** y se **pega el texto de la
  línea problemática** para localizarlo de un vistazo.
- El fallo se **reporta a Firebase** en la cola `songs/fallitos` (filename,
  categoría, título, mensaje, línea/columna, texto de la línea, plataforma y
  timestamp), una sola vez por canción+posición, para que quien mantiene el
  cantoral lo pueda arreglar.
- Archivos: `hooks/useSongProcessor.ts` (captura del error con
  línea/columna + `buildErrorHtml`, nuevo `songError` en el retorno),
  `app/screens/SongDetailScreen.tsx` (escritura a `songs/fallitos`).

## 2026-06-28 13:15 — Tests: useSongProcessor + Modo Coro (Fase 5)

Cobertura de dos piezas que estaban sin tests (PLAN_CALIDAD §5.1 y §5.2):

- **`__tests__/useSongProcessor.test.ts`** (17 tests): el núcleo del cantoral.
  Vía `renderHook`, comprueba el HTML generado — badges de tono/cejilla/
  transpose, notación EN/ES (`Notation = 'EN' | 'ES'`), clases del `<body>`
  (acordes ocultos, tema oscuro), cabecera de modo presentación y `styleState`.
  Se exporta `UseSongProcessorParams` para poder tipar el test.
- **`__tests__/choirSessionService.test.ts`** (16 tests): Modo Coro
  (maestro/oyentes). Validación de código, forma del payload + expiración a 2
  semanas, limpieza de `undefined` antes de escribir en RTDB, publicaciones del
  maestro, y traspaso de sesión entre códigos con sus casos de error.
- Ampliado `__mocks__/firebase.ts` con `set/update/remove/onValue/off`.

Total: 16→18 ficheros de test, 150→183 tests. Sin cambios de comportamiento.

## 2026-06-28 12:30 — Calidad: guardarraíles ESLint + typecheck de tests en CI

Remate de la Fase 0 de `docs/planes/PLAN_CALIDAD.md` (los planes estaban
desfasados: el logger central, la migración de `console.*` a 0, el CI, husky y
lint-staged ya estaban hechos). Cambios de esta pasada:

- **ESLint** (`eslint.config.js`): `no-console` sube de `warn` a `error` (la
  migración al logger está completa, 0 `console.*` en el código); añadido
  `max-lines: ['warn', { max: 400 }]` para señalar archivos grandes sin
  bloquear los legacy en CI (33 avisos, todos en gigantes ya conocidos).
- **Typecheck de tests** (Fase 4.2): nuevo `tsconfig.test.json` (extiende el
  base + incluye `__tests__`), script `npm run typecheck:tests`, y añadido como
  paso del workflow `ci.yml`. Antes los tests no se typecheckeaban.
- **Docs al día**: regla anti-gigantes (≤400 líneas archivo nuevo, extraer si
  > 600. y nota del logger en `CLAUDE.md`; conteo de tests corregido (16/150);
  >      Fase 0 y 4.2 marcadas en `PLAN_CALIDAD.md`.

Sin cambios de comportamiento de la app (solo tooling/docs). Pendiente de la
Fase 0: activar `no-explicit-any: warn` cuando se limpien los 66 `: any`
(Fase 4.1), porque con `lint-staged --max-warnings=0` bloquearía commits que
toquen esos archivos.

## 2026-06-22 15:10 — Fix: Playlist "Orden ajustado" tapada por el header (iOS)

En iOS el header de la pantalla es transparente y las `FlatList` lo compensan
con `contentInsetAdjustmentBehavior="automatic"`, pero la `ReorderableList`
(modo «Orden ajustado», drag & drop) no respeta ese inset: su contenido
arrancaba bajo el header y al arrastrar la primera canción quedaba tapada.

- Se le da a la `ReorderableList` un `paddingTop` explícito igual a la altura
  del header (`useHeaderHeight`, solo iOS) y `contentInsetAdjustmentBehavior="never"`.
- No se toca el header ni las demás vistas (categoría / web siguen igual).
- Archivo: `app/screens/SelectedSongsScreen.tsx`.

## 2026-06-22 14:45 — Accesibilidad: cobertura de pantallas pendientes

Se añaden `accessibilityLabel`/`accessibilityRole` (y algún `accessibilityHint`)
en las pantallas/componentes que faltaban (OTA):

- Fotos: `AlbumCard` (label con título + lugar/fecha) y botón «Cargar Más» de
  `AlbumListScreen`.
- `MasHomeScreen`: tarjetas de navegación + enlace de feedback.
- `MaterialesScreen` y `ComidaScreen`: tarjetas de actividad/opción.
- `EventItem`: botones «Materiales» y «Ver en Maps».
- (Horario es de solo lectura, sin elementos interactivos.)

Pendiente: validación en dispositivo con VoiceOver/TalkBack.

## 2026-06-22 14:30 — Carismochito: onboarding, salir con confirmación

Ajustes de comportamiento del Modo Carismochito (OTA). Ver
`docs/planes/PLAN_CARISMOCHITO.md` §1 y §2.

- **Onboarding/explicación**: tras la cuenta atrás de activación (primera vez)
  se abre un modal de bienvenida que adelanta lo que vendrá (encontrar a
  Carismochito por la app, «próximamente coleccionarlos…») sin destriparlo.
  Persistido en `@carismochito_onboarding_seen`; reabrible desde el badge.
- **El badge ya no desactiva**: al tocarlo abre la explicación (antes salía
  del modo, poco intuitivo).
- **Salir con confirmación + más agitado**: para salir hay que dar un par de
  sacudidas fuertes (sin el semáforo de carga), que abren un diálogo
  «¿Salir del Modo Carismochito?». Sustituye al desactivado inmediato.
- Archivos: `contexts/CarismochitoContext.tsx`,
  `components/CarismochitoOverlay.tsx`, nuevo `components/CarismochitoDialogs.tsx`.

## 2026-06-22 13:45 — Menú contextual en la Playlist (web)

Modernización: `useContextMenu` también en la pantalla de Playlist
(`SelectedSongsScreen`).

- **Clic derecho en web** sobre una canción abre un `ContextMenuSheet` con
  acciones «Subir» / «Bajar» / «Quitar de la lista».
- Se limita a web a propósito: en nativo el long-press ya inicia el
  arrastre (drag & drop) de `react-native-reorderable-list`, así que un menú
  por long-press chocaría con el gesto. En nativo siguen disponibles drag,
  swipe-para-quitar y los botones ↑/↓.
- Archivos: `app/screens/SelectedSongsScreen.tsx`,
  `components/playlist/PlaylistRow.tsx`.

## 2026-06-22 13:30 — Menú contextual y borrado en Notificaciones

Modernización: se extiende `useContextMenu` a la pantalla de Notificaciones
(toda OTA).

- **Long-press / clic derecho** sobre una notificación abre un `ContextMenuSheet`
  con acciones «Marcar como leída» (si no leída) y «Eliminar».
- **Borrado de notificaciones**: nuevas funciones `dismissNotification` y
  `getDismissedNotificationKeys` en `pushNotificationService`. Las eliminadas se
  quitan del historial local y se registran (id + clave de contenido) como
  descartadas para que su equivalente de Firebase no reaparezca.
- Se extrae la fila a un componente `NotificationRow` (necesario para usar el
  hook por fila respetando las reglas de hooks).
- **Test nuevo**: `__tests__/dismissNotification.test.ts`.
- Archivos: `app/notifications.tsx`, `services/pushNotificationService.ts`,
  `__tests__/dismissNotification.test.ts`.

## 2026-06-22 13:00 — Logger centralizado y endurecimiento del lint

Tanda de calidad de código (toda OTA, sin código nativo).

- **Nuevo `utils/logger.ts`**: logger centralizado con niveles
  (`debug`/`info`/`log`/`warn`/`error`). En producción silencia
  `debug`/`info`/`log` y mantiene `warn`/`error`. Punto único de enganche para
  crash reporting vía `setReporter` (listo para Sentry, ver MEJORAS.md §8.1).
- **Migrados los ~119 `console.*`** de la base de código (45 ficheros de
  `app/`, `components/`, `hooks/`, `utils/`, `contexts/`, `services/`,
  `notifications/`) a `logger.*`.
- **ESLint más estricto**: `prettier/prettier` pasa de `warn` a `error` y se
  añade `no-console: warn` (excepto en `utils/logger.ts`).
- **Test nuevo**: `__tests__/logger.test.ts` (gating por entorno + reporter).
- Archivos: `utils/logger.ts`, `eslint.config.js`, `__tests__/logger.test.ts`
  y los 45 ficheros migrados.

## 2026-06-21 22:30 — UI nativa: headers, cápsulas glass y campos unificados

Pasada de unificación visual hacia componentes nativos/coherentes (toda OTA,
sin código nativo). Ver `docs/planes/PLAN_UI_NATIVA.md`.

- **Headers nativos**: Contigo (Oración, Evangelio, Favoritos, Revisión con su
  navegador de fechas como título, índice) pasan de "floating header" custom a
  header nativo de `native-stack`; back nativo (icono solo) con el efecto liquid
  glass de iOS 26.
- **Headers transparentes** (como el cantoral) en Calendario y Eventos Pasados
  (stack de "Más"): de barra opaca a transparente + glass del sistema en iOS.
- **Cantoral base** (`CategoriesScreen`): botones "sugerir"/"buscar" como bar
  items nativos. **Búsqueda nativa** (`headerSearchBarOptions`) en TODAS las
  categorías. **Calendario** envuelto en stack para tener header nativo.
- **Canción**: header nativo transparente heredado del stack + **letra a
  pantalla completa** (sin tarjeta, `SongDisplay` con `fullBleed`/`topInset`)
  para que la letra scrollee bajo el header. FAB con icono `+`→X correcto.
- **Componentes nuevos** (Fase 2): `GlassActionGroup` (cápsula glass segmentada,
  usada en Inicio), `AppIconButton` y `AppTextField` (input unificado; migrado
  SuggestSongModal).
- **EventHome**: campana de suscripción siempre en el hero (consistente entre
  Jubileo y Visita Papa); auto-suscripción opt-out al entrar.
- **Eventos**: back solo icono (sin "Atrás") y sin cápsula doble.
- **BottomSheet**: con teclado abierto, capa la altura y deja scrollear el
  contenido (antes empujaba la hoja fuera de pantalla).
- **LiturgicalBadge**: pill propio legible en oscuro; "Tiempo Ordinario" sin
  color.

## 2026-06-21 19:30 — iPad: layouts que aprovechan el ancho (OTA-safe)

Pasada de diseño para iPad (portrait y landscape). **Todo es JS puro
(OTA-safe).** Falta habilitar el landscape a nivel nativo (ver nota al final).

- **`PageContainer` ahora también limita el ancho en nativo**, no solo en web.
  Antes era no-op en iPad, así que en horizontal las 9 pantallas que lo usan
  (MasHome, Materiales, Profundiza, Reflexiones, Horario, Grupos, Contactos,
  Visitas, Apps) se estiraban de lado a lado. Ahora se centran en una columna
  legible (máx. 960). En móvil no cambia nada (su ancho está por debajo del
  límite). (`components/ui/PageContainer.tsx`)
- **`MasHomeScreen`: grid de 2 columnas en iPad** (portrait y landscape). Antes
  el grid solo se activaba en **web** (`isWeb && isMd`); en iPad nativo se veía
  una única columna estirada. El ancho de tarjeta usaba `calc()` (solo-web);
  ahora usa porcentaje, válido en nativo. (`app/screens/MasHomeScreen.tsx`)
- **`Calendario`: dos paneles en iPad landscape.** El mes va a la izquierda y los
  eventos del día seleccionado a la derecha (máx. 1000, centrado). En iPad
  portrait es una sola columna centrada (máx. 760) y en móvil, ancho completo
  (sin cambios). El switcher Mes/Agenda deja de estirarse en ancho.
  (`app/(tabs)/calendario.tsx`)
- **Home: accesos rápidos centrados en ancho.** En iPad el grid de accesos
  rápidos se agrupa centrado y envuelve en varias filas, en vez de separarse a
  los extremos. Móvil sin cambios. (`app/(tabs)/index.tsx`)
- **Fotos: 3 columnas en iPad landscape** (≥1024, incluye iPad 9 a 1080). En
  portrait/medianas siguen 2; en móvil, 1. (`app/(tabs)/fotos.tsx`)
- Ya estaban bien para tablet y no se han tocado: Cantoral
  (`CategoriesScreen`/`SongList`/`SelectedSongs`, grid por `useResponsiveLayout`)
  y el hub de eventos (`EventHomeScreen`, 3 col + ancho computado).
- **Pendiente (build de tienda):** habilitar el landscape de iPad a nivel nativo
  añadiendo `UISupportedInterfaceOrientations~ipad` en `ios.infoPlist` (iPhone
  seguiría en portrait). Es cambio nativo → no OTA; se hará en la próxima release
  de tienda. Hasta entonces estos layouts solo se ven en horizontal si el build
  instalado ya permite rotar.

## 2026-06-21 14:00 — Cantoral: búsqueda nativa en todas las categorías

- La búsqueda dentro de una categoría (`SongListScreen`) ahora usa la **barra de
  búsqueda nativa** de iOS/Android (`headerSearchBarOptions`), igual que el
  buscador general, en vez del input/toggle custom. En web se mantiene el input
  propio (native-stack no soporta la barra nativa en web).
- Badge litúrgico: "Tiempo Ordinario" se muestra sin color de fondo (solo texto
  legible en claro/oscuro). (cosmético)

## 2026-06-19 13:00 — Suscripción opt-in a notificaciones por evento

- **Nuevo**: el usuario puede **suscribirse a avisos de un evento concreto**
  (Jubileo, encuentros, retiros…) en lugar de que las notificaciones de evento
  lleguen a todos. Modelo **opt-in + auto-sugerir**: nadie recibe avisos hasta
  pulsar "Avisarme"; al abrir un evento por primera vez se ofrece suscribirse
  (una sola vez por evento).
- Cada suscripción añade el topic **`event-<eventId>`** al array `topics` de
  `/pushTokens/{id}`, que el MCM Panel usa para segmentar el envío. El cambio se
  escribe en Firebase al instante (no espera al heartbeat de 5 min).
- La segmentación por **perfil** (familia/monitor/miembro) y **delegación** ya
  estaba lista en el cliente vía `topics`/`profileType`/`delegationId`; lo que
  faltaba (filtrar al enviar) es trabajo del Panel. Aquí solo se añade la capa
  de eventos.
- **UI**: campana de suscripción en el hero de `EventHomeScreen` + tarjeta de
  auto-sugerencia.
- **Archivos**: `contexts/EventSubscriptionsContext.tsx` (nuevo),
  `app/screens/EventHomeScreen.tsx`, `notifications/usePushNotifications.ts`
  (merge de topics + escritura inmediata), `app/_layout.tsx` (provider).
- Contrato del Panel: ver §7.bis en
  `docs/contratos/NOTIFICACIONES_CONTRATO.md`.
- Todo JS puro → **compatible OTA** (sin build nativo).

## 2026-06-18 17:30 — Playlist: QR unificado, contador correcto y tono transportado real

- **Bug grave en el tono transportado**: `transposeKey` **siempre devolvía el
  tono original** sin transponer. Miraba `lines[0]` del ChordPro parseado, que
  es la línea de la directiva `{key:}` (el acorde queda en `lines[1]`), así que
  nunca encontraba el `ChordLyricsPair`. Resultado: una canción en La subida +5
  mostraba "La̶ → La +5" en vez de "La̶ Re". Ahora recorre todas las líneas
  hasta dar con el acorde. Además se normalizan las claves que llegan en
  mayúsculas ("Am" → "AM", "Bb" → "BB"), formas que ChordSheetJS no entendía y
  que rompían menores y bemoles. Afecta también al **PDF exportado** y al
  **texto de WhatsApp**, que usaban la misma función. (`utils/transposeKey.ts`,
  nuevo `__tests__/transposeKey.test.ts`).
- **Presentación del tono transportado**: ahora se muestra `La̶ Re (+5)` —tono
  destino prominente y el transporte pequeño entre paréntesis— en lugar de
  `La̶ → Re +5`. (`components/playlist/PlaylistRow.tsx`,
  `components/SongListItem.tsx`).
- **QR de la playlist unificado**: antes había dos opciones separadas ("Ver QR
  offline" y "Ver QR de la playlist"). Ahora es **un único botón** "Compartir QR
  de la playlist" que abre el modal con **dos pestañas** (con código / sin
  conexión). Si la playlist aún no está subida, la pestaña "con código" invita a
  subirla. (`app/screens/SelectedSongsScreen.tsx`,
  `components/playlist/ShareQrModal.tsx`).
- **Contador de canciones**: mostraba `selectedSongs.length`, pero la lista
  filtra canciones que no estén en el catálogo cargado → descuadres (p. ej. "13"
  con 12 filas). Ahora cuenta las realmente visibles (`flatSelectedSongs`), con
  fallback al total mientras carga el catálogo. Además `normalizeOrder` **elimina
  duplicados** por `filename` al importar/descargar, que inflaban el contador y
  rompían las keys de la lista. (`app/screens/SelectedSongsScreen.tsx`,
  `contexts/SelectedSongsContext.tsx`).
- **OTA-safe** (solo JS).

## 2026-06-13 — Fix: la selección de calendarios se perdía al reabrir la app

- **Bug**: la visibilidad de calendarios se guardaba como array **por índice** (`boolean[]`) y se reconciliaba contra el `fallbackConfigs` (1 solo calendario) durante el instante en que Firebase aún cargaba. Eso truncaba el array guardado a longitud 1, lo persistía, y al llegar los datos reales rellenaba con los defaults — perdiendo la selección del usuario.
- **Fix**: la selección ahora se persiste **por ID de calendario** (`{ [id]: boolean }`) en AsyncStorage. Sobrevive a reordenamientos, altas/bajas de calendarios y al fallback transitorio. Migración one-shot del formato antiguo por índice. Archivo: `hooks/useCalendarConfigs.ts`.

## 2026-06-13 — Fix de ubicaciones y descripciones en detalle de evento

- **Ubicaciones del calendario**: el parser ICS ahora desescapa `\,`, `\;` y `\\` en el campo `LOCATION` (antes salía "Plaza de la M Molas\, 1 Madrid\, España" con las barras visibles). Archivo: `hooks/useCalendarEvents.ts`.
- **Descripciones con HTML**: las descripciones de Google Calendar pueden llegar como HTML (`<br>`, `<b>`, `&amp;`, …). El bottom sheet ahora normaliza el HTML a texto plano con saltos de línea, runs en negrita y entidades decodificadas, en lugar de mostrar las etiquetas en crudo. Archivo: `components/EventDetailsBottomSheet.tsx`.

## 2026-06-11 — Sección MCM Panel en Más (solo administradores Firebase)

- **Nueva pantalla `McmPanelScreen`**: WebView que abre `mcmpanel.vercel.app`, notch violeta oscuro (`#4C1D95`) para distinguirlo visualmente del resto de pantallas.
- **Nuevo hook `useAdminStatus`**: lee `users/{uid}/isAdmin` de Firebase RTDB en tiempo real. Devuelve `true` solo si el usuario está autenticado Y tiene ese campo a `true` en la base de datos. Completamente independiente del `isAdmin` local de `SettingsContext` (ese es para editar arreglos del cantoral).
- **`MasHomeScreen`**: añade la tarjeta "MCM Panel" (violeta, icono `tune`, emoji 🎛️) al final de la lista. Solo aparece cuando `useAdminStatus().isAdmin === true` — nunca visible a usuarios no conectados o sin el flag en Firebase.
- **`mas.tsx`**: añadida ruta `McmPanel` al stack de navegación.
- Archivos: `hooks/useAdminStatus.ts` (nuevo), `app/screens/McmPanelScreen.tsx` (nuevo), `app/(tabs)/mas.tsx`, `app/screens/MasHomeScreen.tsx`

---

## 2026-06-10 — Revisión de diseño/modo oscuro + fixes de robustez

- **`useFirebaseData` tolera caché corrupta**: antes, un `JSON.parse` fallido del
  caché local abortaba también el fetch remoto (pantalla vacía permanente hasta
  borrar datos). Ahora se descarta la entrada corrupta y se continúa con la
  descarga completa. (`hooks/useFirebaseData.ts`)
- **Fix memory leak en `HorarioScreen`**: la animación del último día (fade
  recursivo vía `setTimeout` + shake inicial) seguía ejecutándose para siempre
  tras salir de la pantalla; ahora se cancelan todos los timers en el cleanup.
- **Splash de bienvenida respeta el modo oscuro**: el contenedor de la animación
  inicial tenía fondo blanco fijo y provocaba un flash blanco al abrir la app en
  oscuro. (`app/_layout.tsx`)
- **Fix error de tipos en `SocialLoginSection`**: guard `Platform.OS !== 'android'`
  redundante (Android ya hace early-return antes) que hacía fallar `tsc --noEmit`.
- Lint a cero: corregidos los 2 errores de `react/no-unescaped-entities` en
  `contigo/revision.tsx` y los avisos de Prettier pendientes (`--fix`).
- **OTA-safe** (solo JS).

---

## 2026-06-09 — Encuestas: banners automáticos + identidad real (auth)

- **Banners automáticos** de encuestas genéricas sin depender de push. La app lee
  un índice ligero `surveys/_index/data` (solo metadatos, no toda la colección) y
  pinta banners en la **Home** (`home-banner`), el **hub del evento**
  (`event-banner`) y **Ajustes** (`app-settings`), filtrando por `audience`, estado
  abierto/cerrado y "ya respondida". Nuevos: `hooks/useActiveSurveys.ts`,
  `components/SurveyBanner.tsx`, helpers `SurveyIndexEntry`/`normalizeSurveyIndex`/
  `filterActiveSurveys` en `constants/surveys.ts`.
- **Identidad real**: cuando el usuario tiene sesión (Google/Apple), las respuestas
  incluyen `userId` (uid) y se escribe un marcador
  `users/<uid>/surveysAnswered/<scope>` para **deduplicar entre dispositivos** (la
  misma persona no responde dos veces). Encuestas anónimas no guardan identidad.
  Nuevo `utils/surveyIdentity.ts`; integrado en las tres pantallas. Sin cambios de
  reglas (la regla `users/$uid` ya cubre el marcador).
- Integración en `app/(tabs)/index.tsx`, `app/screens/EventHomeScreen.tsx`,
  `components/SettingsBottomSheet.tsx`. Seeds: `surveys.json` ahora incluye
  `_index`. Tests ampliados (`__tests__/surveys.test.ts`). Docs actualizadas
  (`ENCUESTAS.md`, `ENCUESTAS_CONTRATO.md`, `PROMPT_MCMPANEL_ENCUESTAS.md`).
- **OTA-safe** (solo JS).

---

## 2026-06-09 — Sistema de encuestas: config desde Firebase + tipos nuevos + encuestas genéricas

- **Config de encuestas/evaluaciones desde Firebase** (con fallback a código). La
  app vuelve a leer preguntas, título y estado (abierto/cerrado) de Firebase, así
  el panel crea/edita encuestas y las abre/cierra **sin OTA**. Antes (commit
  `2c6db4c`) estaba solo en código.
  - Evaluación de evento: `activities/<evento>/evaluacion/data`.
  - Evaluación de la app: nuevo nodo `app/evaluationConfig/data` (separado de las
    respuestas en `app/evaluations`).
- **Nuevos tipos de pregunta** en el wizard: `scale` (escala/NPS), `single`
  (opción única/radio), `multi` (opción múltiple/checkbox), además de
  `stars`/`text`/`yesno`. Respuesta de `multi` es `string[]`.
- **Encuestas genéricas** `/surveys/<id>`: nueva pantalla `SurveyScreen` + ruta
  raíz `app/encuesta/[id].tsx` (deep link/push `/encuesta/<id>`). Soportan
  audiencia por perfil (`matchesAudience`), ventana de apertura (`status` +
  `opensAt`/`closesAt`), modo anónimo y textos de cierre/agradecimiento.
- **Estado y helpers** en `constants/evaluation.ts` (`status`, `isEvaluationOpen`,
  `mergeEvaluationConfig`, campos `thanksTitle`/`thanksBody`/`closedTitle`/…) y
  modelo genérico en `constants/surveys.ts`.
- **Reglas RTDB**: `surveys` (lectura pública, escritura solo en
  `respuestas/<deviceId>` + `updatedAt`) y `app/evaluationConfig` (lectura).
- **Seeds**: `firebase-seed/{app-evaluation-config,surveys}.json`. **Tests**:
  `__tests__/surveys.test.ts`.
- Archivos: `constants/evaluation.ts`, `constants/surveys.ts`,
  `components/EvaluationWizard.tsx`, `app/screens/{EvaluacionScreen,EvaluacionAppScreen,SurveyScreen}.tsx`,
  `app/encuesta/[id].tsx`, `app/_layout.tsx`, `app/(tabs)/index.tsx`,
  `database.rules.json`.
- Docs: `ENCUESTAS.md`, `ENCUESTAS_CONTRATO.md`, `PROMPT_MCMPANEL_ENCUESTAS.md`
  (raíz del monorepo); actualizado `EVENTOS.md`.
- **OTA-safe** (solo JS, sin dependencias nativas).

---

## 2026-06-09 — Playlist: drag & drop para reordenar + "Orden ajustado" por defecto

- La pantalla de playlist abre ahora **por defecto en "Orden ajustado"** (antes
  "Por categoría"); el toggle entre vistas sigue disponible.
- **Drag & drop** en nativo: long-press sobre una fila inicia el arrastre para
  reordenar (`ReorderableList`); al soltar se llama a `moveSong` del contexto
  (renumera `order` y persiste). Las flechas ↑/↓ se mantienen como alternativa
  y son el único método en web (la lista reordenable usa gestos nativos).
- **Nueva dependencia** `react-native-reorderable-list` (JS puro sobre
  `react-native-reanimated` + `react-native-gesture-handler`, ya presentes) →
  **compatible con OTA**, no requiere build.
- Cambios: `app/screens/SelectedSongsScreen.tsx` (lista reordenable +
  `DraggableManualRow`), `components/playlist/PlaylistRow.tsx` (prop
  `onLongPress`).

---

## 2026-06-09 — Playlist: QR para compartir/coro + contraseña al sobrescribir en la nube

- **QR de compartir**: al subir una playlist o iniciar un coro, el diálogo de
  éxito es ahora un modal con **QR del enlace universal**
  (`https://mcm.expo.app/playlist?p=XXXX` / `/coro?c=XXXX`), el código en
  grande y botones de copiar. Escaneado con la cámara del móvil abre la app
  directamente (deep links ya existentes). También hay "Ver QR" en el menú de
  acciones (sección nube si hay código subido; sección coro si hay sesión).
  Nuevo `components/playlist/ShareQrModal.tsx`.
- **Nueva dependencia** `react-native-qrcode-svg` (JS puro sobre
  `react-native-svg`, ya presente) → **compatible con OTA**, no requiere build.
- **Contraseña al sobrescribir**: subir a un código que ya existe en la nube
  pide la contraseña ("coco") antes de machacar el contenido — cubre el caso
  de re-subir una playlist descargada de otro dispositivo. Nuevo
  `components/playlist/PasswordPromptModal.tsx` (genérico).
- **Fix**: el nombre de la playlist nunca llegaba a Firebase al subirla — el
  wrapper de `onSubmit` en `SelectedSongsScreen` descartaba el `name` que
  emite `CodeInputModal`.

---

## 2026-06-09 — Menú de acciones de la playlist reorganizado por secciones

- El bottom-sheet de acciones de la playlist (`PlaylistActionsBottomSheet`)
  pasa de una lista plana (~12 items con separadores sueltos) a **secciones con
  cabecera**: Exportar y compartir · Playlist en la nube · Archivo · Modo coro ·
  zona de peligro (Vaciar) al final. API del componente: prop `sections`
  (`PlaylistActionSection[]`) en lugar de `actions`.
- Etiquetas más cortas al apoyarse en la cabecera de sección ("Subir playlist
  (compartir código)", "Exportar archivo (.mcm)"…).

---

## 2026-06-09 — Export PDF de playlists: toggles arreglados, márgenes iOS, fecha editable y pie de página

- **Fix: los toggles del modal de export ("Una canción por página" y "Mostrar
  acordes") no se veían** — el `Switch` de heroui-native se pintaba invisible
  dentro del Modal RN. Sustituidos por un toggle propio (track+thumb con
  `StyleSheet`, tamaño y colores explícitos, accesible y con háptica `h.toggle`).
  `components/playlist/ExportPdfModal.tsx`.
- **Fix márgenes en iOS**: el motor de impresión de iOS ignora el `margin` de
  `@page`; ahora `printToFileAsync` recibe tamaño A4 (595×842 pt) y `margins`
  nativos (51/45 pt ≈ 18/16 mm) — opción que expo-print solo aplica en iOS;
  Android sigue usando el `@page` del HTML. `app/screens/SelectedSongsScreen.tsx`.
- **Fecha de portada editable**: nuevo campo "Fecha en la portada" en el modal
  (texto libre, prefijado con hoy; vacío = no imprimir fecha). `printedDate`
  viaja por `PdfExportConfig` → `buildPlaylistPdfHtml`.
- **Pie de página**: nombre de la playlist (abajo-izda) y "Página N"
  (abajo-dcha) vía margin boxes de `@page`, sin pie en la portada. Soportado en
  web (Chrome ≥131) y WebView de Android; **pendiente validar en iOS** (WebKit
  no soporta margin boxes — probablemente no salga ahí). El "1 de 3" por
  canción multipágina no es viable con CSS de impresión; queda anotado en
  TODO.md. `utils/playlistPdfHtml.ts`.
- Tests nuevos: `__tests__/playlistPdfHtml.test.ts` (fecha y pie). Jest ahora
  transforma `chordsheetjs` y mockea `jspdf`/`html2canvas` igual que Metro
  (`jest.config.js`).

---

## 2026-06-09 — Reglas de seguridad de Firebase RTDB + despliegue automático

- Reescritas las reglas de la Realtime Database (`mcm-app/database.rules.json`)
  con cobertura completa de todos los nodos que usa la app, **separadas por
  sección y comentadas** para poder activar/desactivar partes sin romper el
  resto. Política: denegado por defecto, lectura pública solo del contenido
  público, escritura pública solo en los nodos concretos (reportes, reflexiones,
  `pushTokens`, evaluaciones, wordle, playlists/coros), `/users/$uid` solo para
  el dueño autenticado, y `notifications` solo-lectura (lo escribe el Admin SDK).
- `firebase.json` ahora incluye la clave `database` → las reglas se despliegan
  con `firebase deploy --only database`. (Antes el fichero de reglas no se
  desplegaba.)
- Nuevo workflow `.github/workflows/deploy-firebase-rules.yml`: despliega las
  reglas al mergear a `production` (solo si cambiaron), usando el secret
  `FIREBASE_SERVICE_ACCOUNT_MCMAPP`. Inerte hasta configurar el secret.
- Nueva documentación `SEGURIDAD.md` (raíz): mapa de paths, riesgos (el panel
  secreto `coco` es el punto débil), cómo desplegar y qué falta (App Check,
  migrar admin a Auth, backups…).
- Eliminado `database.rules.proposed.json` (borrador superseded; además dejaba
  `songs/data` solo-lectura, lo que habría roto el panel de edición).

---

## 2026-06-08 — Notificaciones: descripción extendida (`bodyLong`)

- Nuevo campo opcional **`bodyLong`** en las notificaciones: descripción larga que se
  muestra en el **modal de detalle** (scrollable, respeta saltos de línea). La
  **tarjeta** sigue usando el `body` corto. El detalle muestra `bodyLong` si existe;
  si no, cae a `body` (fallback).
- La deduplicación de la lista ahora **fusiona** `bodyLong` entre la copia local (push)
  y la de Firebase, de modo que el texto largo aparece aunque solo venga por uno de los
  dos orígenes (p. ej. si el panel lo manda solo a Firebase para no inflar el payload).
- Tipos: campo `bodyLong?` en `NotificationData` y `ReceivedNotification`.
- Archivos: `types/notifications.ts`, `app/notifications.tsx`,
  `notifications/usePushNotifications.ts`. Compatible con OTA (JS puro). El MCM Panel
  debe enviar `data.bodyLong` — ver `NOTIFICACIONES_CONTRATO.md` §3.bis.

## 2026-06-08 — Notificaciones: descripción extendida (`bodyLong`)

- Nuevo campo opcional **`bodyLong`** en las notificaciones: descripción larga que se
  muestra en el **modal de detalle** (scrollable, respeta saltos de línea). La
  **tarjeta** sigue usando el `body` corto. El detalle muestra `bodyLong` si existe;
  si no, cae a `body` (fallback).
- La deduplicación de la lista ahora **fusiona** `bodyLong` entre la copia local (push)
  y la de Firebase, de modo que el texto largo aparece aunque solo venga por uno de los
  dos orígenes (p. ej. si el panel lo manda solo a Firebase para no inflar el payload).
- Tipos: campo `bodyLong?` en `NotificationData` y `ReceivedNotification`.
- Archivos: `types/notifications.ts`, `app/notifications.tsx`,
  `notifications/usePushNotifications.ts`. Compatible con OTA (JS puro). El MCM Panel
  debe enviar `data.bodyLong` — ver `NOTIFICACIONES_CONTRATO.md` §3.bis.

---

## 2026-06-07 — Evaluación: wizard tipo onboarding + ajustes de ubicación

- **Evalúa la actividad → wizard animado** (`EvaluationWizard`): una fase por
  pregunta, barra de progreso, transiciones (Reanimated, sin nuevas deps),
  bienvenida y pantalla final de agradecimiento con animación. Sustituye al
  formulario de scroll. La pantalla `Evaluacion` pasa a `headerShown: false`.
- **Preguntas en código** (`DEFAULT_EVENT_EVALUATION`): General, Organización
  MCM, Organización Visita del Papa, Convivencia, Más gustado, Mejorar,
  Comentarios. Respuestas a Firebase (`<evento>/evaluacion/respuestas`).
- **CTA "Evalúa la actividad" en la Home** encendido por código
  (`evaluationOpen`), sin depender de Firebase.
- **Evalúa la app → Ajustes**: deja de estar en el hub del evento y en la Home;
  se abre desde el panel de Ajustes como pantalla raíz (`app/evaluacion-app.tsx`).

---

## 2026-06-07 — Sección de Evaluación (evento + app)

- **Nueva sección "Evalúa"**: dos pantallas nuevas para recoger feedback al
  terminar un evento:
  - **Evalúa la actividad** (`EvaluacionScreen`): valoración por estrellas +
    preguntas abiertas (lo que más gustó, palabras del Papa, momento
    inolvidable, mejoras…). Las preguntas se leen de Firebase
    (`activities/<evento>/evaluacion/data`) con _fallback_ en código; las
    respuestas se escriben en `activities/<evento>/evaluacion/respuestas`.
  - **Evalúa la app** (`EvaluacionAppScreen`): valoración de la app + errores,
    utilidad e ideas. Respuestas en `app/evaluations`.
- **Banner en la Home** "Evalúa la actividad": aparece cuando el panel enciende
  `evaluationOpen` en el nodo de evaluación del evento activo y el usuario aún
  no ha evaluado (flag local en AsyncStorage). Mismo gating de perfil que el
  banner de evento.
- **Tarjetas en el hub del evento** (Visita Papa): "Evalúa la actividad" (⭐) y
  "Evalúa la app" (📝).
- **Anti-duplicado**: tras enviar, se guarda `evaluacion_done_<scope>` en
  AsyncStorage; el formulario muestra un estado de agradecimiento con opción a
  reenviar y el banner se oculta.
- **Seed Firebase**: `firebase-seed/evaluacion.json` listo para importar en
  `activities/visitapapa26/evaluacion` (incluye `evaluationOpen` y preguntas).
- Componentes nuevos: `components/StarRating.tsx`, `components/EvaluationForm.tsx`.
  Config/tipos en `constants/evaluation.ts`. Deep-link al stack de evento vía
  `utils/eventNavigation.ts`. Archivos tocados: `constants/events.ts`,
  `app/screens/eventStackScreens.tsx`, `app/(tabs)/visitapapa.tsx`,
  `app/(tabs)/index.tsx`.

---

## 2026-06-06 — Notificaciones: varios botones de acción (hasta 3)

- **Nuevo**: opción "Ver QR offline" en el menú de la playlist (Seleccionadas). Genera un QR con la playlist **entera embebida** en un deep link `mcmapp://playlist?d=<payload>`. Un dispositivo con la app instalada y el cantoral cacheado puede escanearlo con la cámara normal y abrir la playlist **sin conexión a internet** (no descarga nada de Firebase, a diferencia del QR "en la nube" con código de 4 dígitos).
- **Codificación compacta**: cada canción se codifica como categoría (1 letra, alineada con `songUtils`) + número de canción + tono (`t±n` semitonos) y cejilla (`cN`) opcionales; el orden se deduce de la posición. Respaldo "crudo" por `filename` para canciones sin categoría/número conocidos. Así el QR es pequeño aunque haya muchas canciones. El receptor resuelve categoría+número → `filename` contra su catálogo cacheado; las canciones que no tenga se omiten avisando al usuario.
- **Toggle online/offline** dentro del `ShareQrModal`: si hay también código en la nube, se puede alternar entre los dos QR.
- Archivos: `utils/offlinePlaylist.ts` (nuevo, + test), `utils/pendingCloudPlaylist.ts`, `app/playlist.tsx`, `app/screens/CategoriesScreen.tsx`, `app/screens/SelectedSongsScreen.tsx`, `components/playlist/ShareQrModal.tsx`. Sin dependencias nuevas ni código nativo (OTA normal).

## 2026-06-06 — Notificaciones: varios botones de acción (hasta 3)

- **Antes** una notificación solo mostraba **un** botón de acción (`actionButton`);
  el array `actionButtons` del panel se aceptaba pero solo se usaba el primer
  elemento. **Ahora** se soportan **hasta 3 botones** por notificación, tanto en la
  tarjeta del centro de notificaciones (un chip por botón) como en el modal de
  detalle (botones apilados: el 1.º primario, los siguientes secundarios).
- Nuevo `extractActionButtons()` en `utils/notificationRoutes.ts` (límite
  `MAX_ACTION_BUTTONS = 3`): acepta el array `actionButtons` y el objeto único
  `actionButton` (legacy), los combina y deduplica por `url|text`. Se conserva
  `extractActionButton()` como atajo al primer botón.
- Tipos: `NotificationActionButtonData` + campo `actionButtons[]` en
  `NotificationData` y `ReceivedNotification` (`actionButton` se mantiene por
  compatibilidad).
- Archivos: `utils/notificationRoutes.ts`, `types/notifications.ts`,
  `app/notifications.tsx`, `services/pushNotificationService.ts`,
  `notifications/usePushNotifications.ts`, `__tests__/notificationRoutes.test.ts`.
- Compatible con OTA (JS puro, sin código nativo). El MCM Panel debe enviar
  `data.actionButtons` (array) — ver `NOTIFICACIONES_CONTRATO.md` §3.

---

## 2026-06-06 — Fix layout de Materiales

- **Materiales · tarjetas empujadas abajo / hueco enorme**: el `DateSelector`
  (un `FlatList` horizontal) iba suelto como hijo directo del contenedor flex en
  columna, así que crecía en vertical y empujaba el `ScrollView` de tarjetas al
  fondo (cortándolas). Se envuelve en una `View` (mismo patrón que
  `HorarioScreen`) para limitarlo a su altura natural. Archivo:
  `app/screens/MaterialesScreen.tsx`.

---

## 2026-06-06 — Tab bar iOS visible + icono verde en carismochito

- **Tab bar inferior translúcida/ilegible en iOS ≤18**: la barra nativa
  (`NativeTabs`) se vuelve transparente al llegar al final del scroll o cuando
  el contenido es una `View` estática, dejando los iconos flotando sobre el
  contenido. Se añade `disableTransparentOnScrollEdge` (mantiene el fondo en el
  borde del scroll) + `blurEffect="systemChromeMaterial"` (material adaptado al
  tema). En iOS 26+ el sistema usa liquid glass y ambos se ignoran (allí ya se
  veía bien). Archivo: `app/(tabs)/_layout.tsx`.
- **Modo carismochito · icono de la app en verde**: el cuadro-logo del header de
  la Home se tiñe de verde mientras el modo está activo. Archivo:
  `app/(tabs)/index.tsx`.

---

## 2026-06-06 — Fixes Android (tab bar) y mejoras en Grupos

- **Tab bar inferior tapada por la barra de navegación de Android**: en Expo 55
  Android va edge-to-edge (la app dibuja detrás de la barra del sistema). La tab
  bar tenía altura fija de 80 sin contar `insets.bottom`, por lo que en móviles
  con barra de gestos/3 botones visible quedaba parcialmente tapada. Ahora se
  suma el safe-area inferior a la altura y al padding. Archivo:
  `app/(tabs)/_layout.tsx`.
- **Grupos · bug del buscador (teclado que se escondía al escribir):** al cruzar
  el umbral de 2 caracteres la pantalla cambiaba todo su árbol de `ScrollView`
  (categorías) a `SectionList` (resultados), por lo que el buscador se
  desmontaba/remontaba y perdía el foco. Ahora vive en una barra superior
  **siempre montada**; solo cambia el contenido inferior. Se añadió
  `keyboardShouldPersistTaps`.
- **Grupos · barra de búsqueda rediseñada**: se sustituye el `SearchField` de
  heroui-native (se veía comprimido y con el texto poco legible en modo oscuro)
  por una barra propia (`TextInput`) más grande, idéntica en iOS/Android y con
  **texto blanco garantizado en oscuro**. Botón "Encuéntrame" más prominente.
- **Grupos · "Encuéntrame" con búsqueda amplia:** busca `nombre + 2 primeras
  letras del apellido` (ej. "David So"), de modo que encuentra entradas
  abreviadas como "David Sol. (Castellón)".
- **Grupos · categorías ocultas por evento**: nueva propiedad
  `hiddenGroupCategories` en `EventConfig`. La Visita del Papa oculta la
  categoría **Alojamiento** (en la cuadrícula y en la búsqueda). Archivos:
  `constants/events.ts`, `app/screens/GruposScreen.tsx`.

---

## 2026-06-05 — Login deshabilitado temporalmente en Android ("próximamente")

- El inicio de sesión en Android queda **temporalmente desactivado** mientras se
  reparan los proveedores nativos. En su lugar se muestra un aviso
  **"Inicio de sesión próximamente"**.
- **Onboarding**: el paso de login se **salta por completo** en Android. Los
  perfiles `monitor`/`miembro` van directos al resumen final (en iOS/web sigue
  igual). El indicador de pasos se ajusta automáticamente.
- **Menú "Más" / hoja de cuenta**: `SocialLoginSection` muestra el aviso de
  "próximamente" en lugar de los botones de Google/Apple en Android. Los usuarios
  que ya tuvieran sesión iniciada siguen viendo su cuenta (y pueden cerrar sesión).
- Archivos: `app/onboarding.tsx` (`needsLoginStep`), `components/SocialLoginSection.tsx`.

---

## 2026-06-05 — Fixes de calendario y notificaciones (Home + deep-link)

- **Botones de calendario de la Home arreglados en iOS**: las tarjetas de
  "Próximos eventos", el botón "Ver calendario" y el CTA de "Ir al calendario"
  no hacían nada en iOS. Causa: en iOS `calendario` (y `fotos`) son tabs
  _overflow_ sin trigger nativo (solo caben 5 en la barra), así que
  `router.push('/calendario')` no navegaba. Ahora la Home los alcanza vía el
  stack de "Más" (igual que el acceso de Fotos); en Android/Web siguen yendo al
  tab directo. El salto a fecha concreta también funciona en iOS.
- **La tarjeta de Novedades abre la última notificación "en grande"**: al tocar
  la tarjeta de la Home se abre directamente el detalle de la última
  notificación, en vez de la lista completa. La campana del header sigue
  abriendo la lista.
- **Sin título duplicado en el detalle**: el bottom sheet de notificaciones ya
  no repite el título de la notificación en su cabecera cuando se ve el detalle
  (solo queda la flecha de volver).
- **Deep-link de push → detalle de la notificación**: al tocar una notificación
  desde la bandeja del sistema, la app abre el centro de notificaciones y
  despliega esa notificación concreta (`/notifications?openId=<id>`). Si la
  notificación trae `internalRoute`, se respeta ese destino.
- Archivos: `app/(tabs)/index.tsx`, `app/(tabs)/calendario.tsx`,
  `app/notifications.tsx`, `components/NotificationsBottomSheet.tsx`,
  `notifications/usePushNotifications.ts`, `utils/masNavigation.ts`,
  `app/screens/MasHomeScreen.tsx`.

---

## 2026-06-05 — Fixes onboarding Android: login, botón "saltar" y toasts

- **Login con Google en Android ya no muestra error al cancelar**: al cerrar el
  selector de cuenta, `@react-native-google-signin` v13+ devuelve
  `{ type: 'cancelled' }` (o lanza `SIGN_IN_CANCELLED`). Antes se trataba como
  un fallo real y aparecía el toast "No se pudo iniciar sesión". Ahora se
  normaliza a `ERR_CANCELED` y se ignora como una cancelación normal.
  Archivo: `utils/platformAuth.native.ts`.
- **Botón "Entrar sin iniciar sesión" reubicado en zona segura**: en el paso de
  login del onboarding el enlace inferior quedaba bajo la barra de navegación de
  3 botones de Android y no se podía pulsar. Ahora respeta el safe-area inferior
  (`insets.bottom`) y se presenta como botón tipo píldora, más visible y con
  mayor área de toque. Archivo: `app/onboarding.tsx`.
- **Toasts ya no quedan ocultos bajo la barra de 3 botones en Android**: se sube
  el margen inferior mínimo del toast para garantizar que despeja la barra de
  navegación aunque el inset reportado sea 0. Archivo:
  `contexts/AppToastContext.tsx`.

---

## 2026-06-05 — Modo Carismochito: persistente y menos intrusivo

- **Persiste al cerrar y reabrir la app**: si el modo queda activo, se recuerda
  en AsyncStorage (`@carismochito_active`) y al volver a abrir se restaura
  **en silencio** (sin cuenta atrás, sin confeti, sin háptica). El confeti y el
  badge superior sólo aparecen en una **activación nueva** (flag
  `freshlyActivated`).
- **Badge superior efímero**: el rótulo "MODO CARISMOCHITO" se asoma unos
  segundos (~3,8 s) y se retira solo para no estorbar. Se sigue saliendo del
  modo agitando el móvil.
- **Adiós al resplandor verde inferior + mascota bailando siempre**. En su lugar,
  el carismochito **se asoma girado 90° desde un lateral** de forma esporádica
  (cada ~45–90 s, alternando lados y altura) y vuelve a esconderse. El tinte
  verde sutil de componentes heroui y barra de pestañas se mantiene.
- Archivos: `contexts/CarismochitoContext.tsx`,
  `components/CarismochitoOverlay.tsx`.

---

## 2026-06-04 — Modo Carismochito: ritual de agitado + rediseño visual

- **Activación por ritual de sacudidas**: ahora hace falta **agitar 5 veces**
  (dentro de una ventana de 2,5 s) para arrancar la cuenta atrás, en vez de una
  sola sacudida. **Cada sacudida vibra** (golpe háptico) y aparece una fila de
  **puntos verdes** que se van iluminando como barra de carga; si dejas de
  agitar, la carga se reinicia.
- **Nuevo efecto visual al activar** (sustituye al lavado verde de pantalla
  completa): **estallido de confeti** de ~4 s que luego deja la pantalla limpia,
  **barra inferior verde con resplandor pulsante** y el **carismochito bailando**
  asomado por encima de los iconos de las pestañas. En Android/Web la barra de
  pestañas real también se tiñe de verde mientras el modo está activo.
- Archivos: `contexts/CarismochitoContext.tsx`,
  `components/CarismochitoOverlay.tsx`,
  `components/CarismochitoChargeDots.tsx` (nuevo), `app/(tabs)/_layout.tsx`.

---

## 2026-06-04 — Cantoral: sistema multimedia y ficha de canción

- **Nuevo sistema multimedia en el detalle de canción**. Los campos que el admin
  ya rellenaba en Firebase (`album`, `source`, `rhythm`, `videoEmbed`,
  `youtubeLinks`, `audioLinks`) ahora **se muestran al usuario final** sin
  estorbar la lectura en directo. El FAB "tune" se queda solo con controles de
  lectura; toda la multimedia entra por **una sola puerta**.
- **Botón multimedia** (glass) en la barra superior del detalle, a la izquierda
  de "añadir", con punto rojo (accent) cuando la canción tiene material. Solo
  aparece si hay multimedia. Abre el cajón "Multimedia y ficha" con tres
  secciones: **Vídeos**, **Audios** y **Ficha**.
- **Reproductor flotante de YouTube** (estilo PiP) arrastrable que se superpone
  a la letra; botón de pantalla completa. Usa `react-native-webview` en nativo e
  `<iframe>` en web (sin dependencias nativas nuevas → publicable por OTA).
- **Audios** (Google Drive) → no se pueden embeber: se abren en el navegador con
  `expo-web-browser` + toast "Abriendo en el navegador…".
- **Indicador sutil en la lista** (▶ vídeo / 🎧 audio por fila) + leyenda junto
  al contador de canciones.
- **Nuevo campo `liturgicalTime`** (Tiempo litúrgico) en el panel de admin
  (`SecretPanelModal`) y en la ficha. Se guarda en `songs/data/.../liturgicalTime`.
- **Data plumbing**: los campos multimedia viajan ahora en los params de
  navegación a `SongDetail` (offline-friendly, igual que `content/key/capo`).
- Archivos principales: `types/songMedia.ts` (nuevo),
  `components/song-media/SongMediaSheet.tsx` (nuevo),
  `components/song-media/FloatingYouTubePlayer.tsx` (nuevo),
  `app/screens/SongDetailScreen.tsx`, `app/screens/SongListScreen.tsx`,
  `app/screens/SelectedSongsScreen.tsx`, `components/SongListItem.tsx`,
  `app/(tabs)/cancionero.tsx`, `utils/filterSongsData.ts`,
  `components/SecretPanelModal.tsx`.

---

## 2026-06-03 — Rediseño de la pantalla de Horario + fix del día por defecto

- **Rediseño visual del Horario** (`app/screens/HorarioScreen.tsx`,
  `components/EventItem.tsx`, `components/DateSelector.tsx`): nueva línea de
  tiempo vertical con la **hora como protagonista** (grande, en el color del
  día), tarjetas con sombra suave, ubicación en formato "pill" con icono, y
  selector de fechas con chips más legibles (día grande + mes + día de la
  semana).
- **Web — header**: el título "Horario" pasa al propio header de navegación
  (con el botón Atrás separado del borde) y se elimina el `ScreenHero`
  duplicado; el selector de fechas queda pegado al header y centrado. En
  iOS/Android se mantiene el `ScreenHero`.
- **Fix: día por defecto**. La pantalla abría en el último día en vez del más
  cercano a hoy porque el parser sólo entendía el formato español "6 de junio"
  y devolvía `null` con fechas tipo ISO ("2026-06-06"), cayendo al último día.
  Nueva utilidad `utils/dateUtils.ts` (`parseHorarioDate` + `getClosestDateIndex`)
  que entiende ambos formatos y la comparten el selector y la pantalla.
- **Header web coherente en todas las sub-pantallas de evento** (Horario,
  Materiales, Visitas, Profundiza, Grupos, Contactos, Apps): el título pasa al
  propio header de navegación (alineado a la izquierda) y se oculta el hero
  in-content (`ScreenHero` ahora acepta `hideOnWeb`). El botón "Atrás" se separa
  del borde izquierdo en web en todas las sub-pantallas. Centralizado en
  `eventScreenOptions` (`app/screens/eventStackScreens.tsx`) mediante el flag
  `webHeaderTitle`; el hub y "Compartiendo" no lo activan para no duplicar
  título. En iOS/Android no cambia nada (sigue el hero del contenido).

---

## 2026-06-03 — Logo "alzad la mirada" en hero de Visita Papa + mascota carismochito PNG

- **`EventConfig.heroImage`** (`constants/events.ts`): nuevo campo opcional para
  el logo/emblema del evento. El hub del evento (`EventHomeScreen`) muestra ese
  logo en el hero si está definido; si no, mantiene el emblema-placeholder.
- **Visita Papa** usa `assets/alzalamirada.png` como logo del hero.
- **Mascota carismochito**: `CarismochitoMascot` ahora carga
  `assets/carismochito.png` (el `require` estaba comentado y apuntaba a una ruta
  inexistente `assets/images/`). Si se pone a `null` vuelve la versión vectorial.
- Imágenes optimizadas: `carismochito.png` 2.1 MB → 96 KB y `alzalamirada.png`
  196 KB → 50 KB (redimensionadas + paleta de 256 colores con transparencia).
- Archivos: `constants/events.ts`, `app/screens/EventHomeScreen.tsx`,
  `components/CarismochitoMascot.tsx`, `assets/carismochito.png`,
  `assets/alzalamirada.png`.

---

## 2026-06-03 — Eliminación de cuenta (requisito App Store 5.1.1(v))

- **Nueva opción "Eliminar cuenta"** en la tarjeta de usuario autenticado de
  `components/SocialLoginSection.tsx` (visible en Ajustes, LoginSheet y
  onboarding). Pide confirmación (Alert en nativo, `window.confirm` en web) y
  ejecuta un borrado permanente. Cumple Guideline 5.1.1(v): toda app que
  permite crear cuenta debe permitir eliminarla desde la propia app.
- **`AuthContext.deleteAccount()`** (`contexts/AuthContext.tsx`): borra el nodo
  RTDB `users/{uid}` (perfil, delegación y datos de CONTIGO) y después la cuenta
  de Firebase Authentication con `deleteUser`. Maneja
  `auth/requires-recent-login` reautenticando con el proveedor (Google/Apple) y
  reintentando. Devuelve `'success' | 'cancelled' | 'error'`.
- **`utils/authHelpers.ts`**: nueva función `deleteUserData(uid)` que elimina
  `users/{uid}` de RTDB.
- Al eliminar la cuenta se limpia también el nombre guardado localmente.

---

## 2026-06-03 — Fix panel secreto del cantoral + menús contextuales en Contactos y Reflexiones

- **Fix: el "Panel Secreto" no aparecía** (`components/ReportBugsModal.tsx`).
  Al pulsar "Panel Secreto" se cerraba el bottom sheet de reporte y se abría el
  panel en el mismo tick; como `BottomSheet` usa `Modal` de RN e iOS no permite
  dos modales simultáneos, el panel nunca se montaba (no se podía introducir la
  contraseña ni, por tanto, usar el sistema de arreglos `{arr:}`). Ahora la
  apertura del panel se difiere a `onCloseComplete` (tras el `onDismiss`), como
  ya hace el resto de la app.
- **Menús contextuales (long-press) en listas** (nuevo
  `components/ContextMenuSheet.tsx` + `hooks/useContextMenu`):
  - **Contactos** (`app/screens/ContactosScreen.tsx`): long-press → Llamar /
    WhatsApp / Copiar teléfono.
  - **Reflexiones** (`app/screens/ReflexionesScreen.tsx`): long-press → Copiar /
    Compartir.
  - El nuevo `ContextMenuSheet` es reutilizable (lista de acciones con icono,
    soporte destructivo/disabled) y ejecuta la acción en `onCloseComplete` para
    no colisionar con Share/otros modales en iOS.

---

## 2026-06-03 — Fix: login con Google roto en nativo tras OTA

- **Causa**: las variables `EXPO_PUBLIC_GOOGLE_*` se hornean en el bundle JS, pero
  los workflows de OTA (`eas update`) solo inyectaban las `EXPO_PUBLIC_FIREBASE_*`.
  Cada OTA dejaba `GoogleSignin.configure()` con client IDs `undefined`, así que en
  iOS el diálogo de Google ni se abría (TestFlight funcionaba al instalar el build,
  que sí los traía vía `eas.json`, y se rompía tras la primera OTA encima). Android
  además nunca tuvo `webClientId` (obligatorio para el idToken).
- **Fix**:
  - `.github/workflows/ota-production.yml` y `ota-preview.yml`: añadidos
    `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` y `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` al `env`.
  - `eas.json`: añadido `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` a los 4 perfiles
    (antes solo estaba el de iOS).
  - `contexts/AuthContext.tsx`: `signInWithGoogle`/`signInWithApple` ahora
    re-lanzan los errores reales (no las cancelaciones) para que la UI muestre el
    toast de error en vez de fallar en silencio.
- **Nota web**: el `auth/unauthorized-domain` que apareció en `mcm.expo.app` era
  ajeno al repo — se había quitado el dominio de la lista de "Authorized domains"
  de Firebase Console; se volvió a añadir y quedó resuelto.

---

## 2026-06-03 — Modo Carismochito: tema verde, cuenta atrás con anillo, haptics y mascota que baila

- **Tema verde "de verdad" al activar** (`utils/heroUIRuntimeTheme.ts` →
  `setCarismochitoTheme`, `contexts/CarismochitoContext.tsx`): al entrar en el
  modo se tiñe la capa de componentes heroui-native con varios verdes distintos
  (accent/success/danger/warning/focus/link) reutilizando el mismo mecanismo de
  variables CSS que el modo claro/oscuro (toggle reactivo, sin tocar los ~60
  archivos que usan `colors` estático). Se restaura el tema base al salir o al
  desmontar. La capa propia (StyleSheet) se cubre con el lavado verde envolvente.
- **Cuenta atrás rediseñada** (`components/CarismochitoOverlay.tsx`): pasa a 3 s
  con un **anillo de progreso** SVG que se vacía alrededor de la mascota que
  baila, con el número dentro. Sustituye al número gigante anterior.
- **Respuesta háptica** (`utils/haptics.ts`: `shake`, `carismoOn`, `carismoOff`):
  golpe al agitar el móvil, secuencia festiva al activarse y doble golpe al
  desactivarse/cancelar.
- **Mascota carismochito que baila** (`components/CarismochitoMascot.tsx`): nuevo
  componente con baile (balanceo + salto + escala). Usa un carismochito vectorial
  de respaldo y admite un **PNG** dejándolo en `assets/images/carismochito.png` y
  descomentando una línea `require` (interruptor documentado en el archivo).
- Dependencias ya presentes: `expo-haptics`, `expo-sensors`, `expo-image`,
  `react-native-svg` (sin paquetes nativos nuevos → no requiere build de tienda).

---

## 2026-06-03 — Eventos: fix header transparente, botón Atrás y formulario Compartiendo

- **Header de sub-pantallas realmente transparente**
  (`app/screens/eventStackScreens.tsx`): la barra flotante se pinta ahora con el
  color de fondo de la pantalla (capa opaca) en vez de dejar un `View`
  transparente que dejaba ver el material gris translúcido nativo por detrás. La
  barra se funde con el contenido y desaparece el "doble cristal" que se veía
  bajo el botón Atrás.
- **Botón Atrás (y demás cristales) bien redondeados**
  (`components/ui/GlassSurface.ios.tsx`): el radio del contenedor se aplica
  también a la capa nativa `GlassView`/`BlurView`, evitando el borde rectangular
  que se percibía como una segunda capa.
- **Compartiendo: selector de fecha en modal centrado**
  (`app/screens/ReflexionesScreen.tsx`): se sustituye el `Dialog` de heroui
  (cuyo spinner nativo se escapaba a la esquina superior al anidarse con el
  bottom sheet) por un `Modal` nativo centrado con botón "Listo".
- **Compartiendo: se elimina "Compartir en grupo"** del formulario y se cambia
  el subtítulo del hero a "Comparte aquí una frase, pensamiento o algo que te
  llevas de estos días".
- **Visita Papa: barra de color superior en toda la sección**
  (`app/(tabs)/visitapapa.tsx`): franja del color de la sección (#FCD200) arriba
  del todo, al estilo iOS de Calendario y Fotos, sobre todo el stack del evento.
- **Compartiendo: el "+" pasa del FAB a la barra superior**
  (`components/EventActionButtons.tsx`, `ReflexionesScreen.tsx`,
  `app/(tabs)/visitapapa.tsx`, `app/(tabs)/mas.tsx`): se elimina el FAB flotante;
  al estar en Compartiendo, la barra de acciones muestra un "+" (junto a
  Ajustes) que abre el formulario vía renavegación con `openFormNonce`.
- **Compartiendo: tarjetas rediseñadas** (`ReflexionesScreen.tsx`): cada
  reflexión tiene un color generado de su id, avatar con iniciales, marca de
  cita y dos diseños alternos (fondo tintado / tarjeta limpia con barra de
  color) para dar variedad. Estado vacío amable cuando no hay reflexiones.

---

## 2026-06-02 — Eventos (Visita Papa): rediseño de headers, hero, estados vacíos y FABs

- **Sub-pantallas sin header (transparente) en todas las plataformas**
  (`app/screens/eventStackScreens.tsx`, `components/ui/GlassBackButton.tsx`):
  las sub-pantallas con título grande propio (Horario, Materiales, Visitas,
  Profundiza, Grupos, Contactos, Apps y Compartiendo) ya no tienen barra de
  header; es totalmente transparente. El título del header se oculta de forma
  fiable y "Atrás" pasa a ser solo un chevron liquid-glass flotante (sin texto).
  Se corrige el doble safe-area top (hueco blanco) en `HorarioScreen`.
- **Acciones de evento como grupo segmentado glass arriba a la derecha**
  (`components/EventActionButtons.tsx`): Compartiendo + Ajustes pasan de FABs
  apilados abajo a un único grupo liquid-glass **juntos**, neutro (sin el verde),
  alineado con la fila del header — coherente con los controles del cantoral.
- **Hub del evento con hero** (`app/screens/EventHomeScreen.tsx`): hero con
  degradado del color del evento (emblema + título + subtítulo) que rellena el
  espacio superior, lema **"Alzad la mirada"** al pie. El header nativo se oculta
  cuando el hub es la raíz de la tab (sin hueco blanco) y solo aparece, con el
  chevron flotante, al abrirlo desde "Más". El emblema es un placeholder fácil
  de sustituir por el logo del encuentro.
- **Estados vacíos "Próximamente"** (`components/ui/ComingSoon.tsx` + Horario,
  Materiales, Visitas, Profundiza, Grupos, Contactos, Apps): cuando una sección
  no tiene datos en Firebase (o llegan vacíos/mal formados) se muestra un estado
  vacío elegante en vez de un esqueleto infinito. **Fix de crash en
  `ProfundizaScreen`** (`data.paginas.map` reventaba si faltaba `paginas`).
- **Compartiendo (Reflexiones)** (`app/screens/ReflexionesScreen.tsx`): título de
  pantalla propio (`ScreenHero`) al ocultarse el del header, y se corrige el
  recorte por la izquierda del formulario del bottom sheet (padding horizontal).

---

## 2026-06-02 — Notificaciones: alineación con el contrato del MCM Panel

- **Normalización de rutas + alias** (`utils/notificationRoutes.ts` nuevo,
  `notifications/usePushNotifications.ts`, `app/notifications.tsx`): el `internalRoute`
  que manda el panel se normaliza antes de navegar, con un mapa de alias para rutas
  heredadas/incorrectas (`/(tabs)/actividades`/`jubileo` → `/(tabs)/mas`,
  `/(tabs)/albums` → `/(tabs)/fotos`, `/(tabs)/wordle` → `/wordle`). **Fix**: el botón
  iOS `view` apuntaba a `/(tabs)/notifications` (ruta inexistente) → `/notifications`.
- **Botón de acción tolerante a ambos formatos** (`utils/notificationRoutes.ts`,
  `services/pushNotificationService.ts`): se acepta tanto `data.actionButton` (objeto
  canónico) como `data.actionButtons` (array del contrato del panel, se usa el primer
  elemento), infiriendo `isInternal` si no viene. Aplica al push y al historial de
  Firebase.
- **Tests** (`__tests__/notificationRoutes.test.ts`).
- **Contrato revisado** (`NOTIFICACIONES_CONTRATO.md` en raíz del monorepo): respuesta
  a las 9 preguntas del panel + correcciones (rutas reales, `/pushTokens` usa
  `profileType`/`delegationId`/`topics` —no `userType`/`delegacion`—, segmentación por
  `topics`, iOS sin NSE, channel único `default`). Sin código nativo → compatible OTA.

---

## 2026-05-30 — Cantoral: arreglos `{arr:}` por long-press en vivo (admin)

- **Long-press para añadir arreglos** (`app/screens/SongDetailScreen.tsx`,
  `components/ArrangementInputModal.tsx`): si el usuario es admin (`isAdmin`),
  mantener pulsada una línea de la canción abre una hoja para escribir un
  arreglo. Se inserta `{arr: ...}` **encima** de esa línea, se **renderiza al
  instante** en el dispositivo y se propone a `songs/ediciones`
  (`contentOld`/`contentNew` + filename + category + timestamp,
  `status: 'arrangement'`).
- **Mapeo fila↔línea robusto y transpose-invariante** (`utils/arrangements.ts`):
  `HtmlDivFormatter` emite una `<div class="row">` por línea renderable (letra y
  comentarios/arreglos) en orden de fuente. `injectRowLineIndices` etiqueta cada
  fila con `data-line` = índice de su línea en el ChordPro original (con guarda:
  si los conteos no cuadran, no toca nada). La transposición no altera el número
  ni el orden de filas, así que el índice es estable. Helpers nuevos:
  `renderableRowLineIndices`, `injectRowLineIndices`, `insertArrangementAtLine`,
  con tests en `__tests__/arrangements.test.ts`.
- **WebView** (`hooks/useSongProcessor.ts`, `components/SongDisplay.tsx`): nuevo
  prop `adminMode` inyecta JS que captura el long-press por fila (touch + ratón,
  con cancelación al hacer scroll) y manda `{ type: 'arr-longpress', line }` a RN
  vía `postMessage`. `SongDisplay` gana un prop `onMessage` (WebView nativo +
  iframe web). Sin `adminMode` el comportamiento es idéntico al anterior; el modo
  presentación (fullscreen) usa su propio WebView y no se ve afectado.

---

## 2026-05-30 — Cantoral: panel admin persistente + campos multimedia

- **Modo admin persistente** (`contexts/SettingsContext.tsx`): al introducir la
  contraseña del panel secreto (`coco`), se guarda un flag `isAdmin` en
  AsyncStorage. Mientras esté activo, el panel de edición se abre sin volver a
  pedir la contraseña. Nuevo par `isAdmin` / `setIsAdmin` en el contexto.
- **Panel secreto ampliado** (`components/SecretPanelModal.tsx`): además de
  título/autor/key/capo/info/contenido, el admin puede editar **álbum**,
  **fuente**, **ritmo**, **vídeo de YouTube** (pega una URL normal y se convierte
  automáticamente a URL de _embed_) y listas repetibles de **enlaces de YouTube**
  y **enlaces de audio** (`{label, url}`). Estos campos se cargan desde
  `songs/data` al abrir el panel y se proponen a `songs/ediciones` con pares
  `*Old`/`*New` (los enlaces como arrays de `{label,url}`, descartando filas
  vacías). **Aún NO se muestran al usuario final** — solo edición de admin.
- **Helper** `utils/youtube.ts` (`extractYouTubeId`, `toYouTubeEmbedUrl`):
  reconoce `watch?v=`, `youtu.be`, `/embed/`, `/shorts/`, `/live/` y el ID a
  secas; idempotente sobre URLs de embed. Con tests en `__tests__/youtube.test.ts`.
- **Render de arreglos `{arr:}`**: ahora con prefijo `"| "` delante y un punto
  más pequeños (app `0.82 → 0.78`, PDF `0.88 → 0.84`). `utils/arrangements.ts`,
  `hooks/useSongProcessor.ts`, `utils/playlistPdfHtml.ts`.
- Pendiente (2ª iteración): añadir arreglos `{arr:}` con long-press sobre la
  línea en el visor (JS inyectado en el WebView) con render en vivo. Ver `TODO.md`.

---

## 2026-05-30 — Cantoral: anotaciones de arreglo `{arr: ...}`

- **Nueva directiva ChordPro `{arr: texto}`** para anotaciones de arreglo (quién canta una
  parte, qué instrumento entra, dinámicas…). Se renderiza de forma sutil y **alineada a la
  derecha** (cursiva, color de acento, tamaño menor), complementando la letra sin competir.
- **Toggle ON por canción (efímero):** las canciones con arreglos los muestran activados por
  defecto; se pueden ocultar desde el botón flotante (acción "Arreglos ON/OFF") pero no se
  persiste. La acción solo aparece si la canción tiene arreglos, y el FAB muestra un indicador
  de acento cuando hay arreglos disponibles. El toggle es en vivo (clase `arr-hidden`).
- **Alcance:** detalle de canción, pantalla completa y exportación PDF de playlists.
- Archivos nuevos: `utils/arrangements.ts`, `ARREGLOS.md` (doc + prompt para el generador de
  ChordPro). Modificados: `hooks/useSongProcessor.ts`, `app/screens/SongDetailScreen.tsx`,
  `components/SongControls.tsx`, `app/screens/SongFullscreenScreen.tsx`, `utils/playlistPdfHtml.ts`.

---

## 2026-05-29 — UI fixes: onboarding, eventos (Liquid Glass), modo oscuro login

- **Onboarding — paso de login como pantalla final/resumen** (`app/onboarding.tsx`): para perfiles con login (monitor/miembro), al iniciar sesión la pantalla de login pasa a ser el último paso y muestra el resumen (perfil + delegación) con el botón "Ir a la app" centrado verticalmente; ya no hay pantalla `success` extra en ese flujo. Quien continúa sin cuenta sigue viendo la pantalla de resumen `success`.
- **Onboarding — indicador de pasos**: el indicador de puntos (`ProgressDots`) ahora aparece en perfil, delegación y login, con un total dinámico según el perfil elegido (otros → 1, familia → 2, monitor/miembro → 3).
- **Eventos — Liquid Glass en sub-pantallas** (`app/screens/eventStackScreens.tsx`, `components/EventActionButtons.tsx`, `app/(tabs)/visitapapa.tsx`, `app/(tabs)/mas.tsx`): las sub-pantallas con `ScreenHero` (Horario, Materiales, Visitas, Profundiza, Grupos, Contactos, Apps) ocultan el título duplicado del header (queda solo la barra glass + volver). Las acciones de Ajustes y Compartiendo salen del header y se muestran como FAB glass flotantes (`EventActionButtons`) que el tab renderiza por encima del navigator.
- **Modo oscuro del login** (`components/SocialLoginSection.tsx`): el botón de Google ya no usa texto oscuro fijo (era ilegible sobre tarjeta oscura); colores de texto/borde adaptados al esquema oscuro.

---

## 2026-05-29 — Visita Papa León XIV 2026: evento activo + eventos pasados

- **Nueva tab "Visita Papa"** (`app/(tabs)/visitapapa.tsx`): el evento `visitapapa26` (Firebase `activities/visitapapa26`) tiene su propia pestaña antes de Calendario, con su hub y sub-pantallas (Horario, Materiales, Visitas, Profundiza, Grupos, Contactos, Apps, Reflexiones). Color de marca `#FCD200`.
- **Modo evento**: `visitapapa26` es el evento activo/destacado (`ACTIVE_EVENT_ID` y evento por defecto en `constants/events.ts`). Se anuncia con un banner en la Home (`app/(tabs)/index.tsx`) y un botón de acceso rápido, ambos visibles solo para perfiles con acceso al evento.
- **Sección-enlace "Comida de Domingo"**: nuevo campo `url` en `EventSection`. Si está presente, la tarjeta abre un enlace externo (Google Maps) con `Linking.openURL` en vez de navegar a una pantalla (`app/screens/EventHomeScreen.tsx`). El evento no usa las pantallas Comida/ComidaWeb.
- **Eventos pasados**: nuevo flag `status: 'active' | 'archived'` por evento y pantalla `app/screens/EventosPasadosScreen.tsx` accesible desde "Más > Eventos pasados" (item `eventos-pasados`). Jubileo pasa a `archived` y se accede desde ahí (ya no como item suelto de "Más").
- **Refactor**: las sub-pantallas de evento y el plumbing del header se extraen a `app/screens/eventStackScreens.tsx`, compartido por el tab "Más" y la tab de evento (alta de futuras actividades-tab = un archivo fino + 1 entrada en `events.ts`).
- **Perfiles** (`firebase-seed/profileConfig.json`): monitor y miembro reciben la tab y el botón Home de Visita Papa; todos los perfiles cambian el item `jubileo` por `eventos-pasados`. Recuerda replicar en `/profileConfig` de Firebase para el gating en runtime.
- Catálogos: `tabsCatalog.ts`, `colors.ts`, `profileCatalog.ts`, `MasHomeScreen.tsx`.
- **Pendiente** (`PROMPT_MCMPANEL_VISITAPAPA.md`): gestionar el evento activo/archivado desde mcmpanel (nodo `activities/` en Firebase) en vez de en código.

---

## 2026-05-28 — Calendario: detalles de evento + parser ICS enriquecido

- **Detalles de evento al hacer tap**: cada tarjeta de evento ahora abre un `EventDetailsBottomSheet` (nuevo componente) con fecha y hora, ubicación con botón "Abrir en Mapas/Maps", videollamada destacada (Meet/Zoom/Teams/Webex/Jitsi), descripción con saltos de línea y URLs tappables, y enlace "Abrir en Google Calendar" si el evento trae `URL`.
- **Parser ICS enriquecido** (`hooks/useCalendarEvents.ts`): el tipo `CalendarEvent` añade `startTime`, `endTime` y `conferenceUrl`. `DTSTART`/`DTEND` ahora extraen también la hora (`HH:MM`). Se detectan videollamadas vía `X-GOOGLE-CONFERENCE` y, como fallback, regex sobre `DESCRIPTION` (Meet, Zoom, Teams, Webex, GoToMeeting, Whereby, Jitsi). `DESCRIPTION` conserva los saltos de línea originales.
- **FAB "Hoy" rediseñado**: sustituido el `GlassFAB` flotante por una píldora compacta "Volver a hoy" en el header de la sección de eventos (modo Mes) y sobre la lista (modo Agenda). Aparece solo cuando la fecha/mes seleccionado no es el actual.
- **Hora en la tarjeta del día**: si el evento tiene `startTime`, se muestra `HH:MM – HH:MM` con icono de reloj en la tarjeta de la lista del día.
- Archivos nuevos: `components/EventDetailsBottomSheet.tsx`.
- Archivos modificados: `hooks/useCalendarEvents.ts`, `app/(tabs)/calendario.tsx`.

---

## 2026-05-27 — Onboarding edge-to-edge

- El onboarding ahora ocupa la pantalla completa, incluida la zona del notch / status bar / home indicator. El fondo del paso actual (azul marca en la bienvenida, blanco en los siguientes) cubre todo el shell sin recortes blancos arriba.
- `app/_layout.tsx`: la pantalla `onboarding` pasa de `presentation: 'modal'` a `presentation: 'fullScreenModal'` y se le fija `contentStyle.backgroundColor` al azul de marca para evitar parpadeos blancos al abrir.
- `app/onboarding.tsx`: sustituido el `SafeAreaView` exterior por un `View` con fondo dinámico por paso; cada step gestiona sus propios `insets` vía `useSafeAreaInsets`. La status bar se conmuta a `light` durante la bienvenida.
- Pequeños retoques de diseño (no funcionales): badge "Te damos la bienvenida", logo con flotación suave, copy más cálido ("¡Vamos allá!"), icono `celebration` y pequeño pop en la pantalla de éxito.

---

## 2026-05-26 — Limpieza de warnings iOS 26

- Silenciado el log informativo `HeroUI Native Styling Principles` en arranque: `HeroUINativeProvider` ahora recibe `config={{ devInfo: { stylingPrinciples: false } }}` en `app/_layout.tsx`.
- Resuelto warning `[RNScreens] Using both blurEffect and scrollEdgeEffects simultaneously` en el stack del Cantoral: `headerBlurEffect` se aplica solo en iOS < 26 (en iOS 26+ el sistema ya pinta el efecto glass vía `scrollEdgeEffects` por defecto). Archivo: `app/(tabs)/cancionero.tsx`.

---

## 2026-05-25 — Modo Carismochito (easter egg por shake)

Easter egg: al agitar el móvil aparece una cuenta atrás de 5 segundos que, si no se cancela, activa el "Modo Carismochito" — un guiño a la mascota del MCM tintando toda la app de un verde lima deliberadamente exagerado. Se desactiva agitando otra vez o tocando el badge flotante.

- **Detección de shake**: nuevo `hooks/useShakeDetector.ts` basado en `expo-sensors` (carga perezosa para no romper en web). Umbral configurable (~3 picos > 1.9g en 700ms, cooldown 1.2s).
- **Estado global**: `contexts/CarismochitoContext.tsx` con tres estados (`idle`, `countingDown`, `active`); una sola acción de "shake" se interpreta como activar / cancelar / desactivar según el estado actual.
- **UI**: `components/CarismochitoOverlay.tsx` renderiza:
  - Pantalla de cuenta atrás con la mascota SVG (verde slime con ojos negros, lengua rosa), número pulsante, halo verde y botón "Cancelar".
  - Cuando está activo: tinte verde lima (`#7FFF00`) sobre toda la app con viñeta superior/inferior + badge flotante "MODO CARISMOCHITO" que también permite desactivar al tocarlo.
- **Wiring**: `CarismochitoProvider` añadido al árbol de providers y `<CarismochitoOverlay />` al final de `InnerLayout` (encima de tabs, debajo del toast).
- **Nueva dependencia nativa**: `expo-sensors ~55.0.8` — **requiere un nuevo build EAS** para que funcione en dispositivo (en web queda inerte).
- Archivos nuevos: `hooks/useShakeDetector.ts`, `contexts/CarismochitoContext.tsx`, `components/CarismochitoOverlay.tsx`.
- Archivos modificados: `app/_layout.tsx`, `package.json`.

---

## 2026-05-25 — Activación de React Compiler

- **Qué cambia**: se activa `babel-plugin-react-compiler` (React 19 + Babel 7.25). El compilador memoiza automáticamente componentes y valores derivados, eliminando re-renders innecesarios sin necesidad de `useMemo`/`useCallback`/`React.memo` manuales.
- **Cómo se activa en Expo SDK 55**: requiere DOS cosas (no basta sólo con el preset):
  1. `experiments.reactCompiler: true` en `app.json` → hace que Metro pase `supportsReactCompiler: true` al caller de Babel.
  2. `babel-plugin-react-compiler` instalado + opciones opcionales vía `babel-preset-expo` (`['babel-preset-expo', { 'react-compiler': {} }]`).
- **Orden con Reanimated**: el preset de Expo se encarga de inyectar el compilador como primer plugin y el plugin de worklets después, así que no hay conflicto manual.
- **Verificación**: transformando un componente con `caller.supportsReactCompiler = true` aparece el import `react/compiler-runtime` y el `c(N)` de memo cache → confirma que el compilador procesa el código.
- **Archivos afectados**:
  - `babel.config.js`: preset pasa de `'babel-preset-expo'` a `['babel-preset-expo', { 'react-compiler': {} }]`.
  - `app.json`: añadido `experiments.reactCompiler: true`.
  - `package.json`: nueva devDependency `babel-plugin-react-compiler@^1.0.0`.

---

## 2026-05-25 — Suscripción a calendarios públicos desde la pestaña Calendario

Nueva funcionalidad que permite al usuario suscribirse a los calendarios ICS configurados en Firebase directamente desde su app de calendario nativa.

- **Punto de entrada**: icono `bookmark-add` en el header de la pestaña Calendario, a la derecha del selector Mes/Agenda. Solo visible cuando hay al menos un calendario configurado.
- **iOS**: botón "Apple Calendario" abre el URL `webcal://...` → diálogo nativo de suscripción de Apple Calendar. Botón "Google Calendar" abre `calendar.google.com/r?cid=...`.
- **Android / Web**: solo botón "Google Calendar" (Android no tiene handler nativo para `webcal://`). Abre Google Calendar web con prompt de suscripción; los eventos sincronizan automáticamente con la app Android.
- **Copiar enlace**: copia la URL ICS al portapapeles + toast confirmación.
- **Acordeón de ayuda**: instrucciones por plataforma (Apple Calendar, Google Calendar, Outlook, Otra app).
- Archivos nuevos: `utils/calendarSubscription.ts`, `components/CalendarSubscribeBottomSheet.tsx`.
- Archivos modificados: `app/(tabs)/calendario.tsx`, `app.json` (añadido `LSApplicationQueriesSchemes: ["webcal"]` — requiere nuevo build EAS para aplicar en iOS).

---

## 2026-05-25 — Arreglo de navegación en tabs Más y Cantoral (Restauración)

- **Bug fix**: Se restauró la lógica de navegación para volver a la pantalla inicial (`popToTop`) al pulsar la pestaña "Más" o "Cantoral" si ya se está en ella, usando el listener `tabPress` sobre el navigator padre (`useNavigation().getParent()`).
- Archivos: `app/(tabs)/mas.tsx`, `app/(tabs)/cancionero.tsx`

---

## 2026-05-24 — Virtualización de listas, WebView estable y rediseño de Grupos

Tres cambios de rendimiento + UX descritos en `MEJORAS.md` §1.2, §1.3 y §1.4.

### `GruposScreen` — rediseño completo + `SectionList`

- **Buscador siempre visible** en la vista principal con resultados agrupados por categoría (`SectionList` con sticky section headers y resaltado del texto coincidente).
- **Botón "Encuéntrame"** que pre-rellena la búsqueda con el nombre del `UserProfile` cuando está disponible. Las filas y tarjetas de grupo donde aparece el usuario muestran un badge "tú" y borde de acento.
- **Filtro interno en la vista de grupo** (`FlatList` virtualizada de miembros) que aparece sólo cuando hay más de 8 miembros — clave para grupos grandes.
- **Búsqueda con normalización** (case + diacríticos) y umbral de 2 caracteres (antes 3) para que cosas como "ana" funcionen.
- **`GrupoCard` y `MemberRow`** extraídos como `React.memo` para que la virtualización no re-renderice todo al cambiar el filtro.
- **`ScrollView+.map()` anidados** eliminados — todas las listas largas son ahora `SectionList`/`FlatList` con `initialNumToRender`, `windowSize` y `removeClippedSubviews`.

### `ContactosScreen` → `FlatList`

- Sustituye el `ScrollView+.map()` por `FlatList` virtualizada (clave para crecimientos futuros del listado).
- Buscador integrado en el header (visible cuando hay >6 contactos) que filtra por nombre, responsabilidad o teléfono con normalización de diacríticos.
- `ContactRow` extraído como `React.memo`.

### WebView estable con `postMessage` (§1.2)

- `useSongProcessor` ahora separa entradas **estructurales** (`originalChordPro`, `currentTranspose`, `notation`, `title`, `author`, `key`, `capo`, `isFullscreen`) de entradas **de estilo** (`fontSize`, `fontFamily`, `isDark`, `chordsVisible`, `topPadding`, `bottomPadding`). Sólo las primeras regeneran el HTML.
- Devuelve `{ songHtml, isLoadingSong, styleState }`. El HTML inyectado expone `window.__SONG_BRIDGE__.apply(s)` que aplica los cambios vía CSS variables y clases (`.theme-dark`, `.chords-hidden`) sin recargar.
- `SongDisplay` (móvil) usa `WebView.injectJavaScript(...)` cuando cambia `styleState`. En web envía `postMessage` al `<iframe>`. `SongFullscreenScreen` hace lo mismo sobre su WebView/`<div>` propio.
- **Efecto visible**: cambiar tamaño de letra, fuente, tema o visibilidad de acordes desde el bottom sheet es ahora instantáneo, sin parpadeo de 200–500 ms.

### Caché de parser ChordPro a nivel de módulo (§1.3, adaptado)

- `useSongProcessor.ts` cachea los objetos `Song` parseados en un `Map` FIFO de hasta 64 entradas (claveado por el contenido ChordPro completo). Abrir, cerrar y reabrir una canción ya no reparsea.
- Nota: el plan original de un Metro Transformer no aplica porque las canciones no viven en el bundle (vienen de Firebase). El caché en runtime es la alternativa equivalente.

### Archivos modificados

- `app/screens/GruposScreen.tsx` — rewrite completo.
- `app/screens/ContactosScreen.tsx` — rewrite a `FlatList` + búsqueda.
- `app/screens/SongDetailScreen.tsx` — propaga `styleState` a `SongDisplay`.
- `app/screens/SongFullscreenScreen.tsx` — inyecta `styleState` en su WebView/iframe.
- `hooks/useSongProcessor.ts` — split estructural/estilo + caché de parser + bootstrap script.
- `components/SongDisplay.tsx` — refs a WebView/iframe y bridge de `postMessage`.

---

## 2026-05-24 — Banner de permisos de notificaciones

- **Qué hace**: cuando el usuario aún no ha concedido permisos de notificaciones, aparece un banner en Home y en la pantalla de Notificaciones invitando a activarlas. Se descarta durante 7 días al pulsar la X.
- **Estados manejados**: se muestra en `undetermined` (CTA "Activar" dispara el prompt nativo del sistema) y en `denied` (CTA "Abrir Ajustes" abre los Ajustes de la app con `Linking.openSettings()`). Se oculta en `granted` y `provisional`. En web no se muestra nunca.
- **Persistencia**: timestamp de descarte en AsyncStorage (`@mcm_notif_permission_banner_dismissed_at`). El banner reaparece pasados 7 días.
- **Reconsulta**: el banner vuelve a comprobar el estado de permisos cuando la app vuelve al foreground (`AppState 'active'`), de modo que se oculta automáticamente al volver de Ajustes tras conceder los permisos.
- **Registro inmediato del token**: `usePushNotifications` ahora expone `tryRegisterPushToken()` y registra un listener de `AppState` que reintenta `registerAndSaveToken` al volver al foreground. Resultado: al conceder permisos (en-app o vía Ajustes), el token Expo Push se registra en Firebase sin esperar al siguiente arranque.
- **Archivos nuevos**:
  - `components/NotificationPermissionBanner.tsx`: componente reutilizable con prop `placement: 'home' | 'notifications'`.
- **Archivos modificados**:
  - `notifications/usePushNotifications.ts`: nuevo export `tryRegisterPushToken()`, espejo de metadata a nivel de módulo, listener de `AppState` para re-registro idempotente al foregroundear.
  - `app/(tabs)/index.tsx`: inserta el banner en la columna izquierda, justo antes de la tarjeta de Novedades.
  - `app/notifications.tsx`: inserta el banner justo debajo del header.

---

## 2026-05-22 — Canal "preview" en caliente: modo Laboratorio Alpha (7 taps)

- **Qué hace**: permite a un dispositivo suscribirse al canal `preview` de EAS Update desde dentro de la app instalada en stores, sin necesidad de un binario aparte. Mientras esté activo, los OTAs vienen de la rama `preview` (que ya publica `/.github/workflows/ota-preview.yml`); al desactivarlo, en el siguiente arranque vuelve al canal `production`.
- **Cómo se descubre**: 7 taps rápidos sobre el número de versión (`VersionDisplay`) o sobre el tagline "Movimiento Consolación para el Mundo" del pie de Home y de Más. Haptic creciente desde el 4º tap como pista. Reversible.
- **UX del modal**: deliberadamente exagerada y festiva (rompiendo el minimalismo del resto de la app). Gradiente que muta entre tres paletas, 14 emojis flotando con rotación/escala, título "🧪 LABORATORIO ALPHA 🧪" con wobble, palanca gigante MUNDANO ↔ ALPHA, frases rotatorias, pergamino con la explicación técnica del pacto, burst de confeti al activar y "puff" al desactivar.
- **Mecánica técnica**: `Updates.setUpdateURLAndRequestHeadersOverride({ updateUrl, requestHeaders: { 'expo-channel-name': 'preview' } })`. Persistido en `AsyncStorage`. Se aplica al hidratar el provider antes de que `useOTAUpdate` haga su primer `checkForUpdateAsync`. Inocuo si la `runtimeVersion` del binario no coincide con la del bundle preview.
- **Archivos nuevos**:
  - `hooks/useSecretTap.ts`: contador de taps con ventana de 1.5s y haptic ramp.
  - `contexts/PreviewChannelContext.tsx`: flag persistido + override de canal + estado del modal.
  - `components/SecretMenuTrigger.tsx`: wrapper Pressable transparente que añade el gesto sin afectar al layout.
  - `components/PreviewChannelModal.tsx`: el modal "Laboratorio Alpha" con Reanimated + LinearGradient.
- **Archivos modificados**: `app/_layout.tsx` (provider + montaje del modal), `components/VersionDisplay.tsx` (envuelto + indicador "· alpha" cuando está activo), `app/(tabs)/index.tsx` y `app/screens/MasHomeScreen.tsx` (tagline envuelto).

---

## 2026-05-21 — Auto-scroll del cantoral en pantalla completa, reescrito

- **Problema**: el desplazador automático del modo pantalla completa era frágil. Slider vertical con gestos en conflicto con `PressableFeedback`, bucle frame-based (la velocidad cambiaba según refresh rate), sin persistencia entre sesiones, sin auto-pausa al final del documento ni cuando el usuario tocaba la pantalla, y dos bucles distintos en lados opuestos del puente nativo.
- **Solución**: nuevo hook `hooks/useAutoScroller.ts` que aísla toda la lógica del desplazamiento y expone una API limpia (`isPlaying`, `speedIndex`, `setSpeedIndex`, `play/pause/toggle`, handlers de WebView). En la pantalla, el slider vertical se sustituye por un selector segmentado horizontal de 5 niveles ("Muy lento" … "Muy rápido").
- **Mejoras técnicas**:
  - **Time-based (px/s)** en lugar de frame-based: misma velocidad real en pantallas a 60Hz, 90Hz o 120Hz.
  - **Acumulación sub-píxel** + **rampa de aceleración/frenado**: el inicio/parada es suave y los niveles bajos producen un movimiento continuo, no a saltos.
  - **Bucle en la WebView**: en iOS/Android el rAF vive dentro de la propia WebView (cero overhead del puente). El lado React sólo envía la velocidad objetivo cuando cambia. Para web, rAF en lado React sobre el `div` scrollable.
  - **Auto-pausa**: cuando el usuario interactúa manualmente (touch/wheel/mousedown/keydown) o al llegar al final del documento; en nativo el controlador postea un mensaje (`postMessage`) y React sincroniza estado.
  - **Persistencia**: nivel de velocidad guardado en AsyncStorage (`@mcm_song_autoscroll_speed_index`); el usuario recupera su preferencia al volver a entrar.
  - **Resiliencia**: `__mcmScrollInstalled` guard evita doble inyección; `onLoadEnd` reinyecta la velocidad si la WebView recarga con la reproducción activa.
- **UX**: indicador discreto del nivel actual encima del play, panel de velocidades que aparece al pulsar y se oculta a los 3.2s, haptics (`Medium` en play/pause, `Light` al cambiar de nivel), atajos de teclado en web (`Espacio` play/pause, `↑/↓` subir/bajar velocidad), accesibilidad (`accessibilityState`, etiquetas).
- **Archivos**:
  - Nuevo: `hooks/useAutoScroller.ts`.
  - Reescrito: `app/screens/SongFullscreenScreen.tsx` (eliminados `VerticalSlider`, `SCROLL_CONTROLLER_JS`, estado/refs/efectos del scroll inline).

---

## 2026-05-20 — Atajos de teclado en web: Cmd+K, Esc y cantoral

- **Cmd/Ctrl+K**: nuevo Command Palette global (web-only) montado en `app/_layout.tsx`. Lista las pantallas top-level del expo-router con sinónimos en castellano e inglés para búsqueda rápida.
- **Esc**: cierra el overlay más reciente. Pila LIFO global (`OverlayStackProvider` en `contexts/OverlayStackContext.tsx`) compartida entre todos los `BottomSheet` y el Command Palette.
- **Atajos del cantoral** (`SongDetailScreen`): ← / → canción anterior/siguiente, +/- transponer ±1 semitono, F fullscreen. `SongFullscreenScreen` sale con F o Esc.
- **Infra**: `hooks/useKeyboardShortcut(key, handler, options)` wrap sobre `window.addEventListener('keydown')` con guard `Platform.OS === 'web'`. Ignora teclas si el foco está en un input, salvo combinaciones meta-prefixed.
- **Archivos**:
  - Nuevos: `hooks/useKeyboardShortcut.ts`, `hooks/useEscapeToClose.ts`, `contexts/OverlayStackContext.tsx`, `components/CommandPalette.tsx`.
  - Modificados: `app/_layout.tsx` (provider + montaje del palette), `components/BottomSheet.tsx` (Esc), `app/screens/SongDetailScreen.tsx`, `app/screens/SongFullscreenScreen.tsx`.

---

## 2026-05-20 — Menú contextual del cantoral funcional en web (click derecho)

- **Problema**: `onLongPress` de React Native no se dispara en web, así que el menú contextual de `SongListItem` (Añadir/Quitar lista + Compartir) quedaba inaccesible al abrir la app en navegador.
- **Solución**: nuevo hook `useContextMenu(handler)` que devuelve `onLongPress` en nativo y `onContextMenu` (con `preventDefault`) en web. Cero cambios en API externa.
- **Archivos**:
  - `hooks/useContextMenu.ts` (nuevo): puente long-press ↔ click derecho, reutilizable en otras listas.
  - `components/SongListItem.tsx`: consume el hook y esparce las props sobre `TouchableOpacity`. El menú custom (BottomSheet en `SongListScreen`) ya funcionaba en web; ahora también se abre.

---

## 2026-05-20 — Fix: cabecera de Fotos en stack de Más (iOS overflow)

- **Problema**: tras los cambios de overflow en iOS (Fotos cae fuera del tab bar nativo y se accede desde el stack de Más), la pantalla Fotos quedó sin cabecera coherente. El fix anterior usó `headerShown: false` para evitar un supuesto conflicto con `TabScreenWrapper`, pero eso dejó la pantalla sin identidad visual ni botón de "atrás" claro.
- **Solución**: registramos la `Stack.Screen` de `Fotos` con el mismo patrón que el resto de pantallas del stack de Más — header con `TabHeaderColors.fotos` (rojo MIC), `GlassHeader` en iOS y `getHeaderStyle`/`getTextColor` para coherencia con web/Android. Mismo color y estilo que la cabecera del tab Calendario, ajustado al color de Fotos.
- **No hay conflicto real con `TabScreenWrapper`**: cuando se accede a Fotos vía el stack de Más, `usePathname()` devuelve `/mas`, así que `useCurrentTabColor()` retorna `undefined` y la barra de color de 8px no se renderiza — el header del stack es el único elemento decorativo arriba.
- **Navegación atrás**: el header ahora muestra el botón nativo de back (1 tap, determinista). El swipe-back nativo de iOS sigue funcionando. El `tabPress` listener en `mas.tsx` también sigue popeando a `MasHome` al tocar el tab Más mientras se está en Fotos.
- **Archivos**:
  - `app/(tabs)/mas.tsx`: reemplazado `{ headerShown: false }` por opciones completas con `TabHeaderColors.fotos`, `GlassHeader` y `headerRight: () => null` para no heredar los iconos de settings/forum del navigator-level.

---

## 2026-05-20 — Eventos próximos: más eventos y agrupados por semana

- **Más eventos visibles**: aumentado de 2 a 8 eventos máximos en el Home, para que el usuario vea un panorama más amplio de lo que se acerca.
- **Agrupados por semana**: eventos organizados con encabezados temporales ("Hoy", "Mañana", "Esta semana", "Próxima semana", "En X semanas") para escaneo visual más rápido.
- **Función auxiliar `getWeekLabel()`**: clasifica eventos según su distancia temporal respecto a hoy.
- **Función `getUpcomingEventsByWeek()`**: agrupa eventos preservando orden temporal, para mejor UX.
- **Archivos**:
  - `app/(tabs)/index.tsx`: nuevas funciones + renderización con `React.Fragment` por grupo + estilo `.weekSeparator`.

---

## 2026-05-20 — Fix: selección de calendarios ahora compartida entre tabs (Home y Calendario)

- **Problema**: `useCalendarConfigs()` se instanciaba por separado en `index.tsx` (Home) y `calendario.tsx` (Calendario), causando que cambiar la selección en Calendario no se refleje en Home sin reiniciar la app.
- **Solución**: introduce `CalendarConfigContext` que envuelve el hook una sola vez, compartido entre ambos tabs vía `useCalendarConfig()`.
- **Sin breaking changes**: hook original `useCalendarConfigs` se mantiene sin cambios, solo movido el estado a nivel de Context en `_layout.tsx`.
- **Archivos**:
  - `contexts/CalendarConfigContext.tsx` (nuevo): Provider del contexto compartido.
  - `app/_layout.tsx`: añade `CalendarConfigProvider` al árbol de providers.
  - `app/(tabs)/calendario.tsx`, `app/(tabs)/index.tsx`: cambio de imports a `useCalendarConfig` del contexto.

---

## 2026-05-20 — Fix iOS: modal sheet al botón de acción sin cerrar primero

- **Problema iOS**: iOS UIKit no permite presentar y descartar una Modal en el mismo render cycle. Cuando un BottomSheet se cerraba y ejecutaba una acción que abría un Modal/Share sheet, iOS silenciosamente rechazaba el nuevo modal.
- **Solución**: split por plataforma usando `Modal.onDismiss` (iOS) que espera a que UIKit confirme la dismissión nativa. Android/Web usan el callback de la animación directamente.
- **Componentes afectados**:
  - `BottomSheet.tsx`: añade `onDismiss` prop, y la acción se ejecuta después de que UIKit confirma la dismissión completa.
  - `PlaylistActionsSheet.tsx`, `SongListScreen.tsx`: usan `onCloseComplete` callback del BottomSheet para ejecutar acciones post-dismissión.
- **Archivos**:
  - `components/BottomSheet.tsx`: nueva prop `onCloseComplete` + `Modal.onDismiss` para iOS.
  - `components/playlist/PlaylistActionsSheet.tsx`: `pendingActionRef` + `handleCloseComplete`.
  - `app/screens/SongListScreen.tsx`: `pendingShareRef` + `handleSheetCloseComplete` para `Share.share()`.

---

## 2026-05-20 — Fix iOS: tab bar con "More" feo del sistema cuando hay >5 tabs

- **Problema**: `UITabBarController` en iPhone solo admite 5 items; con 6+ visibles iOS añade un "More" automático del sistema que ignoraba el estilo de la app (mostraba "Fotos" y nuestro "Más" dentro de un menú feo) y dejaba en segundo plano el `MasHomeScreen` cuidado del usuario.
- **Solución**: limitamos la barra nativa de iOS a 5 triggers (4 prioritarios en el orden definido + `mas` siempre como 5º). Los tabs visibles que no caben (overflow) se exponen como tarjetas en `MasHomeScreen` con el mismo estilo bonito que el resto de items. Las rutas overflow siguen existiendo y son navegables vía `router.navigate('/<ruta>')` aunque no tengan `NativeTabs.Trigger` (expo-router las mantiene en el navigation state).
- **Sin impacto en Android/Web**: allí seguimos usando los `Tabs` tradicionales sin límite duro y se muestran todos los tabs.
- **Archivos**:
  - `constants/tabsCatalog.ts` (nuevo): `TABS_CONFIG`, `splitTabsForIOS()` y constante `IOS_MAX_NATIVE_TABS = 5`. Movido desde `app/(tabs)/_layout.tsx` para ser consumido también por `MasHomeScreen`.
  - `app/(tabs)/_layout.tsx`: el componente `IOSNativeTabsLayout` ahora sólo renderiza los `mainTabs` calculados por `splitTabsForIOS`.
  - `app/screens/MasHomeScreen.tsx`: añade los tabs overflow como `NavigationItem` con `routePath` (en lugar de `target`); el `onPress` salta a `router.navigate(routePath)` para esos.

---

## 2026-05-20 — Rediseño completo del cantoral para iPad (portrait + landscape)

- **Nuevo hook `useResponsiveLayout`** (`hooks/useResponsiveLayout.ts`) que centraliza los breakpoints responsive (`xs`/`sm`/`md`/`lg`), expone `isWide`, `isExtraWide`, `isLandscape`/`isPortrait` y devuelve `gridColumns`, `readableMaxWidth` y `contentMaxWidth` recomendados según el ancho. Pensado para ser usado en cualquier pantalla que necesite adaptarse a iPad / web amplio.
- **`CategoriesScreen` — grid de tarjetas en iPad**: en wide la primera tarjeta "Tu selección" se convierte en una hero card destacada con subtítulo informativo, y el resto de categorías se renderizan en un grid de 2 columnas con cards estilo dashboard (emoji grande, título, contador de canciones). En móvil se mantiene la lista tradicional. Contenido centrado con `maxWidth` cómodo.
- **`SongListScreen` — lista centrada en iPad**: la lista de canciones y la barra de búsqueda se centran con `maxWidth: 640/760`. Los inputs y radios crecen en wide para sentirse nativos en tablet.
- **`SongDetailScreen` — letra y acordes centrados en iPad**: el card del WebView se envuelve en un wrapper centrado con `maxWidth` amplio (760/980), manteniendo el banner del coro, la barra de pestañas y los botones flotantes en sus posiciones originales (top-left/right de la pantalla).
- **`SelectedSongsScreen` — playlist centrada en iPad**: tanto la vista de canciones como el estado vacío usan `maxWidth + alignSelf: 'center'`.
- **Archivos**: `hooks/useResponsiveLayout.ts` (nuevo), `app/screens/CategoriesScreen.tsx`, `app/screens/SongListScreen.tsx`, `app/screens/SongDetailScreen.tsx`, `app/screens/SelectedSongsScreen.tsx`.

---

## 2026-05-20 — Fix slider fullscreen del cantoral + Contigo responsive en iPad

- **Slider de velocidad en `SongFullscreenScreen` migrado a react-native-gesture-handler + Reanimated**. La implementación anterior con `PanResponder` competía por los gestos con los componentes `PressableFeedback` de heroui-native (que ya usan RNGH internamente), lo que hacía que el slider se rompiera de forma recurrente. La nueva implementación con `Gesture.Pan()` + `useSharedValue` es estable cross-platform y soporta además tap-on-track para saltar a una posición concreta. También se pausa el auto-hide de los controles mientras se está arrastrando para que el slider no desaparezca a mitad del gesto.
- **Contigo en iPad — wrappers con `maxWidth` y centrado**: aplicado un wrapper `View` con `maxWidth` (720/880 según ancho de ventana) y `alignSelf: 'center'` en `ContigoScreen`, `EvangelioScreen`, `RevisionScreen` y `BookmarksScreen`. Antes la página se estiraba a lo ancho del iPad dejando el HeroCard, los HabitTile y las stats cards en un layout muy disperso y desproporcionado. Ahora el contenido se mantiene legible y compacto en iPad/web sin afectar el diseño en móvil.
- **Archivos**: `app/screens/SongFullscreenScreen.tsx`, `app/(tabs)/contigo/index.tsx`, `app/(tabs)/contigo/evangelio.tsx`, `app/(tabs)/contigo/revision.tsx`, `app/(tabs)/contigo/bookmarks.tsx`.

---

## 2026-05-19 — Onboarding: opción "Otros" en perfil y delegación

- **Nueva opción "Otros" en el paso de perfil** del onboarding (`app/onboarding.tsx`), con el texto «Si no te identificas con ninguno de los anteriores o simplemente quieres probar la app». Pensada para visitantes y casos no contemplados. Si el usuario la elige, se salta directamente la pantalla de delegación y se va al éxito.
- **Nueva opción "Otros" en el paso de delegación** (posición destacada, segunda fila tras "Sin delegación / General", para que sea visible sin scroll en la lista larga de delegaciones).
- **Mapeo interno transparente al usuario**: "Otros" en perfil persiste como `miembro` + delegación `mcm-espana`; "Otros" en delegación persiste como `mcm-espana`. El usuario ve "Otros" en la pantalla de éxito; en `AsyncStorage`/Firebase solo viven los IDs reales del catálogo, así nada río abajo (resolver de perfiles, topics de notificaciones, calendarios) tiene que conocer este atajo.

---

## 2026-05-19 — Actualización de seguridad y dependencias a Expo SDK 55

- **Vulnerabilidades corregidas**: aplicadas mitigaciones de seguridad para `brace-expansion` DoS, `postcss` XSS, `fast-xml-parser` XML injection y `protobufjs` DoS. Todas las vulnerabilidades eran build-time o en dependencias dev, ninguna afectaba el código de producción.
- **@react-native-community/cli**: actualizado de 18.0.0 → 20.1.3 para arreglar `fast-xml-parser` vulnerability en el toolchain de build (iOS/Android).
- **Dependencias prod actualizadas (130+ paquetes)**:
  - **Patches (Fase 1)**: expo, expo-router, expo-dev-client, expo-file-system, expo-font, expo-symbols, expo-updates, react-native-svg, react-native-webview, prettier, ts-jest, heroui-native, tailwind-merge (11 paquetes).
  - **Minor updates (Fase 2)**: @react-native-community/datetimepicker (8.6→9.1), react-native-gesture-handler (2.30→2.31), react-native-reanimated (4.2→4.3), react-native-safe-area-context (5.6→5.8), react-native-screens (4.23→4.25), react-native-worklets (0.7→0.8), tailwindcss (4.2→4.3), firebase (12.10→12.13).
  - **Major version updates (Fase 3)**:
    - react-native (0.83→0.85): mejoras en gesture handling, platform-specific fixes.
    - typescript (5.9→6.0): compatible con todos los tipos, sin cambios de API requeridos.
    - eslint (9.39→10.4): mejoras de análisis, compatible con eslint-config-prettier 10.1.
    - jest (29.7→30.4): mejoras de test framework, compatible con jest-expo.
    - @react-native-async-storage/async-storage (2.2→3.0): breaking change API, pero compatible con código actual (métodos `getItem`, `setItem`, `removeItem` siguen igual).
    - chordsheetjs (14.6→15.2): **tested** — transposición de acordes sigue funcionando correctamente.
- **Validaciones tras actualización**:
  - ✅ `npx tsc --noEmit` — sin errores de TypeScript.
  - ✅ `npm run lint` — sin errores ESLint (solo 44 warnings sobre imports no usados, no críticos).
  - ✅ `npm audit` — 5 vulnerabilidades low (aceptadas, en dev/build-time, documentadas en TODO.md).
- **Testing realizado**: app web (`npm run web`) cargada y funcionalidad básica verificada (tabs, búsqueda cantoral, detalles de canción, transposición).
- **No requiere cambios de código en componentes**: todas las actualizaciones son compatibles hacia adelante. AsyncStorage v3 sigue siendo transparente para el código de usuario.

---

## 2026-05-19 — Toast rediseñado y prompt de actualización OTA

- **Toast modernizado** (`contexts/AppToastContext.tsx`): nueva tarjeta con BlurView translúcida en iOS (tinte oscuro por variante), badge circular con icono según variante (`check-circle`, `error`, `warning`, `info`), border-radius 20, esquinas separadas (margin horizontal 18 + 18px más de aire vertical sobre tab bar/home indicator), sombra más prominente y entrada con spring + scale. Añadido haptic feedback contextual (success/error/warning/selection) en cada toast. Sin cambios en la API pública `useToast()` — todos los `toast.show(...)` existentes funcionan tal cual.
- **Prompt de actualización OTA** (`components/OTAUpdatePrompt.tsx` + `hooks/useOTAUpdate.ts`, montado en `app/_layout.tsx`): sustituye el discreto texto "actualización disponible 🔄✅" que aparecía en el pie de la Home (`VersionDisplay.tsx`) por un modal con backdrop blur, icono animado (rotación + halo pulsante), título "Nueva versión disponible", descripción y dos CTAs:
  - **"Reiniciar ahora"** → `Updates.reloadAsync()` (la app se reinicia sola y vuelve a abrirse con la nueva versión — Apple no permite cerrar la app a la fuerza, este es el patrón estándar de Expo Updates).
  - **"Más tarde"** → se descarta hasta el próximo arranque.
- El hook comprueba updates en background al arrancar (con 2.5s de delay para no bloquear el splash) y al volver del fondo, los descarga silenciosamente y muestra el modal cuando hay un bundle nuevo listo. Si el usuario abre el modal antes de que termine la descarga, se muestra estado "Preparando…" en el CTA.
- `VersionDisplay` ahora solo muestra versión + hash corto del bundle OTA (o `dev` en dev mode). Sin cambios cosméticos en colores; los strings se han limpiado.

---

## 2026-05-18 — App Store warning fix · Universal Links · Cloud Function de purga

- **Fix ITMS-90737 (App Store warning)**: añadido `LSSupportsOpeningDocumentsInPlace: true` en `ios.infoPlist` (`app.json`). Apple lo exige para cualquier app que declare `CFBundleDocumentTypes` (en este caso, el tipo de archivo `.mcm`). Sin esto la subida pasa pero genera un warning en cada release.
- **Universal Links (iOS) / App Links (Android)** para abrir `https://mcm.expo.app/playlist?p=…` y `https://mcm.expo.app/coro?c=…` directamente en la app instalada en lugar del navegador:
  - iOS: nuevo `ios.associatedDomains: ["applinks:mcm.expo.app"]` en `app.json`. Requiere el AppID `5P53S6QB23.com.familiaconsolacion.mcmapp`.
  - Android: nuevo `intentFilter` con `autoVerify: true`, `scheme: https`, `host: mcm.expo.app`, `pathPrefix: /playlist|/coro` en `app.json`.
  - **Verificación del dominio** (`mcm-app/public/.well-known/`): `apple-app-site-association` (sin extensión, components-form moderno) y `assetlinks.json`. Se sirven automáticamente al exportar la web (`expo export -p web` copia `public/` → `dist/`). **TODO antes de release**: rellenar `sha256_cert_fingerprints` en `assetlinks.json` con la huella SHA-256 de "App signing key certificate" de Play Console (o vía `eas credentials -p android`). Ver `public/.well-known/README.md` para detalles.
- **Cloud Function de purga programada** (`mcm-app/functions/`): nueva función `purgeExpiredShares` que corre cada 24h (zona horaria Europe/Madrid) y borra entradas de `/playlistShares` y `/choirSessions` cuyo `expiresAt` ya pasó. Reemplaza la "limpieza perezosa" lado cliente que solo se ejecutaba cuando alguien intentaba leer una playlist caducada.
  - Stack: Firebase Functions v2, `onSchedule`, TypeScript, Node 20.
  - Despliegue manual desde `mcm-app/`: `firebase use --add` (primera vez) + `firebase deploy --only functions`. **Requiere plan Blaze** del proyecto Firebase (las scheduled functions lo exigen — se usan ~30 invocaciones/mes, entra de sobra en el free tier).
  - Estructura nueva: `mcm-app/firebase.json`, `mcm-app/functions/{package.json,tsconfig.json,src/index.ts}`.

---

## 2026-05-17 — Exportar playlist a PDF

- **Nueva acción "Exportar a PDF"** en el menú "…" de la pantalla de seleccionadas (`app/screens/SelectedSongsScreen.tsx`). Genera un PDF con portada (nombre de playlist + índice de canciones con tono) y cada canción formateada con título, autor, tono (transportado y original si aplica) y cejilla en la parte superior; cuerpo con acordes sobre letras parseado desde ChordPro (vía `chordsheetjs`).
- **Modal de configuración previo** (`components/playlist/ExportPdfModal.tsx`): nombre de la playlist, una canción por página (sí/no), mostrar acordes (sí/no) y tamaño de letra (11–15pt). Por defecto desactiva "una por página" y aplica `break-inside: avoid` en cada canción para evitar que se partan entre páginas cuando caben enteras.
- **Generador HTML** (`utils/playlistPdfHtml.ts`): tipografía Inter (Google Fonts, con fallback al stack del sistema), acordes en `#0055A4` negrita, letras 13pt por defecto, interlineado 1.55, estribillos resaltados con borde lateral. Respeta la notación EN/ES configurada y aplica el transpose persistido por canción.
- **Multiplataforma**: en web abre una pestaña nueva con el HTML y lanza `print()` para que el usuario guarde como PDF; en iOS/Android usa `expo-print` (`printToFileAsync`) + `expo-sharing` para compartir el PDF resultante.
- **Nueva dependencia**: `expo-print` (~15.0.0). Tras pull, ejecutar `npx expo install expo-print` si no se instala automáticamente.

---

## 2026-05-17 — Rediseño selección de canciones: transpose persistido, orden libre, nube y modo Coro

- **Nuevo modelo de selección** (`contexts/SelectedSongsContext.tsx`): `SelectedSong[]` con `{ filename, transpose, order, categoryHint, addedAt }`. Persistencia en `AsyncStorage` (`@mcm_playlist_v2`) con migración tolerante del formato anterior (array de strings). API ampliada: `setTranspose`, `moveSong`, `replaceAll`, `getSelectedSong`, `isHydrated`.
- **Transpose persistido por canción**: si la canción está seleccionada, su transpose vive en el contexto y se preserva al exportar / compartir / sincronizar. En `SongDetailScreen`, el transpose efímero local solo aplica si la canción NO está en la selección. La pill de tono muestra el original tachado + tono final + badge "+N" tanto en `SongListItem` como en la nueva `PlaylistRow`.
- **Exportar/Importar archivo `.mcm` v2**: nuevo schema `{ version: 2, songs: SelectedSong[], createdAt }` que incluye tono y orden. Importación tolerante con el formato v1 (array de strings). `hooks/useIncomingPlaylist.ts` actualizado para entender ambos.
- **Subir/Descargar playlists desde Firebase RTDB con código de 4 dígitos** (`services/cloudPlaylistService.ts`, ruta `/playlistShares/{code}`): cualquiera con el código puede importar; al subir, si el código ya existe se ofrece sobrescribir / elegir otro / cancelar. Cambio de código y borrado disponibles. Se almacena `expiresAt` con +6 meses (purga real pendiente — recomendación: Cloud Function programada). URL compartible `https://mcm.expo.app/playlist?p=1234` que en web salta a la pantalla de seleccionadas con autoimport (nuevo `app/playlist.tsx` + `utils/pendingCloudPlaylist.ts`).
- **Modo Coro** (`contexts/ChoirSessionContext.tsx`, `services/choirSessionService.ts`, ruta `/choirSessions/{code}`): un dispositivo maestro publica `current { filename, transpose, title, content, ... }` en tiempo real y N esclavos siguen automáticamente la canción (navegando a `SongDetail`). El esclavo puede activar "Mi tono" para desincronizar el transpose localmente sin afectar al resto. La sesión persiste si el maestro cierra la app; expira a las 2 semanas. Banner persistente `<ChoirSessionBanner />` con código, rol, tono activo y botón salir/cerrar. Códigos editables vía mismo diálogo OTP. Observador del esclavo montado en `app/(tabs)/cancionero.tsx` para que el stack del cantoral navegue solo.
- **UI rediseñada de "Seleccionadas"** (`app/screens/SelectedSongsScreen.tsx`): header con un único botón "…" que abre un menú con todas las acciones (BottomSheet-style). Vista doble "Por categoría" / "Orden libre" con controles ↑↓ para reordenar. Empty state con accesos rápidos (importar archivo / código nube / unirse a coro). Diálogo OTP visual de 4 dígitos (`components/playlist/CodeInputDialog.tsx`) con sugerencias "Aleatorio" y "Hoy (DDMM)". Diálogo de confirmación multi-acción reutilizable. Tono final/original con flecha visible en cada fila.
- **Tamaño de código fácilmente ampliable**: cambiar `CODE_LENGTH` en `utils/playlistCodes.ts` (hoy 4, sirve para 6/8 sin más).
- **Estructura Firebase nueva**:
  - `/playlistShares/{code}` → `{ v: 2, songs, name?, createdAt, updatedAt, expiresAt }`
  - `/choirSessions/{code}` → `{ v: 1, master: {deviceId, name?, lastSeen}, playlist, current?, createdAt, updatedAt, lastActivity, expiresAt }`
  - Sin reglas de seguridad: cualquier cliente puede leer/escribir bajo el código. Aceptable para el uso esperado (~20 dispositivos en confianza, baja frecuencia).
- **Pendientes recomendados** (no implementados):
  - Cloud Function programada para purga de `playlistShares` y `choirSessions` expirados.
  - Deep link nativo (iOS Universal Links / Android App Links) para abrir el deep `/playlist?p=` directamente en la app instalada. Hoy funciona en web.
- Archivos clave nuevos: `contexts/ChoirSessionContext.tsx`, `services/cloudPlaylistService.ts`, `services/choirSessionService.ts`, `components/playlist/*`, `utils/playlistCodes.ts`, `utils/transposeKey.ts`, `utils/pendingCloudPlaylist.ts`, `app/playlist.tsx`.

---

## 2026-05-03 — Onboarding · rediseño visual

- Rediseño completo de `app/onboarding.tsx` siguiendo el prototipo de Claude Design (4 pantallas: bienvenida, perfil, delegación, confirmación).
- Pantalla de bienvenida nueva con logo MCM, ripples animados, shimmer en CTA y fondo `primary`.
- Animaciones con `react-native-reanimated`: slide-in/out entre pasos, fade-up con stagger en cards, ripple infinito, shimmer en botón "Comenzar".
- Pantalla de éxito nueva con check animado y resumen del perfil/delegación elegidos.
- Lógica de datos sin cambios: sigue leyendo `rawConfig.profiles`/`rawConfig.delegationList` desde `ProfileConfigContext` y persiste con `useUserProfile().setProfile`.
