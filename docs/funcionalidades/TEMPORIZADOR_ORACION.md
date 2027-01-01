# Temporizador de oración (Contigo)

Un rato de oración con temporizador y campana, dentro de Contigo. Idea de Ade
(noviembre de 2026), inspirada en el temporizador de Insight Timer: «la base
para meditar es el temporizador con el gong».

Se entra desde la portada de Contigo («Empezar un rato de oración») y desde
arriba de «Mi rato de oración» (solo para hoy). Ruta:
`app/(tabs)/contigo/temporizador.tsx`.

## Qué hace

1. **Preparar** (paleta de Contigo, claro u oscuro):
   - **Duración**: de 1 a 120 minutos. El «más/menos» va de uno en uno hasta 10
     y de cinco en cinco después; botones rápidos de 5, 10, 15, 20 y 30.
   - **Sonido de la campana**: Cuenco, Gong, Campana, Cristal o Vibración (sin
     sonido). Al tocar uno, suena para escucharlo. La vibración es la del
     sistema (`utils/prayerVibration.ts`): un toque al empezar, tres al
     terminar; solo llega con la app delante.
   - **Volumen**: Suave, Medio (de serie) o Fuerte, sobre el volumen del móvil
     (`VOLUME_GAIN` en `utils/prayerTimer.ts`: 0,3 · 0,55 · 1). Suena al
     cambiarlo, para que la campana no dé un susto.
   - **Fondo**: Silencio, Brisa (rumor grave que va y viene) o Naturaleza
     (un arroyo de fondo y algún pajarillo). Hasta el 13/12/2026 había
     «Lluvia fina», que se hacía demasiado fuerte para orar: quien la tenía
     elegida pasa sola a Naturaleza (`RETIRED_AMBIENTS`).
   - **Para acomodarte**: empezar ya, 10 s o 30 s antes de la primera campana.
   - **Campana a mitad**: no, o una campanada suave cada 5, 10 o 15 minutos.
   - **Pantalla encendida durante el rato** (encendido de serie). Solo se
     ofrece donde hace falta (`utils/prayerCapabilities.ts`): en binarios de
     antes de la 2.7 (sin audio en segundo plano) y con «Vibración» (que no
     llega con el móvil bloqueado). Desde la 2.7, con sonido, no sale.
   - Todo se recuerda para la próxima vez.
2. **El rato** (siempre de noche, también en modo claro): un halo dorado que
   respira despacio (5 s inspirar, 5 s espirar; quieto con «reducir
   movimiento»), el anillo de puntos de Contigo que se va llenando, el tiempo
   que queda y la **frase del día** debajo. Pausa / seguir y «Terminar». Sin
   cabecera ni gesto de «atrás».
3. **Final**: una campanada al empezar, y tres al terminar, cada una más suave.
   Los minutos **se apuntan solos** en la oración de hoy y **se suman** a lo que
   ya hubiera (un rato por la mañana y otro por la noche). Después,
   «¿Qué te llevas de tu oración?» con la **rueda de emociones**
   ([RUEDA_EMOCIONES.md](RUEDA_EMOCIONES.md)); cada cambio se guarda al momento. Si se corta antes, se
   apunta lo rezado; menos de medio minuto no se apunta.

## Los sonidos: sintetizados, sin grabaciones

`utils/prayerSounds.ts` calcula cada campana muestra a muestra (síntesis
aditiva: parciales inarmónicos que se apagan cada uno a su ritmo, con
«batidos» que dan el vaivén del cuenco, más un golpe de mazo de ruido
filtrado). Los fondos van en bucle cosido sin costura: la brisa es ruido
marrón (16 s); la naturaleza (24 s) es un arroyo —ruido rosa muy filtrado, a
un nivel fijo (`STREAM_RMS`), con burbujas— y pajarillos lejanos cada 3–7 s
(silbidos que bajan, trinos y «fiu-fiu»). Un test vigila que la naturaleza no
suene más fuerte que la brisa.

- Igual en iOS, Android y web; sale por **OTA**; no pesa nada.
- Largos pero no eternos: el 3/12/2026 se acortaron un 25 % (cuenco y gong
  ~12 s, cristal ~11 s, campana ~8 s). Los WAV del aviso nativo (rama 2.7) se
  regeneran con el script de abajo.
- Render de todo en menos de un segundo; se hace una vez y queda en memoria.
- Para escucharlos sin abrir la app:
  `node scripts/generate-prayer-sounds.js <carpeta> --preview`.
- Retocar un sonido = tocar sus parciales en `PRAYER_SOUNDS`. Los tests
  (`__tests__/prayerSounds.test.ts`) comprueban que no satura, que se apaga y
  que el bucle no tiene costura.

La reproducción (`services/prayerTimer/audio.ts`) va sobre
`react-native-audio-api`, como el metrónomo. Las campanas se programan en el
**reloj del audio**, no con `setTimeout`: un tirón de la interfaz no las mueve.

## El tiempo: reloj de pared

`utils/prayerTimer.ts` (lógica pura, `__tests__/prayerTimer.test.ts`) guarda
instantes (`startedAt`, `pausedAt`, `pausedMs`), no segundos contados. Si el
móvil se bloquea o la app va al fondo, al volver el rato está donde debe. El
rato en curso se guarda en AsyncStorage (`@contigo_prayer_timer_session`): si
la app se cierra a mitad, al volver a entrar se retoma (si es de hoy y no lleva
más de tres horas en pausa).

## Con el móvil bloqueado

**Binario 2.6 (lo que sale por OTA):** el sistema duerme el audio de la app en
segundo plano, así que la campana final no sonaría con el móvil bloqueado. Dos
remedios:

- **Pantalla encendida** (de serie): usa el módulo nativo de `expo-keep-awake`
  **si está en el binario** (`utils/screenAwake.ts` pregunta con
  `requireOptionalNativeModule`; viene dentro de `expo`, pero no está en nuestro
  `package.json`, así que no se da por hecho). En web, la Screen Wake Lock API.
- **Aviso local** al irse la app al fondo, para la hora del final
  (`services/prayerTimer/notice.ts`, id `contigo-oracion-fin`, canal de los
  recordatorios de Contigo). Al volver se quita. Al tocarlo, vuelve al
  temporizador. Solo si ya hay permiso de notificaciones.

**Binario 2.7 (en `main` desde el 3/12):** audio en segundo plano (las campanas
y el fondo suenan con el móvil bloqueado), el gong elegido como sonido del
aviso (`assets/sounds/oracion_<sonido>.wav`; se quita si la app sigue viva,
para que no suene dos veces), una **Live Activity** con la cuenta atrás en la
pantalla de bloqueo y la Dynamic Island, y en Android la notificación de
reproducción con progreso y «pausa / seguir». Detalle y pasos de la build en
`docs/planes/PLAN_LIVE_ACTIVITIES.md` §5-bis (Uso C).

**Quién hace sonar el final (desde la 2.7).** Al irse la app al fondo se
programa SIEMPRE el aviso de fin. Si la app sigue viva, en los últimos 3 s mira
si la campana va a sonar de verdad (`bellAudioState` en
`utils/prayerCapabilities.ts`) y solo entonces quita el aviso:

| Qué ve            | Qué significa                                    | Qué hace                                  |
| ----------------- | ------------------------------------------------ | ----------------------------------------- |
| `ok`              | el audio corre, va a su hora y tiene volumen     | quita el aviso: suena la campana          |
| `wake`            | el audio está parado (llamada, Siri, otra app)   | intenta reanudarlo cada 2 s; aviso puesto |
| `rearm`           | estuvo parado y el reloj se quedó atrás (`lag`)  | reprograma las campanas; aviso puesto     |
| `quiet`           | volumen multimedia por debajo del 20 %           | aviso puesto y «Sube el volumen…»         |
| `silent`          | campana «Vibración»                              | aviso puesto (sin sonido)                 |

Si la campana falla con el aviso ya quitado, se da en el momento. Reglas que
costaron un final en silencio:

- **No te fíes de `ctx.state`** (Audio API 1.0.x): cuando iOS para el audio sigue
  diciendo `running`. Lo único que no miente es que `currentTime` avance
  (`isRunning` en `services/prayerTimer/audio.ts`).
- **`mixWithOthers`**: sin él, cualquier app que ponga sonido nos quita el audio
  y desde el fondo iOS no deja recuperarlo. A cambio, la música sigue sonando.
- **Al acabar no se cancela el aviso que va a sonar**: sale en ese mismo instante.
- La sesión de audio es una para toda la app: se pide y se suelta con
  `services/audioSession.ts`, no con `setAudioSessionActivity(false)`.

**Cuándo sigue sin sonar.** Si iOS cierra la app del todo (o la cierras tú), o si
el rato acaba en plena llamada, solo queda el aviso, y ese NO suena con el móvil
en silencio o en un modo de concentración: lo decide iOS. La campana de la app
sí suena en silencio. Saltarse eso pide AlarmKit (iOS 26, código nativo). En
Sentry Logs, «[oración] el rato ha acabado sin campana» dice cuántas veces pasa
y por qué (`motivo`, `tardeS`).

## Datos

- Configuración: `@contigo_prayer_timer_prefs` (`PrayerTimerConfig`). Local.
- Rato en curso: `@contigo_prayer_timer_session` (`PrayerSession`). Local.
- Lo apuntado: los hábitos de Contigo (`ContigoHabitsContext.setPrayerDone`),
  que ya se sincronizan con la cuenta.

## Ideas para más adelante

- Contador anónimo «N personas del MCM están rezando ahora» sobre este mismo
  temporizador (idea de Ade, aparcada: ver `docs/planes/BACKLOG.md` §N).
- Preajustes con nombre («Laudes 10′», «Adoración 30′»).
- Oración guiada por audio para grupos (aparcada, falta contenido).
