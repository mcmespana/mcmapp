#!/usr/bin/env python3
"""Copia las capturas de Maestro (artefactos `capturas-*` de los workflows) a
public/screenshots/…/es/0N.png, que es de donde las lee carrusel/generar.js.

- Tableta Android: recorta la barra de tareas de abajo (128 px en vertical,
  120 en apaisado), que sale aunque haya navegación por gestos.
- Guarda en RGB (sin alfa).

Uso (desde store-assets/):
  python3 carrusel/importar.py <carpeta con los artefactos descomprimidos>
La carpeta tiene que contener capturas-iphone-6.9/, capturas-ipad-13/,
capturas-android-movil/ y/o capturas-android-tableta/ (las que haya).
Guía: docs/desarrollo/CAPTURAS_TIENDAS.md (raíz del monorepo).
"""
import glob
import os
import sys

from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DESTINO = {
    'capturas-iphone-6.9': 'apple/iphone',
    'capturas-ipad-13': 'apple/ipad',
    'capturas-android-movil': 'android/phone',
    'capturas-android-tableta': 'android/tablet',
}


def main(origen):
    for art, dest in DESTINO.items():
        fotos = sorted(glob.glob(os.path.join(origen, art, '**', 'takeScreenshot', '0[1-9]-*.png'), recursive=True))
        if not fotos:
            print(f'· {art}: sin capturas')
            continue
        d = os.path.join(RAIZ, 'public', 'screenshots', dest, 'es')
        os.makedirs(d, exist_ok=True)
        for f in fotos:
            n = os.path.basename(f)[:2]
            im = Image.open(f).convert('RGB')
            if art == 'capturas-android-tableta':
                corte = 128 if im.height > im.width else 120
                im = im.crop((0, 0, im.width, im.height - corte))
            im.save(os.path.join(d, f'{n}.png'))
            print(f'✓ {dest}/es/{n}.png  {im.size[0]}x{im.size[1]}')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
