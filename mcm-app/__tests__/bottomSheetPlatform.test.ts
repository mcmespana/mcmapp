/**
 * Avisos de teclado por plataforma (`hooks/useKeyboardVisible`).
 *
 * En Android solo se escuchaba `keyboardWillShow`, que Android no emite, y el
 * teclado tapaba el campo y el botón de enviar. La hoja compartida ya no los
 * usa (desde la 2.7.0 el teclado lo gestiona la hoja nativa, y el ancho en
 * pantalla ancha se prueba en `bottomSheetLifecycle.test.tsx`), pero el hook
 * sigue en uso.
 */
import { keyboardEventsFor } from '@/hooks/useKeyboardVisible';

describe('keyboardEventsFor', () => {
  it('iOS escucha los avisos previos para subir a la vez que el teclado', () => {
    expect(keyboardEventsFor('ios')).toEqual({
      show: 'keyboardWillShow',
      hide: 'keyboardWillHide',
    });
  });

  it('Android escucha los Did*, que son los únicos que emite', () => {
    expect(keyboardEventsFor('android')).toEqual({
      show: 'keyboardDidShow',
      hide: 'keyboardDidHide',
    });
  });

  it('web no mueve la hoja', () => {
    expect(keyboardEventsFor('web')).toBeNull();
  });
});
