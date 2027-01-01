# Skills de diseño de Emil Kowalski

De [emilkowalski/skills](https://github.com/emilkowalski/skills) (MIT; [novedades](https://aiforui.dev/skills/changelog)), versión 2.0. Son copias de
verdad, no enlaces, para que funcionen en la nube y en Windows. **Asesoran: si chocan con `design.md` y los tokens de `mcm-app/constants/`, manda este repo.**

Se llaman con `/nombre` y lo que quieras mirar, o pidiéndolo con palabras. Las marcadas con ✋ solo se lanzan si las pides tú.

| Skill | Para qué | Ejemplo |
|---|---|---|
| `emil-design-eng` | Crear o pulir una animación o un detalle: botón, menú, diálogo, aviso… | `/emil-design-eng el botón de guardar` |
| `animate-expo` | Lo mismo en nativo: Reanimated, gestos, hojas, hápticos, transiciones | `/animate-expo la hoja de filtros` |
| `improve-animations` | Las animaciones que ya hay. Seis modos (abajo) | `/improve-animations review` |
| `choreograph` | Varias cosas que se mueven a la vez: qué va primero y qué no se mueve | `/choreograph la entrada de la portada` |
| `gestures` | Arrastrar, deslizar y hojas que siguen al dedo | `/gestures arrastrar para reordenar` |
| `break-ui` | Romper una pantalla con datos del peor caso: nombres larguísimos, listas vacías, cifras enormes | `/break-ui la ficha de una persona` |
| `fix-layout-shift` | Que nada salte al cargar ni al tocar | `/fix-layout-shift la portada` |
| `mobile-native` | Que la web se sienta app en el móvil: zoom al escribir, toques, muescas, 100vh | `/mobile-native` |
| `ui-research` | Mirar cómo lo resuelven los mejores antes de construir, y una recomendación | `/ui-research selector de fechas en móvil` |
| `prototype` ✋ | Varias versiones distintas de una pieza para elegir | `/prototype la tarjeta de un evento` |
| `animation-vocabulary` | El nombre exacto de un efecto | `/animation-vocabulary lo que rebota al abrir` |
| `apple-design` | Principios de Apple de diseño y movimiento (pensados para web) | `/apple-design` |
| `learn-taste` ✋ | Al cerrar la sesión: convierte tus correcciones en reglas | `/learn-taste` |
| `write-swift` | Swift moderno, para los módulos nativos de iOS | `/write-swift` |
| `ask-emil` ✋ | No sabes cuál usar: te dice cuál | `/ask-emil la lista va a tirones` |
| `find-me-a-prompt` ✋ | Mira el proyecto y propone hasta tres prompts de aiforui.dev que le vengan bien; lanza el que elijas | `/find-me-a-prompt` |

`improve-animations` tiene seis modos: `review` (revisa un cambio y dice si pasa), `audit` (toda la app, deja planes), `find` (qué debería
animarse), `remove` (quita lo que sobra), `interrupt` (lo que salta si lo cortas a medias) y `performance` (por qué va a tirones).

Nombres de antes (2.0, 25/12/2026): `/review-animations`, `/find-animation-opportunities`, `/remove-animations`, `/interrupt-ui` y
`/animation-performance` son modos de `/improve-animations`; `/animate` es `/emil-design-eng`.

Casi todas piensan en web: traduce la idea a React Native (`animate-expo` ya está en nativo), no copies el código.
`mobile-native` y `fix-layout-shift` son solo para la versión web de la app. Las demás skills de diseño siguen en `.agents/skills/`.

## Actualizarlas

```bash
npx skills@latest update -p -y emil-design-eng animate-expo improve-animations choreograph gestures break-ui fix-layout-shift mobile-native ui-research prototype animation-vocabulary apple-design learn-taste write-swift ask-emil find-me-a-prompt
```

La versión exacta queda en `skills-lock.json`. No las edites aquí: se pierde al actualizar. Para añadir otra:
`npx skills@latest add emilkowalski/skills -s <nombre> -a claude-code --copy`.
