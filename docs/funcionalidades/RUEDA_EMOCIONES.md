# Rueda de emociones (Contigo, después de rezar)

> Sustituye a las cinco emociones de «¿Cómo ha ido tu oración?». Sale en
> **«Mi rato de oración»** (`app/(tabs)/contigo/oracion.tsx`) y al **final del
> temporizador** (`components/contigo/prayer-timer/TimerResult.tsx`).
> Primera versión: 2026-12-16.

## Qué ve la persona

La pregunta es **«¿Qué te llevas de tu oración?»**.

**En la página** (oración y final del temporizador) solo hay una tarjeta:
«Elige en la rueda» con una rueda pequeñita, o, si ya hay algo, las palabras
elegidas como chips (la principal con el icono de su familia) y «Cambiar».
La rueda NO va dentro de la página: apretada en una tarjeta era fea, se
salía por detrás de «Listo» y peleaba con el scroll (2026-12-16, rehecha
tras probarla).

**Al tocarla se abre a pantalla completa** (modal deslizante, siempre de
noche como el temporizador), copiando el **prototipo A** del lienzo
«Ruleta emocional»:

1. **Arriba**: cerrar y el **buscador**, que busca en las tres capas a la
   vez, sin tildes ni mayúsculas («agrade» → Agradecimiento, «cabreado» →
   Rabia). Mientras se escribe, la nube se cambia por los resultados.
2. **La familia** bajo la marca: nombre grande en su color, con flechas
   para pasar a la anterior/siguiente, su frase corta y cuántas emociones
   tiene. Detrás, un brillo de su color que se funde al girar.
3. **La nube**: sus emociones (2.º nivel) como burbujas que flotan
   despacio (quietas con «reducir movimiento»). Ninguna palabra se parte:
   la letra se ajusta a la más larga.
4. **«Me quedo con «Familia»»**: guarda la familia tal cual (se puede
   guardar en cualquier nivel).
5. **La rueda**, enorme y asomando desde abajo. Se gira con el dedo, con
   inercia, y se para sola en el gajo bajo la marca (`springs.snap`). También
   se puede tocar un gajo. Cada cambio de familia da la háptica de
   selección.
6. **La hoja** de una burbuja: la palabra, una **«i» pequeña** que enseña su
   frase solo si se pide, **«Afina un poco más»** (los matices, 3.er nivel) y
   **«Me siento así»**.
7. **«Hoy, en tu oración, te llevas»**: la principal en grande; con más de
   una, chips (tocar una la hace principal, la × la quita). «Añadir otra
   emoción» hasta tres y «Listo».

### Por qué la rueda gira bien (no tocar sin leer)

- El gesto va en un contenedor **quieto**: si va en la vista que gira, las
  coordenadas del dedo giran con ella y el giro se realimenta (la primera
  versión «se liaba»).
- Se usan coordenadas **absolutas** (`absoluteX/Y`) contra el centro medido
  con `measureInWindow` (al colocarse y cuando el modal termina de entrar,
  `onShow` → `measureTick`): en web las locales son las del trozo de SVG que
  se toca.
- `WheelDial` está memorizada y el gesto se crea una vez: `onIndex` y
  `onTouched` tienen que llegar estables (`useCallback`). El resaltado de
  gajos y nombres se calcula en el hilo de UI a partir del giro.

## Las decisiones (votación del 2026-12-15)

Se votaron 14 puntos en la página «Ruleta de emociones: decidimos». Solo votó
una persona, así que salió su voto en cada uno (con sus comentarios):

| # | Punto | Decisión |
| - | ----- | -------- |
| 1 | Forma | Rueda que gira + nube de burbujas |
| 2 | Vocabulario | Alma Serra **+ palabras de oración**: Consuelo (con Cercanía de Dios y Alivio) en Calma; Desolación (con Sequedad y Lejanía de Dios) en Tristeza |
| 3 | Hasta dónde bajar | Libre: se guarda en cualquier nivel |
| 4 | Una o varias | Hasta tres; **la primera es la principal** |
| 5 | Pregunta | «¿Qué te llevas de tu oración?» |
| 6 | Frases | Solo bajo una «i» pequeñita (se notaban «muy IA» a la vista) |
| 7 | «/a» | Se dejan como en la rueda (Enérgico/a…) |
| 8 | Matices raros | Se retocan (ver abajo) |
| 9 | Colores | Paleta pastel nueva, armónica (no votado; comentario: «visualmente impecable») |
| 10 | Nombres | Ira y Asco (antes Enfado y Disgusto) |
| 11 | Buscador | Desde el primer día |
| 12 | IA que adivina la palabra | No |
| 13 | Pregunta ignaciana después | **Pendiente**: «déjalo por hacer, ya pensaremos» |
| 14 | Dónde | Oración y temporizador |

Retoques del punto 8: Agradecimiento llevaba Compasión/Autocompasión (pasan a
Pacífico/a y Seguridad; ahora lleva Bendecido/a y Reconocimiento);
«Provocación» salía dos veces (en Alegría › Poder ahora es **Desafío**);
**Abstinencia → Evitación** y **Locura → Descontrol**; la errata
«Exhaltación» ya estaba corregida.

## Dónde vive cada cosa

| Qué | Fichero |
| --- | ------- |
| Vocabulario (7 familias · 46 emociones · 94 matices, con frase y claves de búsqueda) | `mcm-app/constants/emotionWheel.ts` |
| Ids, búsqueda, máximo de tres, principal, compatibilidad | `mcm-app/utils/emotionWheel.ts` |
| La tarjeta de la página y el modal | `mcm-app/components/contigo/emotion-wheel/EmotionWheel.tsx` |
| La pantalla completa (familia, nube, buscador, resultados) | `mcm-app/components/contigo/emotion-wheel/EmotionWheelScreen.tsx` |
| La hoja «Me siento así» y «Hoy te llevas…» | `mcm-app/components/contigo/emotion-wheel/EmotionWheelSheets.tsx` |
| La rueda que gira (gesto, inercia, geometría) | `mcm-app/components/contigo/emotion-wheel/WheelDial.tsx` |
| Colores de las familias | `PRAYER_EMOTIONS` en `mcm-app/components/contigo/theme.ts` |
| Tests | `__tests__/emotionWheel.test.ts`, `__tests__/contigoScreens.test.tsx` |

## Cómo se guarda (y compatibilidad)

En el registro del día (`DayRecord`, AsyncStorage + `users/{uid}/contigo/habits/{fecha}`):

- `prayerFeelings`: **nuevo**, lista de hasta tres ids. El id es la palabra
  sin tildes ni «/a», en minúsculas y con guiones (`agradecimiento`,
  `cercania-de-dios`, `energico`); una familia elegida entera guarda su id
  (`calm`).
- `prayerEmotion`: **el de siempre**, ahora con la familia de la principal.
  Pasa de cinco valores a siete (`fear`, `surprise`, `joy`, `calm`, `sadness`,
  `disgust`, `anger`): los cinco antiguos no cambian de id.

Así:

- Los días de antes de la rueda abren con su emoción como familia elegida.
- Las versiones antiguas de la app siguen leyendo `prayerEmotion`; con
  `surprise` o `calm` (que no conocen) pintan el día con el dorado de «rezado»
  en vez de un color, sin romperse. Si una versión antigua vuelve a guardar el
  día, `prayerFeelings` se pierde (escribe el registro entero) y queda la
  familia.
- **Cambiar una palabra cambia su id.** Si se renombra algo, añade el id viejo
  a `RENAMED_IDS` en `utils/emotionWheel.ts` (ya están `abstinencia` y
  `locura`).
- Firebase puede devolver la lista como objeto (`{0: …}`):
  `feelingsFromRecord` lo acepta.

## Colores

Paleta pastel propia (no la del dibujo de Alma Serra): misma luminosidad en las
siete, tonos repartidos por el círculo cromático. Cada familia tiene `color`
(relleno pastel: burbujas, calendario, leyenda, «Tu mes»), `tone` (gajo de la
rueda) e `iconColor` (tinta). `__tests__/emotionWheel.test.ts` exige 4,5:1 de
la tinta sobre el relleno y 3:1 sobre el gajo. En oscuro la burbuja es el gajo
translúcido con el texto en el relleno.

## Pendiente

- La pregunta ignaciana opcional después de elegir (punto 13): aparcada.
- «Tu año» y la exportación de Contigo no muestran todavía ni las palabras ni
  la familia: si se quiere, es el siguiente paso natural.

Créditos del vocabulario: rueda de las emociones de Alma Serra
(www.almaserra.com).
