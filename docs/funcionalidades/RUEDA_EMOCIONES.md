# Rueda de emociones (Contigo, después de rezar)

> Sustituye a las cinco emociones de «¿Cómo ha ido tu oración?». Sale en
> **«Mi rato de oración»** (`app/(tabs)/contigo/oracion.tsx`) y al **final del
> temporizador** (`components/contigo/prayer-timer/TimerResult.tsx`).
> Primera versión: 2026-12-16.

## Qué ve la persona

La pregunta es **«¿Qué te llevas de tu oración?»**. Debajo, de arriba abajo:

1. **Lo elegido** (si hay algo): hasta **tres** palabras como chips. La
   primera lleva una estrella: es la **principal**, la que colorea el
   calendario. Tocar otra la hace principal; la × la quita.
2. **Buscador**: busca en las tres capas a la vez, sin tildes ni mayúsculas
   («agrade» → Agradecimiento, «cabreado» → Rabia). Tocar un resultado lleva la
   rueda a su familia y abre su tarjeta.
3. **La rueda**: siete gajos (las familias) que se giran con el dedo y se paran
   solos en el que queda bajo la marca de arriba (muelle `springs.snap`;
   directo con «reducir movimiento»). También se puede tocar un gajo. Cada
   cambio de familia da la háptica de selección. El **centro** dice la familia
   bajo la marca y, al tocarlo, se la queda tal cual (se puede guardar en
   cualquier nivel). Con lector de pantalla la rueda es un control
   *ajustable*: deslizar arriba/abajo cambia de familia.
4. **La nube**: las emociones (2.º nivel) de esa familia como burbujas.
5. **La tarjeta** de la burbuja tocada: la palabra, una **«i» pequeña** que
   muestra su frase solo si se pide, los **matices** (3.er nivel) para afinar
   «si quieres» y el botón **«Me quedo con «…»»**.

Mientras se gira la rueda, el scroll de la página se queda quieto
(`onDragActiveChange`).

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
| El componente (rueda, nube, tarjeta, buscador) | `mcm-app/components/contigo/emotion-wheel/EmotionWheel.tsx` |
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
