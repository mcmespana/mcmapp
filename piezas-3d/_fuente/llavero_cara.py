#!/usr/bin/env python3
"""
La cara grabada del llavero de corcho «Despierta»: el óvalo de corcho con la
palabra y el despertador quemados a láser. El grabado es el logo original
(`tex/despierta-logo.png`), en vertical de arriba abajo, como en la pieza.

    python3 piezas-3d/_fuente/llavero_cara.py

Escribe `tex/despierta-llavero.png` (RGBA, transparente fuera del óvalo), que
usan `generar.py` (el modelo) y la cara plana del visor (`caras/`).
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

AQUI = Path(__file__).resolve().parent
TEX = AQUI / 'tex'

# El óvalo de la cara: 0,41 de ancho por alto, como el corcho de verdad.
W, H = 410, 1000
CORCHO = (201, 154, 98)
TINTA = (38, 24, 14)


def corcho(semilla=3) -> Image.Image:
    """Corcho aglomerado: granos claros y oscuros sobre el color base."""
    rng = np.random.default_rng(semilla)
    img = Image.new('RGB', (W, H), CORCHO)
    d = ImageDraw.Draw(img, 'RGBA')
    for _ in range(9000):
        x, y = rng.random() * W, rng.random() * H
        r = 0.8 + rng.random() * 3.2
        e = r * (0.45 + rng.random() * 0.55)
        if rng.random() > 0.45:
            c = (250, 226, 180, int(40 + rng.random() * 70))
        else:
            c = (92, 52, 20, int(40 + rng.random() * 90))
        d.ellipse((x - r, y - e, x + r, y + e), fill=c)
    return img.filter(ImageFilter.GaussianBlur(0.4))


def main():
    # El logo de verdad (`tex/despierta-logo.png`: tinta en blanco sobre negro,
    # sacado del diseño original): «Despierta» y el despertador con el M+C.
    # Va de arriba abajo, girado 90° a la derecha, como en el llavero.
    logo = Image.open(TEX / 'despierta-logo.png').convert('L').rotate(
        -90, expand=True)
    alto = int(H * 0.62)
    logo = logo.resize((int(logo.width * alto / logo.height), alto),
                       Image.LANCZOS)
    tinta = Image.new('L', (W, H), 0)
    tinta.paste(logo, ((W - logo.width) // 2, int(H * 0.53) - alto // 2))

    base = np.asarray(corcho(), np.float32)
    k = np.asarray(tinta.filter(ImageFilter.GaussianBlur(0.8)),
                   np.float32)[..., None] / 255
    # Quemado: el centro casi negro y un halo tostado alrededor.
    halo = np.asarray(tinta.filter(ImageFilter.GaussianBlur(5)),
                      np.float32)[..., None] / 255
    col = base * (1 - 0.35 * halo)
    col = col * (1 - 0.92 * k) + np.array(TINTA, np.float32) * 0.92 * k
    img = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8), 'RGB')

    # Fuera del óvalo, transparente (con el borde suavizado).
    mask = Image.new('L', (W * 4, H * 4), 0)
    ImageDraw.Draw(mask).ellipse((2, 2, W * 4 - 3, H * 4 - 3), fill=255)
    img.putalpha(mask.resize((W, H), Image.LANCZOS))
    img.save(TEX / 'despierta-llavero.png', optimize=True)
    print('tex/despierta-llavero.png')


if __name__ == '__main__':
    main()
