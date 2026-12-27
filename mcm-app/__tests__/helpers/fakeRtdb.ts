/**
 * Una Realtime Database de mentira, en memoria, para los tests que necesitan
 * ver qué queda ARRIBA después de varias operaciones de varios móviles.
 *
 * El mock de siempre (`__mocks__/firebase.ts`) contesta lecturas sueltas y no
 * guarda lo que se escribe; aquí las escrituras (también las multi-ruta)
 * cambian un árbol de verdad, `onValue` avisa a quien escucha y se pueden
 * provocar los dos cortes que importan:
 *
 *  - `cut()`: sin cobertura. Nada llega al servidor y nadie contesta.
 *  - `loseNextReply()`: la escritura LLEGA, pero la respuesta se pierde por el
 *    camino (el móvil no sabe si se hizo).
 *
 * `runTransaction` imita al SDK: la primera vuelta es con `null` (todavía no
 * tiene el valor), y si la base no coincide vuelve a llamar con el de verdad.
 */
import * as db from 'firebase/database';

type Snap = { exists: () => boolean; val: () => unknown };
type Json = Record<string, unknown>;

const clone = <T>(v: T): T =>
  v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T);
const parts = (path: string) => path.split('/').filter(Boolean);
const snapOf = (value: unknown): Snap => ({
  exists: () => value !== undefined && value !== null,
  val: () => clone(value ?? null),
});
const never = <T>() => new Promise<T>(() => {});

/** Firebase no guarda `null` ni objetos vacíos. */
function prune(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== 'object' || Array.isArray(value)) return value;
  const out: Json = {};
  for (const [k, v] of Object.entries(value)) {
    const kept = prune(v);
    if (kept !== undefined) out[k] = kept;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function installFakeRtdb() {
  let root: Json = {};
  let isCut = false;
  let loseReply = false;
  const listeners = new Set<{ path: string; cb: (s: Snap) => void }>();

  const read = (path: string): unknown => {
    let node: unknown = root;
    for (const p of parts(path)) {
      if (typeof node !== 'object' || node === null) return undefined;
      node = (node as Json)[p];
    }
    return node;
  };
  const write = (path: string, value: unknown) => {
    const keys = parts(path);
    const last = keys.pop();
    const next = clone(value);
    if (!last) root = (next as Json) ?? {};
    else {
      let node = root;
      for (const k of keys) {
        if (typeof node[k] !== 'object' || node[k] === null) node[k] = {};
        node = node[k] as Json;
      }
      node[last] = next;
    }
    root = (prune(root) as Json) ?? {};
  };
  const notify = (path: string) => {
    if (isCut) return;
    for (const l of [...listeners]) {
      const related =
        path === '' ||
        `${l.path}/`.startsWith(`${path}/`) ||
        `${path}/`.startsWith(`${l.path}/`);
      if (related) l.cb(snapOf(read(l.path)));
    }
  };
  /** Lo que se le contesta al móvil tras una escritura que ha llegado. */
  const reply = async <T>(value: T): Promise<T> => {
    if (!loseReply) return value;
    loseReply = false;
    return never<T>();
  };
  const pathOf = (r: { path?: string } | undefined) => r?.path ?? '';

  (db.get as jest.Mock).mockImplementation(async (r) =>
    isCut ? never() : snapOf(read(pathOf(r))),
  );
  (db.set as jest.Mock).mockImplementation(async (r, value) => {
    if (isCut) return never();
    write(pathOf(r), value);
    notify(pathOf(r));
    return reply(undefined);
  });
  (db.update as jest.Mock).mockImplementation(async (r, changes: Json) => {
    if (isCut) return never();
    const base = pathOf(r);
    for (const [k, v] of Object.entries(changes)) write(`${base}/${k}`, v);
    notify(base);
    return reply(undefined);
  });
  (db.remove as jest.Mock).mockImplementation(async (r) => {
    if (isCut) return never();
    write(pathOf(r), null);
    notify(pathOf(r));
    return reply(undefined);
  });
  (db.onValue as jest.Mock).mockImplementation((r, cb) => {
    const entry = { path: pathOf(r), cb };
    listeners.add(entry);
    void Promise.resolve().then(() => {
      if (!isCut && listeners.has(entry)) cb(snapOf(read(entry.path)));
    });
    return () => listeners.delete(entry);
  });
  (db.runTransaction as jest.Mock).mockImplementation(async (r, apply) => {
    if (isCut) return never();
    const path = pathOf(r);
    let next = apply(null);
    if (next === undefined)
      return { committed: false, snapshot: snapOf(undefined) };
    const current = read(path);
    if (current !== undefined) {
      next = apply(clone(current));
      if (next === undefined) {
        return { committed: false, snapshot: snapOf(current) };
      }
    }
    write(path, next);
    notify(path);
    return reply({ committed: true, snapshot: snapOf(read(path)) });
  });

  return {
    /** Lo que hay guardado en `path` (copia), o `undefined`. */
    at: (path: string) => clone(read(path)),
    put: write,
    /** Como `put`, y además se entera quien esté escuchando. */
    push: (path: string, value: unknown) => {
      write(path, value);
      notify(path);
    },
    /** Los avisos en vivo dejan de llegar a quien escucha ahora. */
    muteListeners: () => listeners.clear(),
    cut: () => {
      isCut = true;
    },
    restore: () => {
      isCut = false;
    },
    loseNextReply: () => {
      loseReply = true;
    },
  };
}
