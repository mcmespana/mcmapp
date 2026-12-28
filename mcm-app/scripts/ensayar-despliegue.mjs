#!/usr/bin/env node
/**
 * Ensaya `reglas-firebase.mjs` entero contra el emulador: el primer despliegue,
 * repetirlo, volver atrás y, sobre todo, que se deshace solo cuando unas reglas
 * romperían algo. Va dentro de `npm run test:reglas`.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { abiertas, normaliza } from './reglas-firebase.mjs';

const HOST = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
if (!HOST || !/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(HOST)) {
  console.error(
    'Sin emulador local no se ensaya nada. Usa: npm run test:reglas',
  );
  process.exit(2);
}

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const BUENAS = path.join(AQUI, '..', 'database.rules.json');
const buenas = fs.readFileSync(BUENAS, 'utf8');
/** Como está la base de verdad hasta el primer despliegue. */
const ABIERTAS =
  '{ "rules": { ".read": "true", // 2025\n ".write": "true", } }';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'reglas-'));

const DATOS = {
  _config: { cantoral: { admins: { ana: { at: 1 } } } },
  songs: { updatedAt: 1, packs: { updatedAt: 1 } },
  albums: { updatedAt: '1' },
  users: { ana: { contigo: { habits: 1 } } },
  choirs: { c: { name: 'Coro' } },
};

async function jefe(ns, ruta, metodo = 'GET', cuerpo) {
  const res = await fetch(`http://${HOST}/${ruta}.json?ns=${ns}`, {
    method: metodo,
    headers: { Authorization: 'Bearer owner' },
    body: cuerpo,
  });
  return res.text();
}
const reglas = (ns) => jefe(ns, '.settings/rules');
const dato = async (ns, ruta) => JSON.parse(await jefe(ns, ruta));

async function prepara(ns, puestas = ABIERTAS, datos = DATOS) {
  await jefe(ns, '.settings/rules', 'PUT', puestas);
  await jefe(ns, '', 'PUT', JSON.stringify(datos));
}

function ejecuta(ns, orden, { opciones = [], fichero = BUENAS } = {}) {
  return new Promise((listo) => {
    const p = spawn(
      process.execPath,
      [path.join(AQUI, 'reglas-firebase.mjs'), orden, ...opciones],
      { env: { ...process.env, FIREBASE_NS: ns, REGLAS: fichero } },
    );
    let salida = '';
    p.stdout.on('data', (d) => (salida += d));
    p.stderr.on('data', (d) => (salida += d));
    p.on('close', (codigo) => listo({ codigo, salida }));
  });
}

/** Las reglas buenas con un nodo quitado: el descuido más probable. */
function sin(nodo) {
  const r = JSON.parse(normaliza(buenas));
  delete r.rules[nodo];
  const f = path.join(TMP, `sin-${nodo}.json`);
  fs.writeFileSync(f, JSON.stringify(r));
  return f;
}

const iguales = async (ns, texto) =>
  normaliza(await reglas(ns)) === normaliza(texto);

/** [qué se ensaya, cómo → true si ha ido como tiene que ir] */
const ENSAYOS = [
  [
    'el primer despliegue no sale solo al fusionar',
    async (ns) => {
      await prepara(ns);
      const r = await ejecuta(ns, 'desplegar', {
        opciones: ['--solo-si-ya-hubo'],
      });
      return r.codigo === 0 && abiertas(await reglas(ns));
    },
  ],
  [
    'comprobar no cambia nada',
    async (ns) => {
      await prepara(ns);
      const r = await ejecuta(ns, 'comprobar');
      return (
        r.codigo === 0 &&
        abiertas(await reglas(ns)) &&
        JSON.stringify(await dato(ns, '_config')) ===
          JSON.stringify(DATOS._config)
      );
    },
  ],
  [
    'desplegar: banderas puestas, reglas puestas, copia guardada; y se puede volver',
    async (ns) => {
      await prepara(ns);
      const uno = await ejecuta(ns, 'desplegar');
      const config = await dato(ns, '_config');
      const bien =
        uno.codigo === 0 &&
        (await iguales(ns, buenas)) &&
        config.legacyPanelWrites === true &&
        config.legacyNotificationsOpen === true &&
        config.cantoral.admins.ana.at === 1 &&
        (await dato(ns, 'playlistShares')) === null;
      const dos = await ejecuta(ns, 'desplegar');
      const diario = await ejecuta(ns, 'diario');
      const atras = await ejecuta(ns, 'volver');
      return (
        bien &&
        dos.salida.includes('Nada que hacer') &&
        diario.codigo === 0 &&
        atras.codigo === 0 &&
        (await iguales(ns, ABIERTAS))
      );
    },
  ],
  [
    'un cambio posterior sí sale solo, y respeta una bandera apagada',
    async (ns) => {
      const antes = fs.readFileSync(sin('wordle'), 'utf8');
      await prepara(ns, antes, {
        ...DATOS,
        _config: { legacyPanelWrites: false, legacyNotificationsOpen: true },
      });
      const r = await ejecuta(ns, 'desplegar', {
        opciones: ['--solo-si-ya-hubo'],
      });
      return (
        r.codigo === 0 &&
        (await iguales(ns, buenas)) &&
        (await dato(ns, '_config/legacyPanelWrites')) === false
      );
    },
  ],
  [
    'si las reglas nuevas rompen la app, vuelve a las de antes',
    async (ns) => {
      await prepara(ns);
      const r = await ejecuta(ns, 'desplegar', { fichero: sin('choirs') });
      return (
        r.codigo === 1 &&
        r.salida.includes('no se lee los coros') &&
        (await iguales(ns, ABIERTAS))
      );
    },
  ],
  [
    'si no son reglas válidas, ni las pone',
    async (ns) => {
      const f = path.join(TMP, 'malas.json');
      fs.writeFileSync(f, '{"rules":{".read":"no_existe()"}}');
      await prepara(ns);
      const r = await ejecuta(ns, 'desplegar', { fichero: f });
      return (
        r.codigo === 1 &&
        abiertas(await reglas(ns)) &&
        (await dato(ns, '_config/reglas')) === null
      );
    },
  ],
  [
    'vigilando: si a alguien se le deniega algo que nadie había previsto, avisa y no toca las reglas',
    async (ns) => {
      await prepara(ns);
      const f = sin('surveyReports');
      await ejecuta(ns, 'desplegar', { fichero: f });
      const vigilando = ejecuta(ns, 'vigilar', {
        opciones: ['--minutos=0.25'],
        fichero: f,
      });
      // Un curioso (normal) y alguien abriendo un informe (no lo es).
      const pide = (ruta) => fetch(`http://${HOST}/${ruta}.json?ns=${ns}`);
      const cada = setInterval(() => {
        pide('users');
        pide('surveyReports/informe-de-prueba/data');
      }, 500);
      const r = await vigilando;
      clearInterval(cada);
      return (
        r.codigo === 1 &&
        r.salida.includes('/surveyReports/…/data') &&
        !r.salida.includes('/users') &&
        (await iguales(ns, fs.readFileSync(f, 'utf8')))
      );
    },
  ],
  [
    'vigilando: los curiosos no tiran nada',
    async (ns) => {
      await prepara(ns);
      await ejecuta(ns, 'desplegar');
      const vigilando = ejecuta(ns, 'vigilar', {
        opciones: ['--minutos=0.05'],
      });
      const cada = setInterval(() => {
        fetch(`http://${HOST}/users.json?ns=${ns}`);
        fetch(`http://${HOST}/.json?ns=${ns}`);
      }, 300);
      const r = await vigilando;
      clearInterval(cada);
      return r.codigo === 0 && (await iguales(ns, buenas));
    },
  ],
  [
    'si alguien las cambia a mano, el repaso diario avisa',
    async (ns) => {
      await prepara(ns, fs.readFileSync(sin('panuelo'), 'utf8'), {
        ...DATOS,
        _config: { legacyPanelWrites: true, legacyNotificationsOpen: true },
      });
      const r = await ejecuta(ns, 'diario');
      return r.codigo === 1 && r.salida.includes('no son las de');
    },
  ],
];

const resultados = await Promise.all(
  ENSAYOS.map(async ([que, prueba], i) => {
    try {
      return [que, await prueba(`ensayo-${process.pid}-${i}`)];
    } catch (e) {
      return [`${que} (${e.message})`, false];
    }
  }),
);
for (const [que, bien] of resultados) console.log(`${bien ? '✓' : '✗'} ${que}`);
fs.rmSync(TMP, { recursive: true });
process.exit(resultados.every(([, bien]) => bien) ? 0 : 1);
