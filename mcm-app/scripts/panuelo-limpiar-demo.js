#!/usr/bin/env node
/* eslint-disable no-console */
// Quita las piezas «de muestra» que el Laboratorio Alpha repartía (`via:
// "demo"`, todas las del catálogo de golpe) y deja a esas personas con la
// Chapa OG (la amarilla) y el troncho.
//
// Quién cuenta como afectado: tiene ≥ MIN_DEMO piezas con `via: "demo"`. Las
// piezas conseguidas de verdad (código, intercambio, manual, para todos)
// NO se tocan.
//
// Uso (credenciales de administrador de Firebase, p. ej.
// GOOGLE_APPLICATION_CREDENTIALS apuntando a la cuenta de servicio):
//   node scripts/panuelo-limpiar-demo.js            → simulacro, no escribe
//   node scripts/panuelo-limpiar-demo.js --apply    → escribe (y guarda copia)
// La copia de lo que había va a `panuelo-copia-<fecha>.json` junto al script.
//
// Ver docs/funcionalidades/PANUELO.md («Limpieza de piezas de muestra»).

const MIN_DEMO = 5;
const KEEP = ['chapa-og', 'troncho'];

/**
 * El nodo `/users/{uid}/panuelo` ya limpio, o `null` si la persona no está
 * afectada. Pura: no toca Firebase.
 */
function cleanPanuelo(node, now) {
  if (!node || typeof node !== 'object' || !node.items) return null;
  const demoIds = Object.keys(node.items).filter(
    (id) => node.items[id] && node.items[id].via === 'demo',
  );
  if (demoIds.length < MIN_DEMO) return null;

  const items = { ...node.items };
  const layout = { ...(node.layout || {}) };
  const tallas = { ...(node.tallas || {}) };
  for (const id of demoIds) {
    if (KEEP.includes(id)) continue; // se reponen abajo, con su fecha de ahora
    delete items[id];
    delete layout[id];
    delete tallas[id];
  }
  for (const id of KEEP) {
    items[id] = { at: now, via: 'manual' };
    delete layout[id]; // la app le busca hueco al abrir
  }
  const next = { ...node, items, layout, layoutAt: now };
  if (Object.keys(tallas).length > 0) next.tallas = tallas;
  else delete next.tallas;
  return next;
}

async function main() {
  const apply = process.argv.includes('--apply');
  const admin = require('firebase-admin');
  const fs = require('fs');
  const path = require('path');
  admin.initializeApp({
    databaseURL:
      process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL ||
      process.env.FIREBASE_DATABASE_URL,
  });
  const db = admin.database();
  const users = (await db.ref('users').get()).val() || {};
  const backup = {};
  const changes = {};
  let seen = 0;
  for (const [uid, user] of Object.entries(users)) {
    const node = user && user.panuelo;
    if (!node) continue;
    seen += 1;
    const next = cleanPanuelo(node, Date.now());
    if (!next) continue;
    backup[uid] = node;
    changes[uid] = next;
  }
  const uids = Object.keys(changes);
  console.log(`Pañuelos revisados: ${seen}. Afectados: ${uids.length}.`);
  for (const uid of uids) {
    const before = Object.keys(backup[uid].items).length;
    const after = Object.keys(changes[uid].items).length;
    console.log(`  ${uid}: ${before} piezas → ${after}`);
  }
  if (!apply) {
    console.log('Simulacro: no se ha escrito nada. Repite con --apply.');
    return;
  }
  const file = path.join(
    __dirname,
    `panuelo-copia-${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
  );
  fs.writeFileSync(file, JSON.stringify(backup, null, 2));
  console.log(`Copia guardada en ${file}`);
  for (const uid of uids) {
    await db.ref(`users/${uid}/panuelo`).set(changes[uid]);
  }
  console.log('Hecho.');
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { cleanPanuelo, MIN_DEMO, KEEP };
