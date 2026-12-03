# Frase del día (Contigo)

> **⏸️ La tarjeta de la portada está APAGADA** (decisión del usuario,
> 3/12/2026) hasta que se carguen las frases de María Rosa Molas en `/frases`:
> sale sola en cuanto haya alguna (`phraseCardOn` en
> `app/(tabs)/contigo/index.tsx`). **Pendiente: cambiarle el sitio y el
> diseño**, porque arriba del todo, encima de la tarjeta del día, queda fea.
> Hay que decidir dónde va antes de volver a encenderla. Mientras tanto la
> frase sigue en el temporizador de oración y en el aviso de la mañana.

Una frase corta y certera para abrir el día, arriba en la portada de Contigo
(«Palabra para hoy» o «Frase para hoy»). Idea de Ade (noviembre de 2026). Sale
también en el temporizador de oración, debajo del reloj, y, **solo si la
persona tiene encendido el recordatorio del evangelio**, como texto del primer
aviso del día.

## De dónde sale

`utils/dailyPhrase.ts` (lógica pura, `__tests__/dailyPhrase.test.ts`):

1. **Un versículo del evangelio del día**, el que trae el scraper a
   `seccion_oracion/lecturas/<fecha>/evangelio`. `pickGospelPhrase` prefiere lo
   que dice Jesús (lo que va entre comillas y viene después de «Jesús dijo…»),
   de tamaño de un vistazo (28–150 caracteres) y con alguna palabra de peso
   (amor, Padre, Reino, paz…). Penaliza las preguntas y la narración. La fuente
   es la cita (`Mt 5, 1-12a`).
2. **Frases de Santa María Rosa Molas**, cargadas en Firebase. **Hoy la lista
   está vacía**: el usuario tiene cientos y las pasará para meterlas.

Con frases cargadas, por defecto **se alternan**: un día María Rosa, otro el
evangelio (si falta una, la otra). Se puede cambiar con `modo`.

## El nodo `/frases`

Mismo formato que el resto de nodos (`{ updatedAt, data }`), lectura pública,
lo escribe el panel o la consola (`database.rules.json`, bloque `frases`).
Plantilla en `mcm-app/firebase-seed/frases.json`.

```json
{
  "updatedAt": 1764547200000,
  "data": {
    "modo": "alterna",
    "frases": [
      { "texto": "…la frase…", "fuente": "Carta a las hermanas, 1868" },
      { "texto": "…otra frase…" }
    ],
    "fechas": {
      "12-25": 0,
      "2026-12-08": { "texto": "…frase para ese día…" }
    }
  }
}
```

- `modo`: `alterna` (de serie), `frases` (solo María Rosa) o `evangelio`.
- `frases`: la lista. `fuente` es opcional; sin ella se firma «Santa María
  Rosa Molas». También vale una cadena suelta en vez del objeto.
- `fechas` (opcional): clavar una frase a un día, por fecha completa o por
  `MM-DD` (todos los años). Valor: el índice en `frases` o la frase entera.
- El orden se recorre con un paso de 7 (si el tamaño lo permite) para que dos
  días seguidos no den frases vecinas de la lista.
- **Hay que actualizar `updatedAt`** al cambiar el nodo: es lo que hace que los
  móviles lo vuelvan a bajar (`useFirebaseData`).

### Para cargar las frases de María Rosa

Pásame el texto tal cual (un documento, una lista…). Las limpio, quito
duplicados, las dejo en el formato de arriba y te digo cómo subirlo (consola de
Firebase → importar JSON en `/frases`). Ojo: importar en `/frases` **sustituye**
todo el nodo.

## El aviso de la mañana

En Recordatorios, el del evangelio tiene una opción más, la primera: **«La
frase del día»**. Es la que traen de serie los que activan ese recordatorio
ahora; quien ya lo tenía configurado conserva su texto y puede elegirla.

- Solo el **primer** aviso del día lleva la frase (título «Tu frase para
  hoy»); los de insistencia, el texto de siempre.
- Como los avisos se programan con 7 días de antelación, al sincronizar se
  calcula la frase de cada uno de esos días
  (`services/dailyPhraseNotices.ts`): evangelio de la caché o de Firebase (el
  scraper tiene dos semanas por delante), catálogo de la caché. Tope de 6 s; sin
  red, el texto de siempre. Lo calculado se guarda por fecha
  (`@contigo_phrase_by_date`).
- No hay aviso nuevo ni nada encendido por defecto: sin recordatorio
  activado, no llega nada.
