/**
 * Simulador de ESCRITURAS contra `database.rules.json`, SOLO para tests.
 *
 * `rulesEngine.ts` contesta «¿quién puede tocar este path?» y deja fuera los
 * `.validate` de forma. Este contesta «¿entra este DATO, escrito por esta
 * persona, con esto ya en la base?»: las expresiones se evalúan tal cual están
 * en el fichero (la sintaxis de las reglas es JavaScript), no con gemelas.
 *
 * Lo que reproduce, igual que lo documenta Firebase:
 *   - `.write` cascadea hacia abajo y en cada nivel mira `data`/`newData` de ESE
 *     nivel; una expresión que revienta (un `null` donde no toca) deniega.
 *   - `.validate` no cascadea: se comprueba en el path escrito y en todos sus
 *     descendientes con dato. Un borrado no se valida.
 */
import type { RuleNode, RuleValue } from './rulesEngine';

type Json = string | number | boolean | null | { [key: string]: Json };

class Snapshot {
  constructor(private readonly value: Json | undefined) {}
  val() {
    return this.value ?? null;
  }
  exists() {
    return this.value !== null && this.value !== undefined;
  }
  child(path: string) {
    return new Snapshot(readAt(this.value, split(path)));
  }
  hasChildren(keys: string[]) {
    return keys.every((k) => this.child(k).exists());
  }
  isString() {
    return typeof this.value === 'string';
  }
  isNumber() {
    return typeof this.value === 'number';
  }
}

const split = (path: string) => path.split('/').filter(Boolean);

function readAt(value: Json | undefined, keys: string[]): Json | undefined {
  let cur = value;
  for (const k of keys) {
    if (typeof cur !== 'object' || cur === null) return undefined;
    cur = cur[k];
  }
  return cur;
}

function writeAt(root: Json, keys: string[], value: Json): Json {
  if (keys.length === 0) return value;
  const base = typeof root === 'object' && root !== null ? root : {};
  const [k, ...rest] = keys;
  const next = { ...base, [k]: writeAt(base[k] ?? null, rest, value) };
  if (next[k] === null) delete next[k];
  return next;
}

/** El hijo de reglas para un segmento: el nombre exacto gana al comodín. */
function step(node: RuleNode | null, key: string, vars: Vars) {
  if (!node) return null;
  const exact = node[key];
  if (typeof exact === 'object') return { node: exact, vars };
  const wild = Object.keys(node).find(
    (k) => k.startsWith('$') && typeof node[k] === 'object',
  );
  if (!wild) return null;
  return { node: node[wild] as RuleNode, vars: { ...vars, [wild]: key } };
}

type Vars = Record<string, string>;

export interface WriteRequest {
  /** Path sin barra inicial, como se le pasa a `ref()`. */
  path: string;
  /** Lo que se escribe; `null` = borrar. */
  value: Json;
  uid?: string | null;
  /** Lo que ya hay en la base. */
  db?: Json;
}

export function canWrite(rules: RuleNode, req: WriteRequest): boolean {
  const before = req.db ?? null;
  const keys = split(req.path);
  const after = writeAt(before, keys, req.value);

  const evaluate = (rule: RuleNode | RuleValue, at: string[], vars: Vars) => {
    if (typeof rule !== 'string') return rule === true;
    // `texto.matches(/re/)` es lo único de las reglas que no es JavaScript.
    const js = rule.replace(
      /([\w$]+(?:\.\w+\([^()]*\))*)\.matches\((\/.+?\/)\)/g,
      '$2.test($1)',
    );
    const scope: Record<string, unknown> = {
      auth: req.uid ? { uid: req.uid } : null,
      root: new Snapshot(before),
      data: new Snapshot(readAt(before, at)),
      newData: new Snapshot(readAt(after, at)),
      now: 1_800_000_000_000,
      ...vars,
    };
    try {
      return (
        new Function(...Object.keys(scope), `return (${js});`)(
          ...Object.values(scope),
        ) === true
      );
    } catch (e) {
      // Un `null` donde no toca deniega; una sintaxis que no se entiende es
      // cosa de este fichero, y no puede pasar por «denegado».
      if (e instanceof TypeError) return false;
      throw e;
    }
  };

  let here: { node: RuleNode; vars: Vars } | null = { node: rules, vars: {} };
  let granted = false;
  for (let i = 0; here; i++) {
    const at = keys.slice(0, i);
    const rule = here.node['.write'];
    if (rule !== undefined && evaluate(rule, at, here.vars)) granted = true;
    if (i === keys.length) break;
    here = step(here.node, keys[i], here.vars);
  }
  if (!granted) return false;

  const valid = (at: string[], node: RuleNode, vars: Vars): boolean => {
    const value = readAt(after, at);
    if (value === null || value === undefined) return true;
    const rule = node['.validate'];
    if (rule !== undefined && !evaluate(rule, at, vars)) return false;
    if (typeof value !== 'object') return true;
    return Object.keys(value).every((k) => {
      const child = step(node, k, vars);
      return !child || valid([...at, k], child.node, child.vars);
    });
  };
  return !here || valid(keys, here.node, here.vars);
}
