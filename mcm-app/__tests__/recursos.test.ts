import {
  RESENA_MAX,
  canEdit,
  contadores,
  draftFields,
  draftProblem,
  emptyDraft,
  firmaDe,
  newRecurso,
  parseGoogleBooks,
  parseOpenLibrary,
  parseRecursos,
  safeUrl,
  splitEstanteria,
  type Recurso,
} from '@/utils/recursos';

const base = {
  tipo: 'libro',
  titulo: 'El principito',
  estado: 'propuesta',
  propuestoPor: { uid: 'ade', nombre: 'Ade' },
  createdAt: 10,
};

describe('parseRecursos', () => {
  it('lee lo válido y descarta lo roto', () => {
    const list = parseRecursos({
      a: base,
      b: { ...base, titulo: '' },
      c: { ...base, tipo: 'pelicula' }, // tipo que aún no existe: fuera
      d: { ...base, estado: 'raro' },
      e: { ...base, portada: 'javascript:alert(1)', enlace: 'http://x.org' },
    });
    expect(list.map((r) => r.id)).toEqual(['a', 'e']);
    expect(list[1].portada).toBeUndefined();
    expect(list[1].enlace).toBe('https://x.org');
  });

  it('sin nada, lista vacía', () => {
    expect(parseRecursos(null)).toEqual([]);
  });
});

describe('splitEstanteria', () => {
  it('oficiales por fecha de promoción, propuestas por fecha', () => {
    const list = parseRecursos({
      p1: { ...base, createdAt: 1 },
      p2: { ...base, createdAt: 5 },
      o1: { ...base, estado: 'oficial', createdAt: 1, promovidoAt: 100 },
      o2: { ...base, estado: 'oficial', createdAt: 50, promovidoAt: 200 },
    });
    const { oficiales, propuestas } = splitEstanteria(list);
    expect(oficiales.map((r) => r.id)).toEqual(['o2', 'o1']);
    expect(propuestas.map((r) => r.id)).toEqual(['p2', 'p1']);
  });
});

describe('contadores', () => {
  it('cuenta me gusta y leídos, y sabe los míos', () => {
    const c = contadores(
      {
        x: {
          ade: { gusta: true, hecho: true },
          bea: { gusta: true },
          car: { gusta: false },
        },
      },
      'x',
      'bea',
    );
    expect(c).toEqual({
      gusta: 2,
      hecho: 1,
      mio: { gusta: true, hecho: false },
    });
    expect(contadores(null, 'x', null).gusta).toBe(0);
  });
});

describe('canEdit (lo mismo que las reglas)', () => {
  const [prop] = parseRecursos({ a: base });
  const ofi: Recurso = { ...prop, estado: 'oficial' };
  it('admin siempre', () => {
    expect(canEdit(ofi, 'otro', true)).toBe(true);
  });
  it('quien la propuso, mientras sea propuesta', () => {
    expect(canEdit(prop, 'ade', false)).toBe(true);
    expect(canEdit(ofi, 'ade', false)).toBe(false);
  });
  it('nadie más', () => {
    expect(canEdit(prop, 'bea', false)).toBe(false);
    expect(canEdit(prop, null, false)).toBe(false);
  });
});

describe('borradores', () => {
  it('pide título y enlace https', () => {
    const d = emptyDraft();
    expect(draftProblem(d)).toMatch(/título/);
    expect(draftProblem({ ...d, titulo: 'X', enlace: 'ftp://x' })).toMatch(
      /https/,
    );
    expect(
      draftProblem({ ...d, titulo: 'X', resena: 'a'.repeat(RESENA_MAX + 1) }),
    ).toMatch(/larga/);
    expect(draftProblem({ ...d, titulo: 'X' })).toBeNull();
  });

  it('los vacíos se guardan como null (para borrarlos al editar)', () => {
    const f = draftFields({ ...emptyDraft('Ade'), titulo: ' Hola ' });
    expect(f.titulo).toBe('Hola');
    expect(f.autor).toBeNull();
    // Sin reseña no hay firma de reseña.
    expect(f.resenaPor).toBeNull();
  });

  it('una propuesta nueva no lleva campos vacíos y es «propuesta»', () => {
    const r = newRecurso(
      { ...emptyDraft('Ade'), titulo: 'Libro', resena: 'Me ayudó' },
      { uid: 'ade', nombre: 'Ade' },
      123,
    );
    expect(r).toEqual({
      tipo: 'libro',
      titulo: 'Libro',
      resena: 'Me ayudó',
      resenaPor: 'Ade',
      estado: 'propuesta',
      propuestoPor: { uid: 'ade', nombre: 'Ade' },
      createdAt: 123,
    });
  });

  it('firma con el nombre de pila', () => {
    expect(firmaDe('Adelaida García', null)).toBe('Adelaida');
    expect(firmaDe('', 'Bea López')).toBe('Bea');
    expect(firmaDe(null, null)).toBe('Alguien del MCM');
  });
});

describe('búsqueda de libros', () => {
  it('Google Books: título, autores, portada https sin doblez', () => {
    const hits = parseGoogleBooks({
      items: [
        {
          volumeInfo: {
            title: 'El principito',
            authors: ['Antoine de Saint-Exupéry'],
            publishedDate: '1943-04-06',
            imageLinks: {
              thumbnail:
                'http://books.google.com/books/content?id=x&printsec=frontcover&img=1&zoom=1&edge=curl',
            },
            infoLink: 'http://books.google.es/books?id=x',
          },
        },
        { volumeInfo: {} },
      ],
    });
    expect(hits).toEqual([
      {
        titulo: 'El principito',
        autor: 'Antoine de Saint-Exupéry',
        portada:
          'https://books.google.com/books/content?id=x&printsec=frontcover&img=1&zoom=1',
        enlace: 'https://books.google.es/books?id=x',
        anio: '1943',
      },
    ]);
    expect(parseGoogleBooks({})).toEqual([]);
  });

  it('Open Library: portada por id', () => {
    const [hit] = parseOpenLibrary({
      docs: [
        {
          title: 'Ensayo',
          author_name: ['A', 'B'],
          cover_i: 42,
          key: '/works/OL1W',
          first_publish_year: 1990,
        },
      ],
    });
    expect(hit.portada).toBe('https://covers.openlibrary.org/b/id/42-M.jpg');
    expect(hit.enlace).toBe('https://openlibrary.org/works/OL1W');
    expect(hit.autor).toBe('A, B');
  });
});

it('safeUrl solo deja pasar http(s)', () => {
  expect(safeUrl('https://a.b')).toBe('https://a.b');
  expect(safeUrl('javascript:x')).toBeUndefined();
  expect(safeUrl('')).toBeUndefined();
});
