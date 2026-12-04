// services/comunica/fake/worst.ts
//
// El PEOR CASO del servidor falso (pasada Emil, tanda 4, `break-ui`): los
// mismos datos de siempre, pero con lo que de verdad llega del CRM cuando se
// pone feo — nombres compuestos con dos apellidos largos, grupos y eventos con
// nombre de folleto, correos larguísimos, importes de cuatro cifras. Se
// enciende con `EXPO_PUBLIC_FIREBASE_FIXTURES=worst` (el mismo interruptor que
// el peor caso de Firebase) y NO toca la forma de los datos: solo los textos y
// los importes, para que cualquier pantalla se pueda mirar con ellos.
//
// Se queda en el repo como prueba de regresión: si una pantalla nueva de
// Comunica se rompe con nombres largos, aquí se ve.

import type { FakeData } from './fixtures';
import type { FakeEventData } from './fixturesEvents';

export const worstEnabled = () =>
  process.env.EXPO_PUBLIC_FIREBASE_FIXTURES === 'worst';

const FIRST = [
  'María de los Ángeles',
  'José María',
  'Maria Mercè',
  'Juan Francisco Javier',
  'Ainhoa',
  'Xosé Manuel',
];
const LAST = [
  'Fernández de Córdoba y Gutiérrez-Solana',
  'Sánchez-Villalobos Rodríguez de la Fuente',
  'Puigdomènech i Vilardebò',
  'Etxeberria Arrizabalaga',
  'Martínez',
];

const longer = (name: string) =>
  `${name} (grupo de los martes y jueves, con salida al patio)`;

const pick = <T>(list: readonly T[], i: number) => list[i % list.length];

/** Alarga los nombres de personas, grupos, delegaciones y eventos. */
export function worstData(data: FakeData): FakeData {
  data.delegations = data.delegations.map((d, i) => ({
    ...d,
    name: i === 0 ? `${d.name} de San Juan Bautista del Monte` : d.name,
  }));
  data.people.forEach((p, i) => {
    // Uno de cada tres, el nombre compuesto de verdad; el resto se queda:
    // la lista mezclada es la prueba (no todas las filas iguales).
    if (i % 3 !== 0) return;
    p.firstName = pick(FIRST, i);
    p.lastName = pick(LAST, i);
  });
  data.groups.forEach((g, i) => {
    if (i % 2 === 0) g.name = longer(g.name);
  });
  data.events.forEach((e) => {
    e.name = `${e.name}: encuentro de familias y monitores del curso`;
  });
  Object.values(data.profiles).forEach((pr, i) => {
    if (pr.email)
      pr.email = `${pr.email.split('@')[0]}.fernandez-de-cordoba.gutierrez@colegio-consolacion-villaclara.example.org`;
    if (pr.city && i % 2 === 0) pr.city = 'San Sebastián de los Reyes';
    if (pr.school)
      pr.school =
        'Colegio Nuestra Señora de la Consolación (Sección Secundaria)';
    pr.guardians.forEach((g, j) => {
      if (j === 0) {
        g.firstName = pick(FIRST, i + 1);
        g.lastName = pick(LAST, i + 1);
      }
    });
  });
  for (const k of Object.keys(data.eventNames)) {
    data.eventNames[k] = `${data.eventNames[k]} (sesión de formación ampliada)`;
  }
  for (const p of Object.values(data.personas)) {
    const person = data.people.find((x) => x.id === p.personId);
    if (person) p.name = `${person.firstName} ${person.lastName}`;
  }
  return data;
}

/** Lo mismo para los eventos, actividades e inscripciones. */
export function worstEventData(ev: FakeEventData): FakeEventData {
  ev.events.forEach((e) => {
    e.name = `${e.name}: encuentro de familias, monitores y antiguos alumnos`;
  });
  ev.groups.forEach((g, i) => {
    if (i % 2 === 0) g.name = longer(g.name);
  });
  ev.people.forEach((p, i) => {
    if (i % 3 !== 0) return;
    p.firstName = pick(FIRST, i);
    p.lastName = pick(LAST, i);
  });
  ev.members.forEach((m, i) => {
    if (i % 3 === 0) m.name = `${pick(FIRST, i)} ${pick(LAST, i)}`;
  });
  return ev;
}

/** Importes de cuatro cifras y conceptos largos en los pagos. */
export function worstPayment<T extends { title: string; amountCents: number }>(
  p: T,
  i: number,
): T {
  if (i % 2 !== 0) return p;
  return {
    ...p,
    title: `${p.title} — segundo plazo del campamento de verano en Riaño`,
    amountCents: p.amountCents * 100 + 99,
  };
}
