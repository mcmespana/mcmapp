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

1. Android: lanza «Capturas Google Play» (Actions → Run workflow) con la URL del
   `.aab` nuevo (sale en EAS → build → artefacto), o cámbiala en `AAB_URL`.
2. iOS: lanza «Capturas App Store» con la URL del `.tar.gz` de una build de
   simulador de EAS; sin URL, se compila en el runner (~40 min).
3. Baja los artefactos `capturas-*` y copia `01-…06-*.png` a
   `store-assets/public/screenshots/{apple/iphone,apple/ipad,android/phone,android/tablet}/es/0N.png`.
4. `cd store-assets && node carrusel/generar.js && node creatividades/generar.js && python3 carrusel/empaquetar.py`
5. Sube cada carpeta del zip a su hueco (el tamaño va en el nombre de cada fichero).

## Lecciones (no repetir)

- `takeScreenshot` con nombre relativo y `--test-output-dir`; las rutas absolutas fallan.
- Las variables de `-e` no se sustituyen dentro de `point:`.
- Un simulador por runner: tres a la vez cuelgan la máquina.
- `extendedWaitUntil` antes de pantallas que cargan contenido.
- Android: navegación por gestos, cerrar diálogos del sistema, tocar «Wait» si sale «isn't responding»; en la tableta sale la barra de tareas: recortar los últimos 120 px.
- Nombres de fichero con el tamaño: si iPhone e iPad se llaman igual, se suben al hueco equivocado («dimensiones no válidas»).
- Comprobar con PIL que cada PNG mide lo que dice y no tiene alfa.
- Textos sin nada navideño.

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
