# Modo Carismochito

> Documento **vivo**: describe cómo funciona hoy. El plan que lo construyó está
> archivado en [`../planes/archivo/PLAN_CARISMOCHITO.md`](../planes/archivo/PLAN_CARISMOCHITO.md).

## El modo

> **Hoy está cerrado para todo el mundo** (ver «El interruptor» más abajo): lo
> que sigue describe cómo funciona cuando está abierto.

- **Se activa agitando el móvil 5 veces** (un medidor de carga sobre la barra
  de pestañas) → cuenta atrás de 3 s (rayos que giran, una onda por segundo,
  la mascota temblando cada vez más) → **el despertar**: el fondo estalla,
  Carismochito sale disparado hacia la cámara, explosión de partículas y la app
  ya está verde. Se recuerda al reabrir la app.
- **El icono del launcher no se cambia solo** (10/12/2026, decisión de Izan):
  tras la explicación de la primera vez, o al acabar el despertar las demás,
  sale «¿Cambiar también el icono de la app?» con los dos iconos. «Dejar el
  normal» (o cerrar) no lo toca. La respuesta se guarda
  (`@carismochito_icon`) y se cambia desde la explicación del modo («Poner el
  icono de Carismochito» / «Volver al icono normal»). Quien lo activó antes
  de la pregunta conserva el icono que tenía. Sin icono alternativo en el
  móvil (web, build vieja) no se pregunta.
- La primera vez sale una **explicación** del modo; después se reabre tocando el
  aviso flotante o el **logo verde de Inicio** (con el modo puesto, el logo de
  la cabecera pasa a ser un botón).
- **Para salir**: un par de sacudidas fuertes (con 3 s de margen entre una y
  otra) → pide confirmación; o «Salir del modo» en la explicación, para quien
  no puede agitar el móvil (p. ej. con el iPad sobre el atril). Al salir, el
  icono del launcher vuelve al normal también en Android.
- Mientras está activo, **Carismochito se asoma por los bordes** de vez en
  cuando. Cada asomada se sortea entera (`utils/carismochitoPeek.ts`): borde
  (laterales, abajo y, menos, arriba boca abajo; nunca el mismo dos veces
  seguidas), punto del borde, inclinación, tamaño, cuánto se queda y cuánto
  tarda en volver (casi siempre 40-110 s, a veces 18-35 s y alguna vez vuelve
  a los 3-5 s; con la caza, más a menudo). Con la caza no sale el mismo
  Carismochito dos veces seguidas. No sale en las pantallas de lectura y presentación:
  evangelio, oración, Revisión, la hoja de canción, canción a pantalla
  completa, materiales y profundiza (`hooks/useSuppressCarismochito.ts`, que va
  por foco de pantalla). En esas pantallas el acelerómetro **también se
  pausa**: agitar el móvil mientras se lee o se canta no activa ni apaga el
  modo.

- **Estilo cómic** (rediseño del 10/12/2026, a petición del usuario: nada de
  neón ni degradados «de IA»). Carismochito es un dibujo de tinta y color
  plano, y el modo habla igual: contornos de tinta, **sombras duras
  desplazadas** (otra caja de tinta detrás, sin desenfoque), estrellas de golpe
  con onomatopeyas («¡ZAS!», «¡PAM!»…), líneas cinéticas de manga que hierven y
  tramas de puntos. Las piezas están en `components/CarismochitoComic.tsx`
  (`ComicPanel`, `ComicStar`, `ComicLettering`, `SpeedLines`, `Halftone`) y los
  colores en `CarismoColors.ink`, `paper` y `pow`. Cuenta atrás en viñeta con
  el número rotulado, despertar con «¡ZAS!» y la página que se arranca, aviso
  «¡Activado!» que cae y se menea, medidor de casillas y diálogos de papel que
  caen torcidos (estos con el `Animated` de RN porque viven en un `Modal`).
- **Al atrapar uno**: estrella con onomatopeya según la rareza y una viñeta
  arriba («¡Uno nuevo!» / «¡Atrapado!», rareza, cuántos llevas) con el botón
  **«Ver colección»**; tocar la viñeta entera también abre la colección
  (`/carismochito?nuevo=<id>`), que baja hasta ese y le pega «¡NUEVO!»
  (`components/CarismochitoCatchCard.tsx`).
- **En la colección**, tocar uno encontrado lo abre **en grande**
  (`components/CarismochitoBigView.tsx`: el dibujo a todo lo ancho, rareza,
  pista, cuántas veces y la fecha del primero).
- **Animaciones**: todas en el hilo de UI (Reanimated), solo transform y
  opacity, y con «Reducir movimiento» se quedan en fundidos (sin líneas,
  temblor, ondas ni partículas). Las partículas son propias
  (`components/CarismochitoFx.tsx`: un solo valor animado por explosión);
  `react-native-confetti-cannon` ya no se usa aquí (solo en el Wordle
  congelado).

Código: `contexts/CarismochitoContext.tsx` (la máquina de estados),
`components/CarismochitoOverlay.tsx` (cuenta atrás, asomadas, captura, aviso),
`components/CarismochitoAwaken.tsx` (el despertar),
`components/CarismochitoFx.tsx` (partículas, ondas, rayos),
`components/CarismochitoComic.tsx` (piezas de cómic),
`components/CarismochitoCatchCard.tsx` (aviso de captura),
`components/CarismochitoChargeDots.tsx` (medidor de carga),
`components/CarismochitoDialogs.tsx`, `components/CarismochitoMascot.tsx`.

## El interruptor (cerrado por defecto) — decisión del 2026-11-06

Carismochito **está bloqueado para todo el mundo** hasta el **25.º aniversario
(2027)**, que es cuando se quiere lanzar. No es un modo escondido: es una
función completa (modo de agitar, caza y colección) con un interruptor general
que se abre o se cierra **sin build ni OTA**.

El interruptor es `global.carismochito` en `/profileConfig`
(contrato: `docs/contratos/PANEL_PERFILES.md` §1.10; lógica pura en
`utils/carismochitoGate.ts`, hook en `hooks/useCarismochitoAvailable.ts`):

| Valor | Modo normal | Laboratorio Alpha encendido |
| --- | --- | --- |
| `"off"` | Cerrado | Cerrado |
| `"alpha"` (o ausente) | **Cerrado** | **Abierto** |
| `"all"` | Abierto | Abierto |

- **Para cerrarlo a todo el mundo ahora**: dejarlo en `"alpha"` (o ausente) —
  que es el estado normal— y no abrir nadie el Laboratorio. `"off"` lo cierra
  también para los probadores.
- **Para lanzarlo en 2027**: poner `global.carismochito = "all"` en Firebase
  (`profileConfig/data/global`). Un solo cambio, sin build. Para volver atrás,
  `"alpha"` u `"off"`.
- **Cerrado = no existe**: agitar no hace nada, el logo de Inicio no es un
  botón, no se asoma, la colección redirige a Inicio. Y **se apaga a quien lo
  tuviera activo**: al detectar el interruptor cerrado (ya con la configuración
  y el modo tester leídos; antes no se toca nada) se resetea el modo EN
  SILENCIO (sin háptica ni diálogos), se quita el tema verde y se devuelve el
  icono del launcher al normal.
- **En el canal preview**, con el modo tester encendido, todo está disponible
  con `"alpha"`: **sin toques escondidos** (se retiró el de 5 toques en el título
  del laboratorio y el interruptor propio de la caza). Dentro del Laboratorio
  Alpha, el panel «Caza de Carismochitos» sale solo y ofrece ver la colección,
  hacerlo aparecer ya, **completar la colección** (con la contraseña fija
  «coco», para probar; decisión del usuario del 10/12/2026) y empezar de cero
  (con un segundo toque en el mismo botón: el `Alert` de antes no salía desde
  el `Modal` del laboratorio).

### Qué incluye (todo junto, sin partes ocultas)

- Modo de agitar 5 veces, cuenta atrás, tema verde, icono del launcher.
- La **caza**: se asoma más a menudo (20-45 s) y más rato (3 s), en **19
  variantes** dibujadas (10/12/2026) sorteadas por peso: común (el de siempre
  y los pañuelos MIC, verde y amarillo), poco común (campista, playero,
  músico, navideño), raro (esquiador, Rey Mago, petardero, peregrino, de
  Pascua), muy raro (los de sitios: baturro, danzante de Villacañas, chulapo,
  huertano, magdalenero) y legendario (superhéroe). **Tocarlo lo atrapa**:
  vibración, sale del escondite de un salto, gira hasta desaparecer, onda y
  chispas (más y con doble onda desde raro) y un toast.
- Los dibujos van en `assets/carismochitos/<id>.webp` (1024 px de alto, para que no se vean borrosos en grande ni al crecer en la captura; `allowDownscaling={false}` en `CarismochitoMascot`) y se
  enlazan en `constants/carismochitoArt.ts`; un test falla si una variante se
  queda sin dibujo. Los originales grandes y los prompts con que se generaron
  están en los archivos del proyecto (`carismochito/`). Las variantes de
  paleta de antes (de campo, celeste, COM, LC, nocturno, dorado) se quitaron:
  sus ids no se reutilizan (`verde` y `rojo` sí siguen, ahora con dibujo).
- La **colección** (`app/carismochito.tsx`): anillo de progreso, contador y una
  ficha por variante (silueta mientras no la has encontrado). Redirige a Inicio
  si el interruptor está cerrado.

## Plan para 2027 (25.º aniversario)

Pendiente de definir con Izan — esto es el esqueleto para no perder el hilo:

1. **Abrir el interruptor** (`"all"`) coincidiendo con la fecha del
   aniversario. Antes, probarlo en alpha con los probadores.
2. **Dónde se enlaza la colección**: en Ajustes → Perfil, **debajo de «Mi
   pañuelo»**, la fila «Mis Carismochitos» (con «N de 19 encontrados»), solo
   con el interruptor abierto (10/12/2026). También desde el panel del
   Laboratorio y la explicación del modo.
3. **Dónde vivirá a la larga**: junto al pañuelo virtual, en la vista de
   perfil — ver `docs/funcionalidades/PANUELO.md` («Dónde debería vivir»).
4. **Medallas 3D**: ya son una clase de pieza del pañuelo virtual
   (`docs/funcionalidades/PANUELO.md`). El experimento «Medallas en 3D» del
   Laboratorio sigue ahí como visor suelto.
5. Revisar si hace falta build nativo (iconos del launcher, p. ej.) con
   antelación a la fecha: el icono alternativo solo existe desde la build 2.1.

### Datos

```
AsyncStorage  @carismochito_collection     { <variantId>: { count, firstAt } }
AsyncStorage  @carismochito_collection_owner   De qué cuenta es (la de otra, en @carismochito_collection:{uid})
RTDB          users/{uid}/carismochitos/{variantId} = { count, firstAt }
```

- Sin sesión se guarda solo en el móvil (la pantalla lo avisa).
- Con sesión se fusiona con la nube por el **máximo** de cada variante (no la
  suma: abrir la app no duplica). Lo que el móvil lleve de más se sube.
  Mientras no se haya podido leer la nube no se sube nada: un «1» de un móvil
  nuevo pisaría los que ya hubiera.
- La regla de RTDB que lo cubre es la de `users/$uid` (solo el dueño).
- **Los `id` de variante son contrato** (`utils/carismochitoCollection.ts`): se
  pueden añadir variantes o cambiar pesos y nombres, pero no renombrar ni
  reutilizar un `id`.

Código: `utils/carismochitoCollection.ts` (puro: catálogo, sorteo, fusión),
`contexts/CarismochitoHuntContext.tsx`, `components/preview-channel/CarismochitoLabPanel.tsx`,
dibujos en `constants/carismochitoArt.ts`.

Analítica: `carismochito_activado` y `carismochito_atrapado { rareza, nuevo }`.

## Lo que queda por decidir

- La fecha exacta de apertura en 2027 y dónde se enlaza la colección (ver «Plan
  para 2027» arriba y `docs/planes/BACKLOG.md`).
- Si el interruptor se enseña algún día en el Panel (mcmpanel) en vez de
  cambiarlo a mano en la consola de Firebase.
