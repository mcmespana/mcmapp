#!/usr/bin/env node
/**
 * Las reglas de Firebase, sin sustos: comprobar, desplegar, vigilar y volver
 * atrás. Guía para personas: `docs/desarrollo/FIREBASE_REGLAS.md`.
 *
 *   node scripts/reglas-firebase.mjs comprobar   # no cambia nada
 *   node scripts/reglas-firebase.mjs desplegar   # y si algo falla, lo deshace
 *   node scripts/reglas-firebase.mjs vigilar --minutos=60
 *   node scripts/reglas-firebase.mjs volver      # las que había antes
 *   node scripts/reglas-firebase.mjs diario      # ¿siguen siendo las del repo?
 *   node scripts/reglas-firebase.mjs intentos    # bloqueos por minuto (Google)
 *
 * Lo normal es lanzarlo desde GitHub (`deploy-firebase-rules.yml`). La llave
 * sale de `FIREBASE_SERVICE_ACCOUNT_JSON` (Actions) o de `FIREBASE_DB_SECRET`;
 * con `FIREBASE_DATABASE_EMULATOR_HOST` va contra el emulador, que es como lo
 * ensaya `ensayar-despliegue.mjs`.
 *
 * Los registros de Actions son públicos: aquí no se imprime ninguna llave, ni
 * identificadores de personas, ni la IP de nadie.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const FICHERO =
  process.env.REGLAS ?? path.join(AQUI, '..', 'database.rules.json');
const PANEL = 'https://mcmpanel.vercel.app/api/users';
const BANDERAS = ['legacyPanelWrites', 'legacyNotificationsOpen'];

const EMULADOR = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const BASE = EMULADOR
  ? `http://${EMULADOR}`
  : (
      process.env.FIREBASE_DATABASE_URL ??
      process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL ??
      ''
    ).replace(/\/+$/, '');
const NS = process.env.FIREBASE_NS;

class Fallo extends Error {}

const di = (...x) => console.log(...x);

// ── La llave ────────────────────────────────────────────────────────────────

const AMBITO =
  'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email';

/** Cambia la cuenta de servicio por un pase de una hora. */
async function paseDeCuenta(json, scope = AMBITO) {
  const cuenta = JSON.parse(json);
  const ahora = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const sinFirma = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: cuenta.client_email,
    scope,
    aud: 'https://oauth2.googleapis.com/token',
    iat: ahora,
    exp: ahora + 3600,
  })}`;
  const firma = crypto
    .sign('RSA-SHA256', Buffer.from(sinFirma), cuenta.private_key)
    .toString('base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${sinFirma}.${firma}`,
    }),
  });
  if (!res.ok) {
    throw new Fallo(`Google no acepta la cuenta de servicio (${res.status}).`);
  }
  return (await res.json()).access_token;
}

/** `null` si no hay ninguna (una PR de un fork, por ejemplo). */
async function llave() {
  if (EMULADOR) return { cabecera: 'Bearer owner' };
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const pase = await paseDeCuenta(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    return { cabecera: `Bearer ${pase}` };
  }
  if (process.env.FIREBASE_DB_SECRET) {
    return { auth: process.env.FIREBASE_DB_SECRET };
  }
  return null;
}

// ── Hablar con Firebase ─────────────────────────────────────────────────────

let LLAVE = null;

function direccion(ruta, extra = {}, conLlave = false) {
  const url = new URL(`${BASE}/${ruta}.json`);
  if (NS) url.searchParams.set('ns', NS);
  if (conLlave && LLAVE?.auth) url.searchParams.set('auth', LLAVE.auth);
  for (const [k, v] of Object.entries(extra)) url.searchParams.set(k, v);
  return url;
}

const cabeceras = (conLlave) =>
  conLlave && LLAVE?.cabecera ? { Authorization: LLAVE.cabecera } : {};

async function pide(
  ruta,
  { metodo = 'GET', cuerpo, extra, jefe = false } = {},
) {
  const res = await fetch(direccion(ruta, extra, jefe), {
    method: metodo,
    headers: cabeceras(jefe),
    body: cuerpo,
  });
  return { ok: res.ok, status: res.status, texto: await res.text() };
}

/** Con la llave: si no va bien, se para todo. */
async function manda(ruta, opciones) {
  const r = await pide(ruta, { ...opciones, jefe: true });
  if (r.ok) return r.texto;
  if (r.status === 401 || r.status === 403) {
    throw new Fallo(
      `La llave no tiene permiso para «${ruta}» (${r.status}). Tiene que ser de administrador de la base de datos.`,
    );
  }
  throw new Fallo(`Firebase contesta ${r.status} en «${ruta}»: ${r.texto}`);
}

const leeReglas = () => manda('.settings/rules');
const poneReglas = (texto) =>
  manda('.settings/rules', { metodo: 'PUT', cuerpo: texto });
const lee = async (ruta) => JSON.parse(await manda(ruta));
const escribe = (ruta, valor) =>
  manda(ruta, { metodo: 'PUT', cuerpo: JSON.stringify(valor) });

// ── Comparar reglas ─────────────────────────────────────────────────────────

/** Las reglas sin comentarios ni comas de más, para compararlas. */
export function normaliza(texto) {
  const limpio = texto
    .replace(/"(?:\\.|[^"\\])*"|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m) =>
      m.startsWith('"') ? m : ' ',
    )
    .replace(/"(?:\\.|[^"\\])*"|,(?=\s*[}\]])/g, (m) =>
      m.startsWith('"') ? m : '',
    );
  return JSON.stringify(JSON.parse(limpio));
}

/** Base abierta de par en par: como está antes del primer despliegue. */
export function abiertas(texto) {
  const { rules } = JSON.parse(normaliza(texto));
  const si = (v) => v === true || v === 'true';
  return si(rules?.['.read']) || si(rules?.['.write']);
}

const iguales = (a, b) => normaliza(a) === normaliza(b);

// ── Probar como un móvil cualquiera, sin llave ──────────────────────────────

const POCO = { shallow: 'true' };
const TIENE_QUE_LEERSE = [
  ['el cantoral', 'songs/updatedAt'],
  ['los repertorios', 'songs/packs/updatedAt'],
  ['los álbumes', 'albums/updatedAt'],
  ['los calendarios', 'calendars/updatedAt'],
  ['los perfiles', 'profileConfig/updatedAt'],
  ['los avisos', 'notifications', POCO],
  ['el evento activo', 'activities/_meta', POCO],
  ['las lecturas', 'seccion_oracion/lecturas', POCO],
  ['los coros', 'choirs', POCO],
  ['el área técnica', 'tecnica/inventario', POCO],
];
const NO_SE_PUEDE_LEER = [
  ['la base entera', ''],
  ['los usuarios', 'users'],
  ['la configuración privada', '_config'],
  ['la lista de playlists', 'playlistShares'],
];

async function pruebaComoCliente({ escribiendo }) {
  const mal = [];
  await Promise.all([
    ...TIENE_QUE_LEERSE.map(async ([que, ruta, extra]) => {
      if (!(await pide(ruta, { extra })).ok) mal.push(`no se lee ${que}`);
    }),
    ...NO_SE_PUEDE_LEER.map(async ([que, ruta]) => {
      if ((await pide(ruta, { extra: POCO })).ok) mal.push(`se lee ${que}`);
    }),
  ]);
  if (escribiendo) {
    // Lo que hace una app sin sesión, en un sitio que nadie mira.
    const ruta = 'playlistShares/prueba-reglas';
    const cuerpo = JSON.stringify({ v: 2, expiresAt: Date.now() });
    if (!(await pide(ruta, { metodo: 'PUT', cuerpo })).ok) {
      mal.push('no se guarda una playlist');
    }
    await manda(ruta, { metodo: 'DELETE' });

    // Lo que hace el panel: volver a guardar lo mismo que ya hay.
    const [panel, fecha] = await Promise.all([
      lee('_config/legacyPanelWrites'),
      lee('albums/updatedAt'),
    ]);
    if (panel === true && fecha !== null) {
      const r = await pide('albums/updatedAt', {
        metodo: 'PUT',
        cuerpo: JSON.stringify(fecha),
      });
      if (!r.ok) mal.push('el panel no puede guardar');
    }
  }
  return mal;
}

// ── Vigilar lo que pasa de verdad ───────────────────────────────────────────

/**
 * Denegaciones que son las reglas haciendo su trabajo (curiosos, una sesión
 * caducada, un intercambio que llega tarde). Se cuentan y no pasa nada. Todo lo
 * demás es algo que una app o el panel necesita y nadie había previsto.
 */
const NORMALES = [
  /^(users|_config|panueloTrades)(\/|$)/,
  /^recursos\/(items|reacciones|updatedAt)/,
  // El editor web la prueba y, si no puede, va código a código.
  /^playlistShares$/,
];

/**
 * En la raíz, un `update` son varias rutas a la vez (así guarda el panel los
 * eventos): eso sí hace falta. Leerla o escribirla entera, no.
 */
const esNormal = (nombre, ruta) =>
  ruta === '' ? !/update/.test(nombre) : NORMALES.some((r) => r.test(ruta));

/** Sin identificadores: `users/aB3…` → `users/…`. */
const tapa = (ruta) =>
  ruta
    .split('/')
    .map((t) => (/\d{4}|^.{16,}$/.test(t) ? '…' : t))
    .join('/');

const hora = (ms) =>
  new Date(ms).toLocaleString('es-ES', {
    timeZone: 'Europe/Madrid',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Qué clase de programa ha sido, sin nada que señale a una persona. */
function desdeDonde(cliente) {
  const quien = String(cliente?.userAgent?.userAgentString ?? '');
  if (/curl|python|node|undici|wget|go-http/i.test(quien)) return 'un programa';
  if (/okhttp|cfnetwork|darwin|dalvik|expo/i.test(quien)) return 'un móvil';
  if (/mozilla/i.test(quien)) return 'un navegador';
  return 'sin identificar';
}

/**
 * Escucha a Firebase `segundos` y devuelve lo que se ha denegado: sin querer
 * (`inesperadas`) y como debe ser (`normales`, para poder contar quién llama).
 */
async function vigila(segundos) {
  const inesperadas = new Map();
  const normales = [];
  let operaciones = 0;
  const corta = new AbortController();
  const fin = Date.now() + segundos * 1000;
  let reloj = setTimeout(() => corta.abort(), segundos * 1000);

  const apunta = (suceso) => {
    if (!Array.isArray(suceso?.path)) return;
    operaciones += 1;
    if (suceso.allowed !== false) return;
    const ruta = suceso.path.join('/');
    if (esNormal(String(suceso.name), ruta)) {
      // De lo cerrado, solo la primera parte: detrás van uid y códigos.
      const zona = /^(users|panueloTrades)\//.test(ruta)
        ? `${suceso.path[0]}/…`
        : tapa(ruta);
      normales.push(
        `${hora(suceso.timestamp ?? Date.now())} · /${zona} (${suceso.name}) · ${desdeDonde(suceso.client)}`,
      );
      return;
    }
    if (inesperadas.size === 0) {
      // Con una basta para deshacer; unos segundos más dicen si hay otras.
      clearTimeout(reloj);
      reloj = setTimeout(() => corta.abort(), 5000);
    }
    inesperadas.set(`${suceso.name} /${tapa(ruta)}`, true);
  };

  while (Date.now() < fin && !corta.signal.aborted) {
    try {
      const res = await fetch(direccion('.settings/profile', {}, true), {
        headers: { ...cabeceras(true), Accept: 'text/event-stream' },
        signal: corta.signal,
      });
      if (!res.ok) throw new Fallo(`No se puede vigilar (${res.status}).`);
      let resto = '';
      for await (const trozo of res.body.pipeThrough(new TextDecoderStream())) {
        const lineas = (resto + trozo).split('\n');
        resto = lineas.pop();
        for (const l of lineas) {
          if (l.startsWith('data: {')) apunta(JSON.parse(l.slice(6)));
        }
      }
    } catch (e) {
      if (corta.signal.aborted) break;
      if (e instanceof Fallo) throw e;
      // Se corta la conexión de vez en cuando: se vuelve a abrir.
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  clearTimeout(reloj);
  return { operaciones, normales, inesperadas: [...inesperadas.keys()] };
}

// ── Órdenes ─────────────────────────────────────────────────────────────────

async function estado() {
  const [puestas, ...banderas] = await Promise.all([
    leeReglas(),
    ...BANDERAS.map((b) => lee(`_config/${b}`)),
  ]);
  const nuevas = fs.readFileSync(FICHERO, 'utf8');
  return { puestas, nuevas, banderas };
}

async function comprobar() {
  const { puestas, nuevas, banderas } = await estado();
  // Ensayo de Google: revisa las reglas y la llave, y no publica nada.
  await manda('.settings/rules', {
    metodo: 'PUT',
    cuerpo: nuevas,
    extra: { dryRun: 'true' },
  });
  di('✓ Firebase da por buenas las reglas y la llave sirve para ponerlas.');
  if (iguales(puestas, nuevas)) di('✓ Ya están desplegadas.');
  else if (abiertas(puestas)) {
    di('· Falta el primer despliegue.');
  } else di('· Hay cambios sin desplegar.');
  BANDERAS.forEach((b, i) =>
    di(`· ${b}: ${banderas[i] ?? 'sin poner (se pone sola al desplegar)'}`),
  );
  if (!EMULADOR) {
    const panel = await fetch(PANEL).then(
      (r) => r.status,
      () => 0,
    );
    di(
      panel === 401
        ? '✓ Usuarios del panel: preparado.'
        : '· Usuarios del panel: falta FIREBASE_DB_SECRET en Vercel. No impide desplegar.',
    );
  }
}

/** Vuelve a poner `texto` y se asegura de que se ha quedado puesto. */
async function deshaz(texto) {
  await poneReglas(texto);
  if (!iguales(await leeReglas(), texto)) {
    throw new Fallo('NO se han podido devolver las reglas de antes.');
  }
}

async function desplegar({ soloSiYaHubo, segundos }) {
  const { puestas, nuevas, banderas } = await estado();
  if (iguales(puestas, nuevas))
    return di('✓ Ya estaban puestas. Nada que hacer.');
  if (soloSiYaHubo && abiertas(puestas)) {
    return di(
      '· El primer despliegue lo decide una persona: Actions → Reglas de Firebase → Run workflow → desplegar.',
    );
  }

  await comprobar();
  // Antes que nada, la vuelta atrás. En /_config no lee ningún cliente.
  await escribe('_config/reglas', {
    anterior: puestas,
    cuando: new Date().toISOString(),
    commit: process.env.GITHUB_SHA ?? null,
  });
  di('✓ Guardadas las de ahora, por si hay que volver.');
  // Sin banderas el panel se queda sin permisos en el acto. Una que ya esté
  // (aunque sea apagada) se respeta.
  for (const [i, b] of BANDERAS.entries()) {
    if (banderas[i] === null) await escribe(`_config/${b}`, true);
  }

  try {
    await poneReglas(nuevas);
    if (!iguales(await leeReglas(), nuevas)) {
      throw new Fallo('Firebase no se ha quedado con las reglas nuevas.');
    }
    di('✓ Reglas puestas. Probando como un móvil y como el panel…');
    const mal = await pruebaComoCliente({ escribiendo: true });
    if (mal.length) throw new Fallo(mal.join('; '));
    di('✓ Se lee y se guarda lo que toca, y lo privado está cerrado.');
    if (segundos) await exigeSinDenegadas(segundos);
  } catch (e) {
    await deshaz(puestas);
    throw new Fallo(
      `${e.message}\n  He vuelto a poner las reglas de antes: todo sigue como estaba.`,
    );
  }
  // Para el workflow: solo se vigila si de verdad se ha desplegado algo.
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, 'desplegado=si\n');
  }
}

async function exigeSinDenegadas(segundos) {
  const { operaciones, normales, inesperadas } = await vigila(segundos);
  if (inesperadas.length) {
    throw new Fallo(
      `Se ha denegado algo que alguien necesita:\n  ${inesperadas.join('\n  ')}`,
    );
  }
  di(
    `✓ ${operaciones} operaciones de verdad en ${Math.round(segundos / 60)} min, ninguna denegada sin querer (${normales.length} bien denegadas).`,
  );
  normales.slice(0, 200).forEach((n) => di(`  ${n}`));
}

async function vigilar(segundos) {
  if (abiertas(await leeReglas()))
    return di('· No hay reglas puestas que vigilar.');
  try {
    await exigeSinDenegadas(segundos);
  } catch (e) {
    const anterior = (await lee('_config/reglas'))?.anterior;
    if (!anterior || !(e instanceof Fallo)) throw e;
    await deshaz(anterior);
    throw new Fallo(`${e.message}\n  He vuelto a poner las reglas de antes.`);
  }
}

async function volver() {
  const guardado = await lee('_config/reglas');
  if (!guardado?.anterior)
    throw new Fallo('No hay reglas guardadas a las que volver.');
  await deshaz(guardado.anterior);
  di(
    `✓ Puestas las reglas que había antes del despliegue del ${guardado.cuando}.`,
  );
  if (abiertas(guardado.anterior)) {
    di('· Ojo: son las de antes del primer despliegue, sin protección.');
  }
}

/** Cada noche: que nadie las haya cambiado a mano y que todo siga leyéndose. */
async function diario() {
  const { puestas, nuevas, banderas } = await estado();
  if (abiertas(puestas)) return di('· Falta el primer despliegue.');
  const mal = await pruebaComoCliente({ escribiendo: false });
  if (!iguales(puestas, nuevas)) {
    mal.push('las reglas puestas no son las de mcm-app/database.rules.json');
  }
  BANDERAS.forEach((b, i) => {
    if (banderas[i] === null) mal.push(`falta /_config/${b}`);
  });
  if (mal.length) throw new Fallo(mal.join('; '));
  di('✓ Las reglas puestas son las del repositorio y todo se lee bien.');
}

/**
 * Cuántas operaciones ha bloqueado Firebase, minuto a minuto. Lo apunta Google
 * (Cloud Monitoring, unas seis semanas) y no dice ni la ruta ni quién: eso solo
 * se ve en directo, con `vigilar`.
 */
async function intentos(horas) {
  const json = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!json) return di('· Los intentos solo se pueden contar desde GitHub.');
  const pase = await paseDeCuenta(
    json,
    'https://www.googleapis.com/auth/monitoring.read',
  );
  const url = new URL(
    `https://monitoring.googleapis.com/v3/projects/${JSON.parse(json).project_id}/timeSeries`,
  );
  const ahora = Date.now();
  const pregunta = {
    filter:
      'metric.type="firebasedatabase.googleapis.com/rules/evaluation_count"',
    'interval.startTime': new Date(ahora - horas * 3600e3).toISOString(),
    'interval.endTime': new Date(ahora).toISOString(),
    'aggregation.alignmentPeriod': '60s',
    'aggregation.perSeriesAligner': 'ALIGN_SUM',
    'aggregation.crossSeriesReducer': 'REDUCE_SUM',
  };
  for (const [k, v] of Object.entries(pregunta)) url.searchParams.set(k, v);
  for (const campo of ['metric.label.result', 'metric.label.request_method']) {
    url.searchParams.append('aggregation.groupByFields', campo);
  }
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${pase}` },
  });
  const cuerpo = await res.json().catch(() => ({}));
  if (!res.ok) {
    const porque = cuerpo.error?.details?.find((d) => d.reason)?.reason;
    return di(
      `· Google no deja contar los intentos (${res.status} ${porque ?? cuerpo.error?.status ?? ''}).`,
    );
  }
  const series = cuerpo.timeSeries ?? [];
  const suma = (s) =>
    s.points.reduce((n, p) => n + Number(p.value.int64Value ?? 0), 0);
  di(`Reglas en las últimas ${horas} h:`);
  if (!series.length) di('· Google no tiene datos de ese rato.');
  // Lo permitido en ese minuto ayuda a saber quién era: un repaso del editor lee
  // cientos de cosas seguidas; una persona, unas pocas.
  const permitidas = new Map();
  for (const s of series) {
    if (s.metric?.labels?.result !== 'ALLOW') continue;
    for (const p of s.points) {
      const k = p.interval.startTime;
      permitidas.set(k, (permitidas.get(k) ?? 0) + Number(p.value.int64Value));
    }
  }
  for (const s of series) {
    const { result, request_method: metodo } = s.metric?.labels ?? {};
    di(`· ${result} ${metodo}: ${suma(s)}`);
    if (result === 'ALLOW') continue;
    for (const p of [...s.points].reverse()) {
      const n = Number(p.value.int64Value ?? 0);
      const cuando = p.interval.startTime;
      if (!n) continue;
      di(
        `    ${hora(Date.parse(cuando))}: ${n} (y ${permitidas.get(cuando) ?? 0} permitidas)`,
      );
    }
  }
}

// ── Arranque ────────────────────────────────────────────────────────────────

const [orden, ...opciones] = process.argv.slice(2);
const minutos = Number(
  opciones.find((o) => o.startsWith('--minutos='))?.split('=')[1] ?? 0,
);
const ORDENES = {
  comprobar,
  desplegar: () =>
    desplegar({
      soloSiYaHubo: opciones.includes('--solo-si-ya-hubo'),
      segundos: minutos * 60,
    }),
  vigilar: () => vigilar(minutos * 60),
  volver,
  diario,
  intentos: () =>
    intentos(
      Number(
        opciones.find((o) => o.startsWith('--horas='))?.split('=')[1] ?? 24,
      ),
    ),
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    if (!ORDENES[orden]) {
      throw new Fallo(`Órdenes: ${Object.keys(ORDENES).join(', ')}.`);
    }
    LLAVE = await llave();
    if (!LLAVE || !BASE) {
      di('· Sin llave de Firebase no se puede comprobar nada. Se omite.');
      process.exit(orden === 'comprobar' || orden === 'diario' ? 0 : 1);
    }
    await ORDENES[orden]();
  } catch (e) {
    // Solo mensajes propios: uno de red podría llevar la dirección con la llave.
    console.error(
      `✗ ${e instanceof Fallo ? e.message : `Fallo de red o de programa (${e.name}).`}`,
    );
    process.exit(1);
  }
}
