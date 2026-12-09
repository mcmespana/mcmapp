# Capturas y banners de las tiendas

Editor para montar el **carrusel de la App Store y de Google Play** (capturas
con titular, marco del dispositivo y fondo de marca), el **feature graphic**
de Google Play y los **banners horizontales nuevos de Apple** (cabecera 21:9,
búsqueda 3:2 y universal 5244×2950).

Es la plantilla de la skill
[`ParthJadhav/app-store-screenshots`](https://github.com/ParthJadhav/app-store-screenshots)
(MIT; copiada el 9/12/2026). Es un proyecto **Next.js aparte**: no forma parte
de la app (lo ignoran ESLint, oxfmt, Jest, Metro, Tailwind y EAS).

## Uso

```bash
cd store-assets
bun install        # o npm install
bun dev            # → http://localhost:3000
```

- Todo el diseño (textos, disposición, tema) vive en
  `app-store-screenshots.json`; el editor lo guarda solo al editar.
- Las capturas de partida están en `public/screenshots/apple/{iphone,ipad}/es/`
  (y `android/…` cuando las haya). Para una versión nueva basta con **cambiar
  esos PNG** y volver a exportar.
- **Export bundle** baja un zip con todos los tamaños del dispositivo elegido.
- El tema `mcm-cantoral` (tinta `#0D0C0A` y ámbar `#FFBE2E`, los de
  `constants/theme.ts`) está añadido en `src/lib/constants.ts`.
- Las capturas de la app se sacan con `.github/workflows/screenshots.yml`
  (Maestro en simuladores de GitHub).

## Encabezado y resultados de búsqueda (App Store)

`node creatividades/generar.js` (desde `store-assets/`) genera en
`creatividades/salida/` el encabezado de la ficha (3840×1646) y los de
resultados de búsqueda (3840×2560 y 1920×1280). Usa las capturas de iPhone de
`public/screenshots/apple/iphone/es/`, el icono y el marco de Apple. El texto
va dentro de la zona segura de Apple y los móviles, a los lados.
