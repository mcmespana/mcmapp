// Genera las creatividades de las tiendas que no son capturas:
//   - App Store: encabezado de la ficha (3840×1646) y resultados de búsqueda
//     (3840×2560 y 1920×1280), con las capturas de iPhone.
//   - Google Play: gráfico de funciones (1024×500), con las de Android.
// Uso (desde store-assets/): node creatividades/generar.js
//   → creatividades/salida/*.png, todos en RGB (sin canal alfa).
// Necesita Playwright (en las máquinas de Claude ya está; si no,
// `npx playwright install chromium`) y Python con Pillow.
// Paso a paso: docs/desarrollo/CAPTURAS_TIENDAS.md (raíz del monorepo).
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'salida');
const url = (p) => 'file://' + path.join(ROOT, p);
const IOS = (n) => url(`public/screenshots/apple/iphone/es/0${n}.png`);
const AND = (n) => url(`public/screenshots/android/phone/es/0${n}.png`);
const FRAME = url('public/frames/iphone-portrait.png');
const ICON = url('public/app-icon-round.png');

// Textos (sin nada de temporada: valen todo el año).
const LABEL = 'MCM APP';
const HEAD = 'Todo el MCM.<br><em>En tu bolsillo.</em>';
const SUB = 'Cantoral, oración, calendario y fotos';

// Colores de marca (mcm-app/constants/colors.ts → brand).
const AZUL = '#253883';
const AZUL_HONDO = '#121C4A';
const CELESTE = '49,170,223'; // brand.info
const AMARILLO = '#FCD200';

// iPhone con el marco de Apple: mide 1470×3000 y la pantalla (1320×2868)
// empieza en (75, 66).
function iphone({ shot, x, y, h, rot }) {
  const k = h / 3000;
  return `<div class="ph" style="left:${x}px;top:${y}px;width:${1470 * k}px;height:${h}px;transform:rotate(${rot}deg)">
    <img class="scr" src="${IOS(shot)}" style="left:${75 * k}px;top:${66 * k}px;width:${1320 * k}px;height:${2868 * k}px;border-radius:${170 * k}px">
    <img class="frm" src="${FRAME}"></div>`;
}

// Móvil Android dibujado (bisel negro fino): las capturas son 1080×2400.
function android({ shot, x, y, h, rot }) {
  const w = (h * 1080) / 2400;
  const b = h * 0.018;
  return `<div class="ph" style="left:${x}px;top:${y}px;width:${w + 2 * b}px;height:${h + 2 * b}px;transform:rotate(${rot}deg);
    background:#0B0B0F;border-radius:${h * 0.06}px;padding:${b}px;box-shadow:inset 0 0 0 ${b * 0.25}px #2A2A33">
    <img src="${AND(shot)}" style="position:relative;display:block;width:${w}px;height:${h}px;border-radius:${h * 0.05}px;object-fit:cover"></div>`;
}

const BASE = (W, H) => `@font-face{font-family:Inter;src:url(${url('carrusel/fuentes/Inter.ttf')})}
  *{margin:0;padding:0;box-sizing:border-box}
  h1 em{font-style:normal;color:${AMARILLO}}
  body{width:${W}px;height:${H}px;overflow:hidden;font-family:Inter,-apple-system,"SF Pro Display","Helvetica Neue",sans-serif;
    background:linear-gradient(160deg, ${AZUL} 0%, ${AZUL_HONDO} 100%);position:relative}
  .glow{position:absolute;inset:0;background:
    radial-gradient(ellipse ${W * 0.42}px ${H * 0.62}px at 50% 46%, rgba(${CELESTE},.38), rgba(${CELESTE},.12) 45%, transparent 75%),
    radial-gradient(ellipse ${W * 0.7}px ${H * 0.5}px at 50% 118%, rgba(252,210,0,.14), transparent 70%)}
  .ph{position:absolute;filter:drop-shadow(0 ${H * 0.03}px ${H * 0.05}px rgba(5,10,40,.7))}
  .ph img{position:absolute;display:block}
  .frm{left:0;top:0;width:100%;height:100%}
  .scr{object-fit:cover}`;

// Encabezado y búsqueda de la App Store: texto centrado en la zona segura.
function pageApple({ W, H, safe, phones, icon, label, head, gap }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE(W, H)}
  .txt{position:absolute;left:${safe.x}px;top:${safe.y}px;width:${safe.w}px;height:${safe.h}px;
    display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:${gap}px}
  .txt img{width:${icon}px;height:${icon}px;filter:drop-shadow(0 ${icon * 0.08}px ${icon * 0.15}px rgba(5,10,40,.6))}
  .lab{color:${AMARILLO};font-weight:700;font-size:${label}px;letter-spacing:.14em}
  h1{color:#FFFFFF;font-weight:800;font-size:${head}px;line-height:1.04;letter-spacing:-.025em}
  </style></head><body><div class="glow"></div>${phones.map(iphone).join('')}
  <div class="txt"><img src="${ICON}"><div class="lab">${LABEL}</div>
  <h1>${HEAD}</h1></div></body></html>`;
}

// Gráfico de funciones de Google Play: texto a la izquierda, móviles a la
// derecha. Google recorta y superpone cosas en los bordes: nada importante
// pegado a ellos.
function pagePlay({ W, H }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE(W, H)}
  .glow{background:
    radial-gradient(ellipse 520px 420px at 72% 50%, rgba(${CELESTE},.42), rgba(${CELESTE},.10) 55%, transparent 80%),
    radial-gradient(ellipse 600px 260px at 20% 120%, rgba(252,210,0,.16), transparent 70%)}
  .txt{position:absolute;left:64px;top:0;height:${H}px;width:470px;display:flex;flex-direction:column;justify-content:center;gap:14px}
  .row{display:flex;align-items:center;gap:16px}
  .row img{width:72px;height:72px;filter:drop-shadow(0 6px 12px rgba(5,10,40,.5))}
  .lab{color:${AMARILLO};font-weight:700;font-size:22px;letter-spacing:.14em}
  h1{color:#FFF;font-weight:800;font-size:54px;line-height:1.02;letter-spacing:-.025em}
  p{color:rgba(255,255,255,.82);font-weight:500;font-size:22px}
  </style></head><body><div class="glow"></div>
  ${[
    { shot: 4, x: 560, y: 120, h: 470, rot: -8 },
    { shot: 6, x: 850, y: 120, h: 470, rot: 8 },
    { shot: 1, x: 700, y: 60, h: 500, rot: 0 },
  ]
    .map(android)
    .join('')}
  <div class="txt"><div class="row"><img src="${ICON}"><div class="lab">${LABEL}</div></div>
  <h1>${HEAD}</h1><p>${SUB}</p></div></body></html>`;
}

const ASSETS = {
  // Zona segura medida en las plantillas de Apple (la misma que usa el editor).
  'appstore-encabezado-3840x1646': {
    page: pageApple,
    W: 3840, H: 1646, safe: { x: 1097, y: 493, w: 1646, h: 661 },
    icon: 170, label: 42, head: 124, gap: 26,
    phones: [
      { shot: 4, x: -140, y: 470, h: 1500, rot: -9 },
      { shot: 1, x: 330, y: 250, h: 1500, rot: -3 },
      { shot: 6, x: 3245, y: 470, h: 1500, rot: 9 },
      { shot: 3, x: 2775, y: 250, h: 1500, rot: 3 },
    ],
  },
  'appstore-busqueda-3840x2560': {
    page: pageApple,
    W: 3840, H: 2560, safe: { x: 836, y: 765, w: 2168, h: 1030 },
    icon: 240, label: 56, head: 168, gap: 36,
    phones: [
      { shot: 4, x: -560, y: 900, h: 1900, rot: -9 },
      { shot: 1, x: 40, y: 640, h: 1900, rot: -3 },
      { shot: 6, x: 3469, y: 900, h: 1900, rot: 9 },
      { shot: 3, x: 2869, y: 640, h: 1900, rot: 3 },
    ],
  },
  'play-grafico-funciones-1024x500': { page: pagePlay, W: 1024, H: 500 },
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  for (const [name, a] of Object.entries(ASSETS)) {
    const p = await b.newPage({ viewport: { width: a.W, height: a.H } });
    const html = path.join(OUT, `.${name}.html`);
    fs.writeFileSync(html, a.page(a));
    await p.goto('file://' + html, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(OUT, `${name}.png`) });
    fs.unlinkSync(html);
    await p.close();
  }
  await b.close();
  // Sin canal alfa (Apple lo rechaza) y la versión pequeña de búsqueda.
  execFileSync('python3', ['-c', `
from PIL import Image
o='${OUT}'
for n in ['appstore-encabezado-3840x1646','appstore-busqueda-3840x2560','play-grafico-funciones-1024x500']:
    Image.open(f'{o}/{n}.png').convert('RGB').save(f'{o}/{n}.png')
Image.open(f'{o}/appstore-busqueda-3840x2560.png').resize((1920,1280),Image.LANCZOS).save(f'{o}/appstore-busqueda-1920x1280.png')
`]);
  console.log('ok', fs.readdirSync(OUT));
})();
