import {
  isKnownChord,
  lintChordPro,
  tokenizeBody,
  tokenizeLine,
} from '@/utils/chordProLint';

describe('chordProLint · colores', () => {
  it('trocea letra, acordes y directivas', () => {
    expect(tokenizeLine('Ve[C]nid {c: suave} {soc}')).toEqual([
      { text: 'Ve', kind: 'text' },
      { text: '[C]', kind: 'chord' },
      { text: 'nid ', kind: 'text' },
      { text: '{c: suave}', kind: 'comment' },
      { text: ' ', kind: 'text' },
      { text: '{soc}', kind: 'section' },
    ]);
    expect(tokenizeLine('{title: X}')[0].kind).toBe('directive');
    expect(tokenizeLine('{arr: flauta}')[0].kind).toBe('arr');
  });

  it('lo que no cierra va en error hasta el final', () => {
    expect(tokenizeLine('la [Am la')).toEqual([
      { text: 'la ', kind: 'text' },
      { text: '[Am la', kind: 'error' },
    ]);
    expect(tokenizeLine('x]')[1]).toEqual({ text: ']', kind: 'error' });
    // Se abre otro antes de cerrar: el primero es el que falla.
    expect(tokenizeLine('[Re la [D]x')).toEqual([
      { text: '[Re la ', kind: 'error' },
      { text: '[D]', kind: 'chord' },
      { text: 'x', kind: 'text' },
    ]);
  });

  it('acordes: inglés sí, notas en español no', () => {
    for (const c of ['C', 'Am7', 'F#m', 'G/B', 'Bbmaj7', 'Dsus4'])
      expect(isKnownChord(c)).toBe(true);
    for (const c of ['Do', 'Fa#', 'la', 'x', 'C/D/E', ''])
      expect(isKnownChord(c)).toBe(false);
  });
});

describe('chordProLint · avisos', () => {
  it('nada que decir de una canción bien hecha', () => {
    expect(
      lintChordPro('{soc}\n[C]la\n{eoc}\n\n{sov}\n[G]lo\n{eov}\n{chorus}'),
    ).toEqual([]);
  });

  it('secciones sin cerrar, sin abrir o cruzadas', () => {
    expect(lintChordPro('{soc}\nla')).toEqual([
      { line: 1, message: 'El estribillo no se cierra' },
    ]);
    expect(lintChordPro('la\n{eoc}')).toEqual([
      { line: 2, message: 'Cierre de estribillo sin abrir' },
    ]);
    expect(lintChordPro('{soc}\n{sov}\n{eov}').map((i) => i.line)).toEqual([2]);
    expect(lintChordPro('{soc}\n{eov}')[0].message).toMatch(
      /Cierra un estrofa/,
    );
  });

  it('corchetes y llaves', () => {
    expect(
      lintChordPro('[C la\n{title: x\n[Do]re\nfin]').map((i) => i.message),
    ).toEqual([
      'Corchete «[» sin cerrar',
      'Llave «{» sin cerrar',
      '«[Do]» no parece un acorde',
      '«]» sin su apertura',
    ]);
  });
});

describe('partituras ABC dentro del cuerpo', () => {
  // Feliz Navidad (7/12/2026): «|]» de fin de pieza salía como «]» sin abrir.
  const body = [
    '{start_of_abc: Trompeta · Intro}',
    'X:1',
    'L:1/8',
    'K:G',
    'FE DB [GB]c cd B |]',
    '{end_of_abc}',
    '[G]Feliz Navi[C]dad',
  ].join('\n');

  it('no revisa lo de dentro del bloque', () => {
    expect(lintChordPro(body)).toEqual([]);
  });

  it('lo pinta tal cual y vuelve a ChordPro al cerrar', () => {
    const lines = tokenizeBody(body);
    expect(lines[4]).toEqual([
      { text: 'FE DB [GB]c cd B |]', kind: 'verbatim' },
    ]);
    expect(lines[5][0].kind).toBe('directive');
    expect(lines[6].map((t) => t.kind)).toEqual([
      'chord',
      'text',
      'chord',
      'text',
    ]);
  });

  it('fuera del bloque sigue avisando', () => {
    expect(lintChordPro(`${body}\nfin]`)[0]).toEqual({
      line: 8,
      message: '«]» sin su apertura',
    });
  });
});

it('también con las formas cortas {soa}/{eoa}', () => {
  expect(lintChordPro('{soa}\nA2 |]\n{eoa}\n[G]la')).toEqual([]);
  expect(lintChordPro('{start_of_tab}\ne|--0--|]\n{eot}')).toEqual([]);
});

describe('acordes de paso', () => {
  it('(Em) es un acorde; lo que no lo es sigue sin serlo entre paréntesis', () => {
    expect(['(Em)', '(D/F#)', '(G7(b9))'].map(isKnownChord)).toEqual([
      true,
      true,
      true,
    ]);
    expect(['(x2)', '()', '(Em', '(Do)'].map(isKnownChord)).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
});
