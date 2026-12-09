# Capturas y creatividades de las tiendas — MCM App

Copiado de MCM Cantoral (9/12/2026) y adaptado. Guía completa, paso a paso:
[`docs/desarrollo/CAPTURAS_TIENDAS.md`](../docs/desarrollo/CAPTURAS_TIENDAS.md).

Proyecto **aparte** de la app (vive en la raíz del monorepo, fuera de
`mcm-app/`): no lo ven ESLint, oxfmt, Jest, Metro ni Tailwind de la app, y está
en `mcm-app/.easignore`.

## Tres herramientas

1. **Generador del carrusel** (lo principal): `node carrusel/generar.js`.
   Estilo del reel de MCM App: cada sección con su color, etiqueta, titular,
   píldoras con lo que hace la sección y el móvil saliendo por abajo. Saca
   todos los tamaños de la App Store y de Google Play. Textos y colores, arriba
   del fichero. Tipografías Inter y Newsreader (OFL) en `carrusel/fuentes/`.
2. **Creatividades**: `node creatividades/generar.js` → encabezado de la ficha
   (3840×1646), resultados de búsqueda (3840×2560 y 1920×1280) y gráfico de
   funciones de Google Play (1024×500).
3. **Empaquetar**: `python3 carrusel/empaquetar.py` → comprueba que cada PNG
   mide lo que dice su nombre y no tiene alfa, añade el icono de Play (512 y
   1024, PNG de 32 bits) y hace el zip con una carpeta por hueco. Las tiras
   `NO-SUBIR-vista-*.png` son solo para revisar.

Las capturas de partida van en `public/screenshots/…/es/01…06.png` (las saca
Maestro con los workflows `Capturas App Store` y `Capturas Google Play`).

## Editor interactivo (opcional)

Es la plantilla de la skill
[`ParthJadhav/app-store-screenshots`](https://github.com/ParthJadhav/app-store-screenshots)
(MIT). Sirve para retoques a mano; tiene el tema `mcm-app` y los mismos textos
y colores por diapositiva en `app-store-screenshots.json`.

```bash
cd store-assets
npm install        # o bun install
npm run dev        # → http://localhost:3000 ; «Export bundle» baja el zip
```

Tamaño añadido respecto a la plantilla: iPhone 6,5" a 1242×2688.
