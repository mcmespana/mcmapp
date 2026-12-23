#!/usr/bin/env python3
"""Comprueba y empaqueta lo que sale de carrusel/generar.js y creatividades/generar.js.

- Cada PNG tiene que medir EXACTAMENTE lo que pone su nombre (…-WxH.png) y no
  llevar canal alfa (Apple y Google lo rechazan). Si algo falla, no hay zip.
- El icono de Google Play es la excepción: PNG de 32 bits (RGBA), 512×512.
- Zip con una carpeta por hueco de App Store Connect y de la Play Console.
- --solo-vistas: tiras pequeñas para revisar (NO-SUBIR-vista-*.png).

Uso (desde store-assets/): python3 carrusel/empaquetar.py
Guía: docs/desarrollo/CAPTURAS_TIENDAS.md (raíz del monorepo).
"""
import datetime
import os
import re
import sys
import zipfile

from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SALIDA = os.path.join(AQUI, 'salida')
CREA = os.path.join(RAIZ, 'creatividades', 'salida')
ICONO = os.path.join(RAIZ, '..', 'mcm-app', 'assets', 'images', 'icon.png')

# carpeta de salida → carpeta del zip (el hueco donde se sube)
HUECOS = {
    'appstore-iphone-6.9': 'App Store - iPhone 6,9 pulgadas (1320x2868)',
    'appstore-iphone-6.5': 'App Store - iPhone 6,5 pulgadas (1284x2778)',
    'appstore-iphone-6.5-1242': 'App Store - iPhone 6,5 pulgadas, alternativa (1242x2688)',
    'appstore-iphone-6.3': 'App Store - iPhone 6,3 pulgadas (1206x2622)',
    'appstore-iphone-6.1': 'App Store - iPhone 6,1 pulgadas (1179x2556)',
    'appstore-ipad-13': 'App Store - iPad 13 pulgadas (2064x2752)',
    'play-telefono': 'Google Play - Telefono (1080x1920)',
    'play-tablet-7': 'Google Play - Tablet 7 pulgadas (1920x1200)',
    'play-tablet-10': 'Google Play - Tablet 10 pulgadas (2560x1600)',
}
CREATIVIDADES = {
    'appstore-encabezado-3840x1646.png': 'App Store - Encabezado de la ficha (3840x1646)',
    'appstore-busqueda-3840x2560.png': 'App Store - Resultados de busqueda (3840x2560)',
    'appstore-busqueda-1920x1280.png': 'App Store - Resultados de busqueda (1920x1280)',
    'play-grafico-funciones-1024x500.png': 'Google Play - Grafico de funciones (1024x500)',
}
TAM = re.compile(r'-(\d+)x(\d+)\.png$')


def comprobar(ruta, alfa=False):
    m = TAM.search(ruta)
    if not m:
        return f'sin tamaño en el nombre: {ruta}'
    w, h = int(m.group(1)), int(m.group(2))
    im = Image.open(ruta)
    if im.size != (w, h):
        return f'{os.path.basename(ruta)} mide {im.size}, no {w}x{h}'
    tiene_alfa = im.mode in ('RGBA', 'LA', 'PA') or 'transparency' in im.info
    if tiene_alfa and not alfa:
        return f'{os.path.basename(ruta)} tiene canal alfa ({im.mode})'
    if alfa and im.mode != 'RGBA':
        return f'{os.path.basename(ruta)} debería ser RGBA (32 bits) y es {im.mode}'
    return None


def vistas():
    for hueco in HUECOS:
        d = os.path.join(SALIDA, hueco)
        if not os.path.isdir(d):
            continue
        pngs = sorted(p for p in os.listdir(d) if p.endswith('.png'))
        ims = [Image.open(os.path.join(d, p)) for p in pngs]
        alto = 700
        ims = [i.resize((int(i.width * alto / i.height), alto), Image.LANCZOS) for i in ims]
        tira = Image.new('RGB', (sum(i.width for i in ims) + 20 * (len(ims) + 1), alto + 40), '#E9ECF3')
        x = 20
        for i in ims:
            tira.paste(i.convert('RGB'), (x, 20))
            x += i.width + 20
        tira.save(os.path.join(SALIDA, f'NO-SUBIR-vista-{hueco}.png'))
    print('vistas en', SALIDA)


def main():
    if '--solo-vistas' in sys.argv:
        vistas()
        return
    errores, entradas = [], []
    for hueco, carpeta in HUECOS.items():
        d = os.path.join(SALIDA, hueco)
        if not os.path.isdir(d):
            print(f'· falta {hueco} (sin capturas de ese dispositivo)')
            continue
        for p in sorted(os.listdir(d)):
            if p.endswith('.png'):
                r = os.path.join(d, p)
                e = comprobar(r)
                errores += [e] if e else []
                entradas.append((r, f'{carpeta}/{p}'))
    for nombre, carpeta in CREATIVIDADES.items():
        r = os.path.join(CREA, nombre)
        if os.path.exists(r):
            e = comprobar(r)
            errores += [e] if e else []
            entradas.append((r, f'{carpeta}/{nombre}'))
        else:
            print(f'· falta {nombre} (node creatividades/generar.js)')
    # Icono de Google Play: 512×512 RGBA, y uno de 1024 por si la consola lo rechaza.
    ico = Image.open(ICONO).convert('RGBA')
    for lado in (512, 1024):
        r = os.path.join(SALIDA, f'icono-google-play-{lado}x{lado}.png')
        ico.resize((lado, lado), Image.LANCZOS).save(r)
        e = comprobar(r, alfa=True)
        errores += [e] if e else []
        entradas.append((r, f'Google Play - Icono (512x512, PNG 32 bits)/{os.path.basename(r)}'))
    if errores:
        print('✗ No se empaqueta:\n  ' + '\n  '.join(errores))
        sys.exit(1)
    fecha = datetime.date.today().isoformat()
    zipr = os.path.join(SALIDA, f'MCM-App-tiendas-{fecha}.zip')
    with zipfile.ZipFile(zipr, 'w', zipfile.ZIP_DEFLATED) as z:
        for r, a in entradas:
            z.write(r, a)
    print(f'✓ {len(entradas)} ficheros comprobados (medida exacta, sin alfa) → {zipr}')
    vistas()


if __name__ == '__main__':
    main()
