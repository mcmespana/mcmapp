# Capturas y creatividades de las tiendas (App Store y Google Play)

> Sistema copiado de MCM Cantoral (`mcmespana/mcmcantoral`, 9/12/2026) y
> adaptado a MCM App. **Estado: EN MONTAJE** (ver «Estado y siguiente paso»).

## Piezas

| Qué | Dónde |
| --- | --- |
| Capturas de iOS (iPhone 6,9" + iPad 13") | `.github/workflows/screenshots.yml` (macOS) |
| Capturas de Android (Pixel 7 + Pixel Tablet, API 34) | `.github/workflows/screenshots-android.yml` + `.github/scripts/capturas-android.sh` |
| Pasos de Maestro (compartidos) | `.maestro/screenshots/pasos.yaml` (+ `flow.yaml` iOS, `flow-android.yaml` Android) |
| Editor del carrusel (Next.js, skill ParthJadhav/app-store-screenshots, MIT) | `store-assets/` (tema `mcm-app`, textos en `app-store-screenshots.json`) |
| Generador del carrusel con el estilo del reel | `store-assets/carrusel/generar.js` |
| Importar capturas de los artefactos | `store-assets/carrusel/importar.py` |
| Comprobar y hacer el zip por hueco | `store-assets/carrusel/empaquetar.py` |
| Encabezado/búsqueda de la App Store y gráfico de funciones de Play | `store-assets/creatividades/generar.js` |

`store-assets/` está en la raíz del monorepo, fuera de `mcm-app/`: ESLint,
oxfmt, Jest, Metro y Tailwind de la app no lo ven; además está en
`mcm-app/.easignore`.

## Builds usadas (diciembre de 2026, cuota de EAS agotada hasta el 1/1/2027)

- **Android**: `.aab` de producción 2.7.0 (43), build EAS `b5cb5345` del
  4/12/2026: `https://expo.dev/artifacts/eas/HPt_46ARI0IyDjYH9NADgJRmtL7gTWE5I1ZOudb9IlE.aab`
  (caduca el 3/1/2027).
- **iOS**: en EAS **no hay ninguna build de simulador** de MCM App (solo `.ipa`
  de tienda, que no arrancan en simulador). El workflow la compila en el
  runner de macOS (`expo prebuild` + `xcodebuild`, sin firma) si no se le pasa
  `app_url`. Se puede reutilizar el `.app` de un run anterior con `run_id`.

## Paso a paso para la 2.7.0

Todo se hace desde la raíz del monorepo. Los dos workflows se lanzan solos al
empujar a una rama `claudito/**` que toque su fichero; si no, desde GitHub →
Actions → *Run workflow*. Los repos son públicos: los minutos de macOS no
cuentan, pero lanza solo lo necesario y cancela lo que sobre.

1. **Android** — «Capturas Google Play» (`screenshots-android.yml`). Input
   `aab_url`: la URL del `.aab` de la 2.7.0 (EAS → build → *Download*, empieza
   por `https://expo.dev/artifacts/eas/…aab`). Si no se pasa, usa `AAB_URL`
   (la 2.7.0 (43) de abajo). Unos 15 min el móvil y 20 la tableta. Saca dos
   artefactos: `capturas-android-movil` y `capturas-android-tableta`.
2. **iOS** — «Capturas App Store» (`screenshots.yml`).
   - Con una build de simulador de EAS (perfil con `ios.simulator: true`),
     pon su `.tar.gz` en `app_url`: no compila, solo captura (~15 min).
   - Sin URL, el job `compilar` hace `expo prebuild` + `pod install` +
     `xcodebuild` en `macos-26` (~45-60 min) y sube `app-simulador`.
   - Para repetir capturas sin recompilar: `run_id` = el id del run que
     compiló (sale en la URL del run; el artefacto dura 7 días).
   - Saca `capturas-iphone-6.9` y `capturas-ipad-13`.
3. **Bajar los artefactos** a una carpeta (p. ej. `~/capturas/`), sin
   cambiarles el nombre, descomprimidos:
   `gh run download <id> -R mcmespana/mcmapp -D ~/capturas` (o desde la web).
4. **Importar**: `cd store-assets && python3 carrusel/importar.py ~/capturas`
   — copia cada `0N-*.png` a `public/screenshots/<dispositivo>/es/0N.png`, sin
   alfa, y recorta la barra de tareas de la tableta. Mira cada captura: si
   alguna sale con la pantalla de carga, un diálogo o vacía, repite ese run.
   Cada artefacto lleva `zz-final.png` y `zz-jerarquia.json` para depurar.
5. **Generar**:
   - `node carrusel/generar.js --vista` → `carrusel/salida/<hueco>/…` y las
     vistas `NO-SUBIR-vista-<hueco>.png` (tira con todas, solo para revisar).
   - `node creatividades/generar.js` → `creatividades/salida/…`.
   - Si una píldora tapa algo importante, cambia su `pilSitio`
     (`[lado 'i'|'d', altura en anchos de móvil]`) en `DIAPOS` de
     `carrusel/generar.js` (`pilSitioIpad` para el iPad). Textos: en `DIAPOS`
     (carrusel) y `HEAD`/`SUB` (creatividades).
6. **Empaquetar**: `python3 carrusel/empaquetar.py` — comprueba que cada PNG
   mide lo que dice su nombre y no tiene alfa (el icono de Play sí, PNG de 32
   bits), genera los iconos de Play (512 y, por si lo rechaza, 1024) y deja
   `carrusel/salida/MCM-App-tiendas-<fecha>.zip` con una carpeta por hueco.
   Si algo falla, no hace el zip y dice qué.
7. **Subir**: cada carpeta del zip a su hueco de App Store Connect / Play
   Console (el nombre de la carpeta dice cuál). Las `NO-SUBIR-*` no se suben.
8. Sube a la rama las capturas nuevas de `public/screenshots/` (las salidas
   no se versionan: están en `.gitignore`).

## Lecciones (no repetir)

- `takeScreenshot` con nombre relativo y `--test-output-dir`; las rutas absolutas fallan.
- Las variables de `-e` no se sustituyen dentro de `point:`.
- Un simulador por runner: tres a la vez cuelgan la máquina.
- `extendedWaitUntil` antes de pantallas que cargan contenido.
- Android: navegación por gestos, cerrar diálogos del sistema, tocar «Wait» si sale «isn't responding»; en la tableta sale la barra de tareas: recortar los últimos 120 px.
- Nombres de fichero con el tamaño: si iPhone e iPad se llaman igual, se suben al hueco equivocado («dimensiones no válidas»).
- Comprobar con PIL que cada PNG mide lo que dice y no tiene alfa.
- Textos sin nada navideño.
- iOS: Maestro ve los botones por su `accessibilityLabel`, no por el texto que
  se lee («Ahora no, entrar directamente» es «Saltar y entrar en la app»; el
  «Saltar» de «Personaliza tu cantoral» es «Cerrar y empezar a usar el
  cantoral»). Si cambia un texto o una etiqueta de esas pantallas, cámbialo en
  `pasos.yaml`. Para ver qué ve Maestro: `zz-jerarquia.json` y
  `screen-hierarchy/` del artefacto.
- iOS: cada `openLink` abre «Open in "MCM App"?» en el simulador; el flujo toca
  «Open» detrás de cada enlace.
- iOS: la imagen `macos-15` (Xcode 16) no compila Expo 58 / RN 0.88: hace falta
  `macos-26` (Xcode 26). La compilación tarda ~50 min; para repetir capturas,
  `run_id` del run que compiló.
- Tableta Android: abrir Fotos congela el emulador entero (también con 4 GB de
  RAM). Por eso Fotos es la última y Maestro lleva un tope de 20 min: la
  tableta sale con 5 pantallas (01–05) y el carrusel se salta la que falte.
- La 01 (Inicio) se captura casi al final: en frío la build de tienda se queda
  un buen rato en la pantalla azul de arranque.

## Estado y siguiente paso (9/12/2026, 23:45)

- ⚠️ **Recordatorio para el usuario al acabar TODAS las capturas:** desactivó
  temporalmente la bienvenida (onboarding) en MCM Panel para estas capturas.
  Hay que recordarle que la vuelva a activar.
- iOS: la imagen `macos-15` no compila (Xcode 16 no resuelve los paquetes
  Swift de Expo 58): se pasó a `macos-26` con Xcode 26.

- Primer run de Android (`48431570427`): el móvil se quedó en la pantalla azul
  de arranque (la build de tienda tarda en el emulador): hay que esperar más
  (subir el `extendedWaitUntil` de la bienvenida y/o `sleep` tras instalar) y
  la tableta muestra la app en vertical con bandas negras (la app está
  bloqueada en vertical): rotar el emulador a vertical
  (`adb shell settings put system user_rotation 0` + `accelerometer_rotation 0`,
  o `wm size 1600x2560`) y componer la tableta apaisada con la captura vertical
  (lo hace `carrusel/generar.js`).
- Run de iOS `48431570390`: compilando en el runner.
- Falta: `carrusel/empaquetar.py` (comprobar tamaños/alfa y zip por hueco),
  CHANGELOG, PR.
