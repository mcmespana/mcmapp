/**
 * Tests para la conversión de acordes entre notación inglesa y española.
 *
 * ¿Qué testea?
 * - Que los acordes se conviertan correctamente de EN a ES (C → DO, Am → lam, etc.)
 * - Que no se toquen cuando la notación ya es EN
 * - Que los acordes compuestos (G/B) se conviertan bien
 * - Que los acordes en HTML se conviertan correctamente
 */
import {
  convertChord,
  convertHtmlChords,
  passingChord,
} from '@/utils/chordNotation';

describe('convertChord', () => {
  it('no modifica el acorde si la notación es EN', () => {
    expect(convertChord('Am', 'EN')).toBe('Am');
    expect(convertChord('C', 'EN')).toBe('C');
    expect(convertChord('G7', 'EN')).toBe('G7');
  });

  it('convierte acordes mayores básicos a notación española', () => {
    expect(convertChord('C', 'ES')).toBe('DO');
    expect(convertChord('D', 'ES')).toBe('RE');
    expect(convertChord('E', 'ES')).toBe('MI');
    expect(convertChord('F', 'ES')).toBe('FA');
    expect(convertChord('G', 'ES')).toBe('SOL');
    expect(convertChord('A', 'ES')).toBe('LA');
    expect(convertChord('B', 'ES')).toBe('SI');
  });

  it('convierte acordes menores a minúscula en español', () => {
    expect(convertChord('Am', 'ES')).toBe('lam');
    expect(convertChord('Em', 'ES')).toBe('mim');
    expect(convertChord('Dm', 'ES')).toBe('rem');
  });

  it('CM7 es Do mayor con séptima, no Do menor', () => {
    expect(convertChord('CM7', 'ES')).toBe('DOM7');
    expect(convertChord('F#M7/C#', 'ES')).toBe('FA#M7/DO#');
    expect(convertChord('Cm7', 'ES')).toBe('dom7');
    expect(convertChord('Cm(maj7)', 'ES')).toBe('dom(maj7)');
  });

  it('un tono menor sigue siéndolo aunque llegue en mayúsculas', () => {
    // El `{key:}` se pinta con `toUpperCase()`: «Am» llega como «AM».
    expect(convertChord('AM', 'ES')).toBe('lam');
    expect(convertChord('F#M', 'ES')).toBe('fa#m');
    expect(convertChord('BBM', 'ES')).toBe(
      convertChord('BBM', 'ES').toLowerCase(),
    );
  });

  it('maneja acordes con sostenidos y bemoles', () => {
    expect(convertChord('F#', 'ES')).toBe('FA#');
    expect(convertChord('Bb', 'ES')).toBe('SIb');
  });

  it('convierte acordes compuestos con barra (G/B)', () => {
    expect(convertChord('G/B', 'ES')).toBe('SOL/SI');
    expect(convertChord('C/E', 'ES')).toBe('DO/MI');
  });
});

describe('acorde de paso: (Em)', () => {
  it('se traduce lo de dentro y conserva los paréntesis', () => {
    expect(convertChord('(Em)', 'ES')).toBe('(mim)');
    expect(convertChord('(F)', 'ES')).toBe('(FA)');
    expect(convertChord('(D/F#)', 'ES')).toBe('(RE/FA#)');
    expect(convertChord('(Em)', 'EN')).toBe('(Em)');
  });

  it('un paréntesis que es parte del acorde no lo hace de paso', () => {
    expect(passingChord('(Em)')).toBe('Em');
    expect(passingChord('(G7(b9))')).toBe('G7(b9)');
    expect(passingChord('C(add9)')).toBeNull();
    expect(passingChord('(C')).toBeNull();
    expect(passingChord('(C)(D)')).toBeNull();
    expect(convertChord('C(add9)', 'ES')).toBe('DO(add9)');
  });
});

describe('convertHtmlChords', () => {
  it('no modifica el HTML si la notación es EN', () => {
    const html = '<div class="chord">Am</div>';
    expect(convertHtmlChords(html, 'EN')).toBe(html);
  });

  it('convierte acordes dentro de divs HTML a español', () => {
    const html = '<div class="chord">C</div>';
    expect(convertHtmlChords(html, 'ES')).toBe('<div class="chord">DO</div>');
  });

  it('convierte múltiples acordes en el mismo HTML', () => {
    const html = '<div class="chord">C</div> texto <div class="chord">G</div>';
    const expected =
      '<div class="chord">DO</div> texto <div class="chord">SOL</div>';
    expect(convertHtmlChords(html, 'ES')).toBe(expected);
  });
});
