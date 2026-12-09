// Genera las creatividades horizontales de la App Store (encabezado y
// resultados de búsqueda) con las capturas de `public/screenshots/apple/iphone/es`.
// Uso: node creatividades/generar.js  → creatividades/salida/*.png
// Necesita Playwright (en las máquinas de Claude ya está) y Python con Pillow
// para quitar el canal alfa y sacar el 1920×1280.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'salida');
const url = (p) => 'file://' + path.join(ROOT, p);
const SHOT = (n) => url(`public/screenshots/apple/iphone/es/0${n}.png`);
const FRAME = url('public/frames/iphone-portrait.png');
const ICON = url('public/app-icon-round.png');

// El marco mide 1470×3000 y la pantalla (1320×2868) empieza en (75, 66).
function phone({ shot, x, y, h, rot }) {
  const k = h / 3000;
  return `<div class="ph" style="left:${x}px;top:${y}px;width:${1470 * k}px;height:${h}px;transform:rotate(${rot}deg)">
    <img class="scr" src="${SHOT(shot)}" style="left:${75 * k}px;top:${66 * k}px;width:${1320 * k}px;height:${2868 * k}px;border-radius:${170 * k}px">
    <img class="frm" src="${FRAME}"></div>`;
}

function page({ W, H, safe, phones, icon, label, head, gap }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{width:${W}px;height:${H}px;overflow:hidden;font-family:Inter,sans-serif;background:#0D0C0A;position:relative}
  .glow{position:absolute;inset:0;background:
    radial-gradient(ellipse ${W * 0.42}px ${H * 0.62}px at 50% 46%, rgba(255,190,46,.30), rgba(255,190,46,.10) 45%, transparent 75%),
    radial-gradient(ellipse ${W * 0.7}px ${H * 0.5}px at 50% 115%, rgba(255,190,46,.10), transparent 70%)}
  .ph{position:absolute;filter:drop-shadow(0 ${H * 0.03}px ${H * 0.05}px rgba(0,0,0,.75))}
  .ph img{position:absolute;display:block}
  .frm{left:0;top:0;width:100%;height:100%}
  .scr{object-fit:cover}
  .txt{position:absolute;left:${safe.x}px;top:${safe.y}px;width:${safe.w}px;height:${safe.h}px;
    display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:${gap}px}
  .txt img{width:${icon}px;height:${icon}px;filter:drop-shadow(0 ${icon * 0.08}px ${icon * 0.15}px rgba(0,0,0,.6))}
  .lab{color:#FFBE2E;font-weight:600;font-size:${label}px;letter-spacing:.12em}
  h1{color:#FAF7F0;font-weight:700;font-size:${head}px;line-height:1.04;letter-spacing:-.025em}
  </style></head><body><div class="glow"></div>${phones.map(phone).join('')}
  <div class="txt"><img src="${ICON}"><div class="lab">MCM CANTORAL</div>
  <h1>Todo un cantoral<br>en tu bolsillo.</h1></div></body></html>`;
}

const ASSETS = {
  // Zona segura medida en las plantillas de Apple (la misma que usa el editor).
  'encabezado-3840x1646': {
    W: 3840, H: 1646, safe: { x: 1097, y: 493, w: 1646, h: 661 },
    icon: 170, label: 42, head: 132, gap: 26,
    phones: [
      { shot: 1, x: -140, y: 470, h: 1500, rot: -9 },
      { shot: 2, x: 330, y: 250, h: 1500, rot: -3 },
      { shot: 4, x: 3245, y: 470, h: 1500, rot: 9 },
      { shot: 3, x: 2775, y: 250, h: 1500, rot: 3 },
    ],
  },
  'busqueda-3840x2560': {
    W: 3840, H: 2560, safe: { x: 836, y: 765, w: 2168, h: 1030 },
    icon: 240, label: 56, head: 180, gap: 36,
    phones: [
      { shot: 1, x: -560, y: 900, h: 1900, rot: -9 },
      { shot: 2, x: 40, y: 640, h: 1900, rot: -3 },
      { shot: 4, x: 3469, y: 900, h: 1900, rot: 9 },
      { shot: 3, x: 2869, y: 640, h: 1900, rot: 3 },
    ],
  },
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  for (const [name, a] of Object.entries(ASSETS)) {
    const p = await b.newPage({ viewport: { width: a.W, height: a.H } });
    const html = path.join(OUT, `.${name}.html`);
    fs.writeFileSync(html, page(a));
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
for n in ['encabezado-3840x1646','busqueda-3840x2560']:
    Image.open(f'{o}/{n}.png').convert('RGB').save(f'{o}/{n}.png')
Image.open(f'{o}/busqueda-3840x2560.png').resize((1920,1280),Image.LANCZOS).save(f'{o}/busqueda-1920x1280.png')
`]);
  console.log('ok', fs.readdirSync(OUT));
})();
