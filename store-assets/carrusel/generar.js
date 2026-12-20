// Carrusel de capturas de MCM App para la App Store y Google Play.
//
// Estilo: el del reel de presentación de MCM App (noviembre de 2026), un paso
// más allá. Cada sección tiene su color —azul MCM para abrir y cerrar,
// amarillo para el cantoral, crema con titular con serifa para Contigo,
// celeste para calendario y fotos—, etiqueta pequeña en mayúsculas, titular
// grande, el móvil saliendo por abajo y, de firma, los cinco puntos de color
// de la marca y el trazo del logo de fondo. Nada de temporada: vale todo el año.
//
// Uso (desde store-assets/):
//   node carrusel/generar.js            → carrusel/salida/<hueco>/*.png
//   node carrusel/generar.js --vista    → además, vistas previas en pequeño
// Después: python3 carrusel/empaquetar.py (comprueba tamaños y alfa y hace el zip).
//
// Las capturas de partida (las que saca Maestro) van en public/screenshots/:
//   apple/iphone/es/01…06.png   (1320×2868, iPhone 16 Pro Max)
//   apple/ipad/es/01…06.png     (2064×2752, iPad Pro 13")
//   android/phone/es/01…06.png  (Pixel 7)
//   android/tablet/es/01…06.png (Pixel Tablet, la que salga: vertical o apaisada)
// Paso a paso: docs/desarrollo/CAPTURAS_TIENDAS.md (raíz del monorepo).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'salida');
const VISTA = process.argv.includes('--vista');
const SOLO = (process.argv.find((a) => a.startsWith('--solo=')) || '').slice(7);
const f = (p) => 'file://' + path.join(ROOT, p);

// ─── Textos ──────────────────────────────────────────────────────────────
// Se cambian aquí (y en app-store-screenshots.json si se usa el editor).
const DIAPOS = [
  {
    n: '01', nombre: 'inicio', sec: 'azul', shot: 1,
    etiqueta: 'MCM APP',
    pildoras: ['Avisos al momento', 'Próximas actividades'],
    pilSitio: [['i', 0.56], ['d', 0.98]],
    pilSitioIphone: [['i', 0.56], ['d', 0.885]],
    titulo: ['Todo el MCM.', '<em>En tu bolsillo.</em>'],
    sub: 'Avisos, actividades y todo lo del movimiento, a un toque.',
  },
  {
    n: '02', nombre: 'cantoral', sec: 'amarillo', shot: 2,
    etiqueta: 'CANTORAL',
    titulo: ['Más de 250', 'canciones'],
    pildoras: ['Con acordes', 'Audio y vídeo'],
    pilSitio: [['i', 0.5], ['d', 0.86]],
    pilSitioIphone: [['i', 0.41], ['d', 0.86]],
    sub: 'Con sus acordes y ordenadas por momentos de la misa.',
  },
  {
    n: '03', nombre: 'cancion', sec: 'amarillo', shot: 3,
    etiqueta: 'CANTORAL',
    titulo: ['Toca y canta', 'sin papeles'],
    pildoras: ['Tono y cejilla', 'Modo coro'],
    pilSitio: [['d', 0.42], ['i', 1.4]],
    pilSitioIphone: [['d', 0.42], ['i', 1.275]],
    sub: 'Letra y acordes bien grandes, para leerlos de un vistazo.',
  },
  {
    n: '04', nombre: 'contigo', sec: 'crema', shot: 4,
    etiqueta: 'CONTIGO',
    titulo: ['Cada día,', 'el Evangelio'],
    pildoras: ['Evangelio del día', 'Rato de oración'],
    pilSitio: [['d', 0.29], ['d', 1.12]],
    pilSitioIphone: [['d', 0.29], ['d', 1.49]],
    sub: 'Con las lecturas, un rato de oración y el examen del día.',
  },
  {
    n: '05', nombre: 'calendario', sec: 'celeste', shot: 5,
    etiqueta: 'CALENDARIO',
    titulo: ['No te pierdas', 'ni una'],
    pildoras: ['Mes y agenda', 'Tus calendarios'],
    sub: 'Todas las actividades del MCM, siempre al día.',
  },
  {
    n: '06', nombre: 'fotos', sec: 'celeste', shot: 6,
    etiqueta: 'FOTOS',
    titulo: ['Revive cada', 'encuentro'],
    pildoras: ['Álbumes de fotos', 'De cada encuentro'],
    sub: 'Los álbumes de cada actividad, a un toque.',
  },
  {
    n: '07', nombre: 'cierre', sec: 'azul', cierre: true,
    titulo: ['MCM App'],
    sub: 'Movimiento Consolación para el Mundo',
  },
];

// ─── Secciones (colores de mcm-app/constants/colors.ts → brand) ──────────
const PUNTOS = ['#E15C62', '#FCD200', '#A3BD31', '#31AADF', '#9D1E74'];
const SEC = {
  azul: {
    fondo: 'radial-gradient(120% 70% at 85% 0%, #4A6FE0 0%, rgba(74,111,224,0) 60%), linear-gradient(170deg, #2F4BB0 0%, #253883 42%, #141E55 100%)',
    tinta: '#FFFFFF', etiqueta: '#FCD200', sub: 'rgba(255,255,255,.84)', em: '#FCD200',
    marca: 'rgba(255,255,255,.07)', halo: 'rgba(49,170,223,.55)',
  },
  amarillo: {
    fondo: 'radial-gradient(110% 60% at 90% 0%, #FFF1A8 0%, rgba(255,241,168,0) 60%), linear-gradient(170deg, #FFDB4D 0%, #FFC81F 45%, #F4A60C 100%)',
    tinta: '#1C1A14', etiqueta: '#8A5300', sub: 'rgba(28,26,20,.74)', em: '#253883',
    marca: 'rgba(255,255,255,.28)', halo: 'rgba(255,255,255,.7)',
  },
  crema: {
    fondo: 'radial-gradient(110% 60% at 90% 0%, #FFFDF8 0%, rgba(255,253,248,0) 60%), linear-gradient(170deg, #FBF4E6 0%, #F3E6CC 55%, #E9D3AA 100%)',
    tinta: '#2A2016', etiqueta: '#A0712B', sub: 'rgba(42,32,22,.72)', em: '#A0712B',
    marca: 'rgba(160,113,43,.08)', halo: 'rgba(255,255,255,.85)', serif: true,
  },
  celeste: {
    fondo: 'radial-gradient(110% 60% at 90% 0%, #FFFFFF 0%, rgba(255,255,255,0) 60%), linear-gradient(170deg, #EAF6FE 0%, #C9E8FA 50%, #9FD3F3 100%)',
    tinta: '#1B2B73', etiqueta: '#1F7FC0', sub: 'rgba(27,43,115,.72)', em: '#1F7FC0',
    marca: 'rgba(37,56,131,.07)', halo: 'rgba(255,255,255,.9)',
  },
};

// ─── Huecos de las tiendas ───────────────────────────────────────────────
const HUECOS = {
  'appstore-iphone-6.9': { W: 1320, H: 2868, dev: 'iphone' },
  'appstore-iphone-6.5': { W: 1284, H: 2778, dev: 'iphone' },
  'appstore-iphone-6.5-1242': { W: 1242, H: 2688, dev: 'iphone' },
  // Hueco de 6,1"/6,3" de App Store Connect (solo admite estas dos medidas).
  'appstore-iphone-6.3': { W: 1206, H: 2622, dev: 'iphone' },
  'appstore-iphone-6.1': { W: 1179, H: 2556, dev: 'iphone' },
  'appstore-ipad-13': { W: 2064, H: 2752, dev: 'ipad' },
  'play-telefono': { W: 1080, H: 1920, dev: 'android' },
  'play-tablet-7': { W: 1920, H: 1200, dev: 'tablet' },
  'play-tablet-10': { W: 2560, H: 1600, dev: 'tablet' },
};

const DIR = {
  iphone: 'public/screenshots/apple/iphone/es',
  ipad: 'public/screenshots/apple/ipad/es',
  android: 'public/screenshots/android/phone/es',
  tablet: 'public/screenshots/android/tablet/es',
};

// Tamaño real de cada captura (para el marco dibujado de Android).
function medida(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
const shot = (dev, n) => path.join(ROOT, DIR[dev], `0${n}.png`);

// ─── Dispositivos ────────────────────────────────────────────────────────
// Devuelve { html, aspect } con el móvil a 100 % de ancho de su caja.
function dispositivo(dev, n) {
  const src = 'file://' + shot(dev, n);
  if (dev === 'iphone') {
    // Marco de Apple 1470×3000; pantalla 1320×2868 en (75, 66).
    return {
      aspect: 3000 / 1470,
      html: `<div class="frame" style="aspect-ratio:1470/3000">
        <img class="scr" src="${src}" style="left:${(75 / 1470) * 100}%;top:${(66 / 3000) * 100}%;width:${(1320 / 1470) * 100}%;height:${(2868 / 3000) * 100}%;border-radius:8.6% / 4%">
        <img class="bezel" src="${f('public/frames/iphone-portrait.png')}"></div>`,
    };
  }
  if (dev === 'ipad') {
    // Marco de Apple 2300×3000; pantalla 2064×2752 en (118, 124).
    return {
      aspect: 3000 / 2300,
      html: `<div class="frame" style="aspect-ratio:2300/3000">
        <img class="scr" src="${src}" style="left:${(118 / 2300) * 100}%;top:${(124 / 3000) * 100}%;width:${(2064 / 2300) * 100}%;height:${(2752 / 3000) * 100}%;border-radius:2.4% / 1.8%">
        <img class="bezel" src="${f('public/frames/ipad-portrait.png')}"></div>`,
    };
  }
  // Android (móvil o tableta): marco dibujado, a la medida de la captura.
  const m = medida(shot(dev, n));
  const bez = dev === 'tablet' ? 2.2 : 3.2; // % del ancho
  const rad = dev === 'tablet' ? 3.6 : 11;
  return {
    aspect: m.h / m.w,
    html: `<div class="frame droid" style="aspect-ratio:${m.w}/${m.h};padding:${bez}%;border-radius:${rad}% / ${(rad * m.w) / m.h}%">
      <img src="${src}" style="position:relative;display:block;width:100%;height:100%;object-fit:cover;border-radius:${rad * 0.8}% / ${(rad * 0.8 * m.w) / m.h}%">
      ${dev === 'android' ? '<i class="cam"></i>' : ''}</div>`,
  };
}

// ─── Piezas comunes ──────────────────────────────────────────────────────
const COLOR_PIL = { azul: ['#FCD200', '#31AADF'], amarillo: ['#E15C62', '#253883'], crema: ['#A0712B', '#9D1E74'], celeste: ['#31AADF', '#A3BD31'] };
const pil = (texto, color, estilo = '') => `<div class="pil" style="${estilo}"><i style="background:${color}"></i>${texto}</div>`;
const puntos = () =>
  `<div class="puntos">${PUNTOS.map((c) => `<i style="background:${c}"></i>`).join('')}</div>`;

function css({ W, H, s }) {
  const u = Math.min(W, H) / 100; // 1 % del lado corto
  return `
  @font-face{font-family:Inter;src:url(${f('carrusel/fuentes/Inter.ttf')})}
  @font-face{font-family:Newsreader;src:url(${f('carrusel/fuentes/Newsreader.ttf')})}
  *{margin:0;padding:0;box-sizing:border-box}
  body{width:${W}px;height:${H}px;overflow:hidden;position:relative;background:${s.fondo};
    font-family:Inter,sans-serif;color:${s.tinta};-webkit-font-smoothing:antialiased}
  .marca{position:absolute;background:${s.marca};
    -webkit-mask:url(${f('public/logo-blanco.png')}) center/contain no-repeat;mask:url(${f('public/logo-blanco.png')}) center/contain no-repeat}
  .grano{position:absolute;inset:0;opacity:.05;mix-blend-mode:overlay;
    background-image:radial-gradient(rgba(0,0,0,.6) 1px, transparent 1px);background-size:${u * 0.9}px ${u * 0.9}px}
  .puntos{display:flex;gap:${u * 0.9}px;margin-bottom:${u * 2.4}px}
  .puntos i{width:${u * 1.7}px;height:${u * 1.7}px;border-radius:50%;display:block;box-shadow:0 ${u * 0.2}px ${u * 0.5}px rgba(0,0,0,.12)}
  .lab{font-weight:800;letter-spacing:.18em;color:${s.etiqueta};font-size:${u * 3.1}px;margin-bottom:${u * 1.6}px}
  h1{font-weight:800;letter-spacing:-.035em;line-height:1.0;font-size:${u * 10.2}px}
  h1 em{font-style:normal;color:${s.em}}
  ${s.serif ? `h1{font-family:Newsreader,serif;font-weight:500;letter-spacing:-.02em;line-height:1.02;font-size:${u * 11}px}` : ''}
  .sub{font-weight:500;color:${s.sub};font-size:${u * 4.1}px;line-height:1.3;margin-top:${u * 2.6}px;max-width:${u * 80}px}
  .halo{position:absolute;border-radius:50%;background:radial-gradient(closest-side, ${s.halo}, transparent);filter:blur(${u * 2}px)}
  .dev{position:absolute;filter:drop-shadow(0 ${u * 3}px ${u * 4.5}px rgba(10,20,60,.32)) drop-shadow(0 ${u * 0.6}px ${u * 1}px rgba(10,20,60,.18))}
  .frame{position:relative;width:100%}
  .frame img{position:absolute;display:block}
  .frame .scr{object-fit:cover}
  .frame .bezel{left:0;top:0;width:100%;height:100%}
  .pil{position:absolute;display:flex;align-items:center;gap:${u * 1.4}px;white-space:nowrap;
    background:rgba(255,255,255,.96);color:#1B2240;font-weight:700;font-size:${u * 3.2}px;letter-spacing:-.01em;
    padding:${u * 1.9}px ${u * 3}px ${u * 1.9}px ${u * 2.2}px;border-radius:999px;
    box-shadow:0 ${u * 1.6}px ${u * 3.4}px rgba(10,20,60,.20), 0 ${u * 0.3}px ${u * 0.6}px rgba(10,20,60,.10)}
  .pil i{width:${u * 2.2}px;height:${u * 2.2}px;border-radius:50%;display:block;flex:none}
  .pils{display:flex;gap:${u * 1.6}px;margin-top:${u * 3.4}px;flex-wrap:wrap}
  .pils .pil{position:static}
  .droid{background:linear-gradient(145deg,#2A2C35,#0C0D12);box-shadow:inset 0 0 0 ${u * 0.25}px #3A3D48}
  .droid .cam{position:absolute;left:50%;top:2.6%;width:${u * 2.4}px;height:${u * 2.4}px;margin-left:-${u * 1.2}px;border-radius:50%;background:#050507;box-shadow:inset 0 0 0 ${u * 0.35}px #1d1f27}
  `;
}

// Vertical (iPhone, iPad, móvil Android): texto arriba, móvil saliendo por abajo.
function vertical(h, d, s) {
  const { W, H, dev } = h;
  const u = W / 100;
  const ipad = dev === 'ipad';
  const pad = ipad ? 8 * u : 7.5 * u;
  const top = ipad ? 7 * u : 9 * u;
  // Alto aproximado del bloque de texto, para colocar el móvil debajo.
  const k = ipad ? 0.75 : 1; // en iPad el texto va algo más pequeño
  const lineH = (s.serif ? 11.2 : 10.2) * u * k;
  const textoH = top + (4.1 + 4.7) * u * k + d.titulo.length * lineH + (2.6 + 4.1 * 2 * 1.3) * u * k;
  const devW = ipad ? 0.8 * W : dev === 'android' ? 0.74 * W : 0.8 * W;
  // En el iPad las píldoras van en fila bajo el subtítulo (flotando tapaban la pantalla).
  const devTop = textoH + 5 * u + (ipad ? 7 * u : 0);
  const { html } = dispositivo(dev, d.shot);
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css({ W, H, s })}
    .txt{position:absolute;left:${pad}px;top:${top}px;right:${pad}px;${ipad ? 'zoom:.75' : ''}}
    ${ipad ? `.txt .sub{max-width:${u * 100}px}` : ''}
  </style></head><body>
  <div class="marca" style="width:${W * 1.25}px;height:${W * 1.25}px;right:${-W * 0.42}px;top:${-W * 0.2}px;transform:rotate(-8deg)"></div>
  <div class="halo" style="width:${W * 1.1}px;height:${W * 1.1}px;left:${(W - W * 1.1) / 2}px;top:${devTop + W * 0.15}px"></div>
  <div class="txt">${puntos()}<div class="lab">${d.etiqueta}</div>
    <h1>${d.titulo.join('<br>')}</h1><div class="sub">${d.sub}</div>
    ${ipad ? `<div class="pils">${(d.pildoras || []).map((t, i) => pil(t, COLOR_PIL[d.sec][i])).join('')}</div>` : ''}</div>
  <div class="dev" style="width:${devW}px;left:${(W - devW) / 2}px;top:${devTop}px">${html}</div>
  ${(ipad ? [] : d.pildoras || [])
    .map((t, i) => {
      const c = COLOR_PIL[d.sec][i];
      // Sitio de cada píldora: [lado, altura en anchos de móvil]. Se elige a
      // mano por diapositiva para que caiga en un hueco y no tape texto.
      const def = i === 0 ? ['i', 0.42] : ['d', 0.86];
      const [lado, f] =
        (dev === 'iphone' && d.pilSitioIphone?.[i]) || (!ipad && d.pilSitio?.[i]) || (ipad && d.pilSitioIpad?.[i]) || def;
      const y = devTop + devW * f;
      const z = ipad ? 'zoom:.8;' : '';
      return pil(t, c, `${z}${lado === 'i' ? 'left' : 'right'}:${pad * 0.55}px;top:${y}px`);
    })
    .join('')}
  </body></html>`;
}

// Apaisado (tabletas de Google Play): texto a la izquierda, tableta a la derecha.
function apaisado(h, d, s) {
  const { W, H, dev } = h;
  const u = H / 100;
  const { html, aspect } = dispositivo(dev, d.shot);
  const vert = aspect > 1; // la captura de la tableta salió en vertical
  const devH = vert ? H * 1.18 : H * 0.8; // vertical: grande y cortada por abajo (lo de abajo suele ser blanco)
  const devW = devH / aspect;
  const devLeft = W - devW - (vert ? W * 0.07 : W * 0.05);
  const devTop = vert ? H * 0.09 : (H - devH) / 2 + H * 0.04;
  // Título a un tamaño que quepa en dos líneas en la columna de texto.
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css({ W, H, s })}
    .txt{position:absolute;left:${W * 0.07}px;top:0;height:${H}px;width:${devLeft - W * 0.12}px;display:flex;flex-direction:column;justify-content:center}
    h1{font-size:${u * (s.serif ? 9 : 8)}px;white-space:nowrap}
    .sub{font-size:${u * 3.3}px;max-width:${u * 62}px}
  </style></head><body>
  <div class="marca" style="width:${H * 1.5}px;height:${H * 1.5}px;right:${-H * 0.45}px;top:${-H * 0.35}px;transform:rotate(-8deg)"></div>
  <div class="halo" style="width:${H * 1.2}px;height:${H * 1.2}px;left:${devLeft + devW / 2 - H * 0.6}px;top:${H * 0.0}px"></div>
  <div class="txt">${puntos()}<div class="lab">${d.etiqueta}</div>
    <h1>${d.titulo.join('<br>')}</h1><div class="sub">${d.sub}</div>
    <div class="pils">${(d.pildoras || []).map((t, i) => pil(t, COLOR_PIL[d.sec][i])).join('')}</div></div>
  <div class="dev" style="width:${devW}px;left:${devLeft}px;top:${devTop}px">${html}</div>
  </body></html>`;
}

// Cierre: logo, puntos, nombre y tres pantallas en abanico.
function cierre(h, d, s) {
  const { W, H, dev } = h;
  const land = W > H;
  const u = Math.min(W, H) / 100;
  const fan = land ? [] : [4, 1, 6].map((n) => (fs.existsSync(shot(h.dev, n)) ? n : 5));
  const devW = dev === 'ipad' ? W * 0.34 : W * 0.5;
  const base = H * (dev === 'ipad' ? 0.55 : 0.45);
  const pos = [
    { x: W / 2 - devW * 1.0, y: base + devW * 0.16, r: -9 },
    { x: W / 2 + devW * 0.0, y: base + devW * 0.16, r: 9 },
    { x: W / 2 - devW / 2, y: base, r: 0 },
  ];
  const fanDev = dev === 'tablet' ? 'android' : dev;
  const telefonos = fan
    .map((n, i) => {
      const p = pos[i];
      return `<div class="dev" style="width:${devW}px;left:${p.x}px;top:${p.y}px;transform:rotate(${p.r}deg)">${dispositivo(fanDev, n).html}</div>`;
    })
    .join('');
  const logo = land ? u * 26 : u * 30;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css({ W, H, s })}
    .c{position:absolute;left:0;right:0;top:${land ? 0 : H * 0.1}px;${land ? `height:${H}px;justify-content:center;` : ''}display:flex;flex-direction:column;align-items:center;text-align:center}
    .logo{width:${logo}px;height:${logo}px;background:#fff;-webkit-mask:url(${f('public/logo-blanco.png')}) center/contain no-repeat;mask:url(${f('public/logo-blanco.png')}) center/contain no-repeat;
      filter:drop-shadow(0 ${u}px ${u * 2}px rgba(0,0,0,.25));margin-bottom:${u * 3}px}
    .puntos{margin-bottom:${u * 3.4}px}
    h1{font-size:${u * 14}px;letter-spacing:-.04em}
    .sub{margin-top:${u * 2}px;max-width:none}
  </style></head><body>
  <div class="marca" style="width:${W * 1.4}px;height:${W * 1.4}px;left:${-W * 0.7}px;top:${H * 0.45}px;transform:rotate(12deg)"></div>
  <div class="halo" style="width:${W * 1.2}px;height:${W * 1.2}px;left:${-W * 0.1}px;top:${base}px"></div>
  ${telefonos}
  <div class="c"><div class="logo"></div>${puntos()}<h1>${d.titulo[0]}</h1><div class="sub">${d.sub}</div></div>
  </body></html>`;
}

(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const hechos = [];
  for (const [hueco, h] of Object.entries(HUECOS)) {
    if (SOLO && !hueco.includes(SOLO)) continue;
    if (!fs.existsSync(shot(h.dev, 1))) {
      console.log(`· ${hueco}: faltan capturas en ${DIR[h.dev]}, se salta`);
      continue;
    }
    const dir = path.join(OUT, hueco);
    fs.rmSync(dir, { recursive: true, force: true }); // sin restos de otra tanda
    fs.mkdirSync(dir, { recursive: true });
    const p = await b.newPage({ viewport: { width: h.W, height: h.H } });
    for (const d of DIAPOS) {
      // Una pantalla que no se pudo capturar (Fotos en la tableta Android) se salta.
      if (!d.cierre && !fs.existsSync(shot(h.dev, d.shot))) {
        console.log(`  · ${hueco}: sin captura 0${d.shot}, se salta «${d.nombre}»`);
        continue;
      }
      const s = SEC[d.sec];
      const html = d.cierre ? cierre(h, d, s) : h.W > h.H ? apaisado(h, d, s) : vertical(h, d, s);
      const tmp = path.join(dir, `.${d.n}.html`);
      fs.writeFileSync(tmp, html);
      await p.goto('file://' + tmp, { waitUntil: 'load' });
      await p.evaluate(() => document.fonts.ready);
      const png = path.join(dir, `${d.n}-${d.nombre}-${h.W}x${h.H}.png`);
      await p.screenshot({ path: png });
      fs.unlinkSync(tmp);
      hechos.push(png);
    }
    await p.close();
    console.log(`✓ ${hueco}`);
  }
  await b.close();
  if (VISTA) {
    // Tiras de vista previa (NO son para subir): una por hueco.
    const { execFileSync } = require('child_process');
    execFileSync('python3', [path.join(__dirname, 'empaquetar.py'), '--solo-vistas'], { stdio: 'inherit' });
  }
  console.log(`${hechos.length} imágenes en ${path.relative(ROOT, OUT)}/`);
})();
