/**
 * La cola de escrituras no pierde, no duplica ni da por subido lo que no toca:
 * qué pasa al corregir mientras sube, al cerrarse la app a mitad de una subida,
 * al encolar antes de haber leído el móvil y al reintentar lo atascado. Si algo
 * de esto falla, un monitor pierde una lista o se sube la que no era.
 */
import {
  createOutbox,
  MAX_ATTEMPTS,
  STUCK_RETRY_MS,
  type OutboxEntry,
} from '@/services/comunica/outbox';
import { ComunicaApiError } from '@/services/comunica/client';
import {
  memoryBackend,
  readDrawer,
  setStorageBackend,
  writeDrawer,
} from '@/services/comunica/storage';

const crmDown = () => new ComunicaApiError('crm_unavailable', 'caído', 503);
const forbidden = () => new ComunicaApiError('forbidden', 'no puedes', 403);

type Handler = (e: OutboxEntry) => Promise<unknown>;

/** Una respuesta del servidor que llega cuando el test quiere. */
function deferred() {
  let resolve!: (v: unknown) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<unknown>((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}

function boxWith(handler: Handler, personId = 'p1') {
  let t = 1_000_000;
  const applied: { clientId: string; result: unknown }[] = [];
  const box = createOutbox({
    personId,
    handlers: { roll: handler },
    now: () => t,
    schedule: () => undefined,
    onApplied: (e, result) => applied.push({ clientId: e.clientId, result }),
  });
  return { box, applied, advance: (ms: number) => (t += ms) };
}

const roll = (clientId: string, payload: unknown, key = 'roll:s1:g1') => ({
  key,
  kind: 'roll',
  payload,
  clientId,
});

/** Deja correr las promesas ya resueltas. */
const settle = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

const saved = async (personId = 'p1') =>
  (await readDrawer<OutboxEntry[]>(personId, 'outbox')) ?? [];

describe('corregir una lista mientras la anterior está subiendo', () => {
  beforeEach(() => setStorageBackend(memoryBackend()));

  it('que suba la vieja no da por guardada la corrección: la nueva sube después', async () => {
    const first = deferred();
    const second = deferred();
    const sent: unknown[] = [];
    const { box, applied } = boxWith((e) => {
      sent.push(e.payload);
      return sent.length === 1 ? first.promise : second.promise;
    });
    await box.enqueue(roll('vieja', { ana: 'yes' }));
    await settle();
    await box.enqueue(roll('nueva', { ana: 'no' }));
    first.resolve('ok-vieja');
    await settle();

    // Nada se anuncia como subido con la respuesta de la versión sustituida.
    expect(applied).toEqual([]);
    expect(box.get('roll:s1:g1')?.status).toBe('sending');
    expect(box.get('roll:s1:g1')?.result).toBeUndefined();

    second.resolve('ok-nueva');
    await box.flush();
    expect(sent).toEqual([{ ana: 'yes' }, { ana: 'no' }]);
    expect(applied).toEqual([{ clientId: 'nueva', result: 'ok-nueva' }]);
    expect(box.entries()).toHaveLength(1);
  });

  it('que rechacen la vieja no marca como rechazada la corrección', async () => {
    const first = deferred();
    let calls = 0;
    const { box } = boxWith(() => {
      calls += 1;
      return calls === 1 ? first.promise : Promise.resolve('ok');
    });
    await box.enqueue(roll('vieja', 1));
    await settle();
    await box.enqueue(roll('nueva', 2));
    first.reject(forbidden());
    await box.flush();
    expect(box.get('roll:s1:g1')).toMatchObject({
      clientId: 'nueva',
      status: 'applied',
    });
    expect(box.get('roll:s1:g1')?.error).toBeUndefined();
  });

  it('una lista rechazada no frena las de los demás grupos', async () => {
    const { box } = boxWith(async (e) => {
      if (e.key === 'roll:s1:g1') throw forbidden();
      return 'ok';
    });
    await box.enqueue(roll('a', 1, 'roll:s1:g1'));
    await box.enqueue(roll('b', 2, 'roll:s1:g2'));
    await box.flush();
    expect(box.get('roll:s1:g1')?.status).toBe('failed');
    expect(box.get('roll:s1:g2')?.status).toBe('applied');
  });
});

describe('cerrar la app y volver a abrirla', () => {
  beforeEach(() => setStorageBackend(memoryBackend()));

  it('si se cerró MIENTRAS subía, al abrir se vuelve a mandar con el mismo clientId', async () => {
    const before = boxWith(() => new Promise(() => {}));
    await before.box.enqueue(roll('c1', { ana: 'yes' }));
    await settle();
    // El móvil la tiene como «subiendo» y la app muere aquí.
    expect((await saved())[0].status).toBe('sending');

    const sent: OutboxEntry[] = [];
    const after = boxWith(async (e) => {
      sent.push({ ...e });
      return 'ok';
    });
    await after.box.load();
    await after.box.flush();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ clientId: 'c1', payload: { ana: 'yes' } });
    expect(after.box.get('roll:s1:g1')?.status).toBe('applied');
  });

  it('lo ya subido no se guarda: al abrir otra vez no se repite el envío', async () => {
    const { box } = boxWith(async () => 'ok');
    await box.enqueue(roll('c1', 1));
    await box.flush();
    expect(await saved()).toEqual([]);
  });

  it('lo encolado antes de acabar de leer el móvil convive con lo de otros grupos y gana en el suyo', async () => {
    const old = boxWith(async () => {
      throw new ComunicaApiError('network', 'sin red');
    });
    await old.box.enqueue(roll('viejo-g1', 'g1 de ayer', 'roll:s1:g1'));
    await old.box.enqueue(roll('viejo-g2', 'g2 de ayer', 'roll:s1:g2'));
    await old.box.flush();
    old.box.dispose();

    const sent: unknown[] = [];
    const now = boxWith(async (e) => {
      sent.push(e.payload);
      return 'ok';
    });
    now.advance(60 * 60_000);
    const loading = now.box.load();
    await now.box.enqueue(roll('nuevo-g1', 'g1 de hoy', 'roll:s1:g1'));
    await loading;
    await now.box.wake();
    expect([...sent].sort()).toEqual(['g1 de hoy', 'g2 de ayer']);
    expect(now.box.entries()).toHaveLength(2);
  });

  it('un cajón con basura no rompe la cola: se puede seguir guardando', async () => {
    await writeDrawer('p1', 'outbox', { roto: true });
    const { box } = boxWith(async () => 'ok');
    await box.load();
    await box.enqueue(roll('c1', 1));
    await box.flush();
    expect(box.get('roll:s1:g1')?.status).toBe('applied');
  });

  it('la cola de una persona no aparece en la de otra que entra en el mismo móvil', async () => {
    const a = boxWith(() => new Promise(() => {}), 'ana');
    await a.box.enqueue(roll('de-ana', 1));
    a.box.dispose();
    const sent = jest.fn().mockResolvedValue('ok');
    const b = boxWith(sent, 'berta');
    await b.box.load();
    await b.box.wake();
    expect(b.box.entries()).toEqual([]);
    expect(sent).not.toHaveBeenCalled();
  });
});

describe('reintentar y descartar', () => {
  beforeEach(() => setStorageBackend(memoryBackend()));

  it('«Reintentar» una atascada empieza la cuenta de cero: un tropiezo más no la vuelve a atascar', async () => {
    // Al atascarse se avisa a Sentry: aquí no hace falta verlo.
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { box, advance } = boxWith(async () => {
      throw crmDown();
    });
    await box.enqueue(roll('c1', 1));
    await box.flush();
    for (let i = 1; i < MAX_ATTEMPTS; i++) {
      advance(STUCK_RETRY_MS);
      await box.flush();
    }
    expect(box.get('roll:s1:g1')?.status).toBe('stuck');
    await box.retry('roll:s1:g1');
    expect(box.get('roll:s1:g1')).toMatchObject({
      status: 'failed',
      clientId: 'c1',
      error: { auto: true },
    });
    error.mockRestore();
  });

  it('«Reintentar» lo rechazado lo manda otra vez con el mismo clientId', async () => {
    const ids: string[] = [];
    const { box } = boxWith(async (e) => {
      ids.push(e.clientId);
      if (ids.length === 1) throw forbidden();
      return 'ok';
    });
    await box.enqueue(roll('c1', 1));
    await box.flush();
    await box.retry('roll:s1:g1');
    expect(ids).toEqual(['c1', 'c1']);
    expect(box.get('roll:s1:g1')?.status).toBe('applied');
  });

  it('tocar «Reintentar» mientras sube, o cuando ya subió, no la manda dos veces', async () => {
    const answer = deferred();
    const handler = jest.fn().mockReturnValue(answer.promise);
    const { box } = boxWith(handler);
    await box.enqueue(roll('c1', 1));
    await settle();
    void box.retry('roll:s1:g1');
    await settle();
    answer.resolve('ok');
    await box.flush();
    await box.retry('roll:s1:g1');
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('descartar una quita solo esa, también del móvil', async () => {
    const { box } = boxWith(async () => {
      throw forbidden();
    });
    await box.enqueue(roll('a', 1, 'roll:s1:g1'));
    await box.enqueue(roll('b', 2, 'roll:s1:g2'));
    await box.flush();
    await box.discard('roll:s1:g1');
    expect((await saved()).map((e) => e.clientId)).toEqual(['b']);
  });

  it('una escritura de un tipo que esta versión no conoce no bloquea lo demás ni se pierde', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { box } = boxWith(async () => 'ok');
    await box.enqueue({ ...roll('x', 1, 'raro:1'), kind: 'desconocido' });
    await box.enqueue(roll('b', 2));
    await box.flush();
    expect(box.get('roll:s1:g1')?.status).toBe('applied');
    expect((await saved()).map((e) => e.clientId)).toEqual(['x']);
    error.mockRestore();
  });
});
