/**
 * Tests para la lógica de arreglos `{arr:}` del cantoral.
 *
 * ¿Qué testea?
 * - El número de línea de cada fila (modo admin) ya no se deduce contando
 *   filas: lo pone la hoja (`utils/songSheet.ts`) con el número que da el
 *   parser. Su test está en `songSheet.test.ts`.
 * - `insertArrangementAtLine`: inserción de `{arr:}` encima de una línea.
 * - `postProcessArrangementsHtml`: prefijo "| " sin duplicar.
 */
import { ChordProParser } from 'chordsheetjs';
import {
  arrangementAtLine,
  cleanArrangementText,
  insertArrangementAtLine,
  postProcessArrangementsHtml,
  hasArrangements,
  preprocessArrangements,
  setArrangementAtLine,
} from '@/utils/arrangements';
import { buildSheet, renderSheetHtml } from '@/utils/songSheet';

describe('insertArrangementAtLine', () => {
  it('inserta {arr:} encima de la línea indicada', () => {
    const cho = '[G]uno\n[D]dos';
    expect(insertArrangementAtLine(cho, 1, 'mi arreglo')).toBe(
      '[G]uno\n{arr: mi arreglo}\n[D]dos',
    );
  });

  it('inserta al principio con índice 0', () => {
    const cho = '[G]uno';
    expect(insertArrangementAtLine(cho, 0, 'intro')).toBe(
      '{arr: intro}\n[G]uno',
    );
  });

  it('inserta al final si el índice se pasa de rango', () => {
    const cho = '[G]uno';
    expect(insertArrangementAtLine(cho, 99, 'coda')).toBe(
      '[G]uno\n{arr: coda}',
    );
  });

  it('ignora texto vacío', () => {
    const cho = '[G]uno';
    expect(insertArrangementAtLine(cho, 0, '   ')).toBe(cho);
  });
});

describe('postProcessArrangementsHtml', () => {
  it('reetiqueta comentarios-centinela y antepone "| "', () => {
    const html = '<div class="comment">@@ARR@@Intro guitarra</div>';
    expect(postProcessArrangementsHtml(html)).toBe(
      '<div class="arrangement">| Intro guitarra</div>',
    );
  });

  it('no duplica el prefijo si ya empieza por |', () => {
    const html = '<div class="comment">@@ARR@@| ya tiene barra</div>';
    expect(postProcessArrangementsHtml(html)).toBe(
      '<div class="arrangement">| ya tiene barra</div>',
    );
  });
});

describe('hasArrangements', () => {
  it('detecta la presencia de {arr:}', () => {
    expect(hasArrangements('[G]hola\n{arr: x}')).toBe(true);
    expect(hasArrangements('[G]hola')).toBe(false);
    expect(hasArrangements(null)).toBe(false);
  });
});

// Admin, desde la hoja: mantener pulsado un arreglo lo cambia o lo quita
// (revisión, 10/12/2026: antes solo desde el editor de texto).
describe('cambiar o quitar un arreglo desde la hoja', () => {
  const cho = '{title: X}\n[C]Uno\n{arr: Suave}\n[G]Dos';

  it('sabe si la línea es un arreglo', () => {
    expect(arrangementAtLine(cho, 2)).toBe('Suave');
    expect(arrangementAtLine(cho, 1)).toBeNull();
    expect(arrangementAtLine(cho, 99)).toBeNull();
    expect(arrangementAtLine('{ arr : | Solo: violín }', 0)).toBe(
      '| Solo: violín',
    );
  });

  it('lo cambia en su sitio, o lo quita con su línea', () => {
    expect(setArrangementAtLine(cho, 2, 'Fuerte')).toBe(
      '{title: X}\n[C]Uno\n{arr: Fuerte}\n[G]Dos',
    );
    expect(setArrangementAtLine(cho, 2, '  ')).toBe(
      '{title: X}\n[C]Uno\n[G]Dos',
    );
    // Una línea que no es un arreglo no se toca.
    expect(setArrangementAtLine(cho, 1, 'Fuerte')).toBe(cho);
  });

  it('el texto cabe en su directiva: una sola línea y sin llaves', () => {
    expect(cleanArrangementText('  Intro \n guitarra {x2} ')).toBe(
      'Intro guitarra x2',
    );
    expect(insertArrangementAtLine('[G]uno', 0, 'Intro\nguitarra')).toBe(
      '{arr: Intro guitarra}\n[G]uno',
    );
    expect(setArrangementAtLine(cho, 2, 'a}b')).toContain('{arr: ab}');
  });

  it('el toque largo sobre el arreglo de la hoja da la línea del arreglo', () => {
    const model = buildSheet(
      new ChordProParser().parse(preprocessArrangements(cho)),
      { notation: 'EN' },
    );
    const html = renderSheetHtml(model, { lineNumbers: true });
    const line = Number(
      html.match(/class="arrangement" data-line="(\d+)"/)?.[1],
    );
    expect(arrangementAtLine(cho, line)).toBe('Suave');
  });
});
