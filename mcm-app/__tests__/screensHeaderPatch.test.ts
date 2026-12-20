// Guardarraíl de MCMAPP-X (iOS, 4 personas en la 2.6.0): crash
// «Collection was mutated while being enumerated» en
// `-[RNSScreenStackHeaderConfig updateHeaderStateInShadowTreeInContextOfNavigationBar:]`.
// La 4.30.1 iteraba `reactSubviews` mientras actualizar el estado de una
// subvista podía montar/desmontar otras. Hasta la 2.7.0 lo arreglaba
// `patches/react-native-screens+4.30.1.patch`; desde la 2.7.1 viene en la
// propia librería (4.31, software-mansion/react-native-screens#4811) y el
// parche se borró. Si este test falla tras cambiar de versión, vuelve a
// parchearlo.

import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..');

describe('parche de react-native-screens (cabecera iOS)', () => {
  it('no queda un parche viejo para otra versión', () => {
    const version = JSON.parse(
      readFileSync(
        join(root, 'node_modules/react-native-screens/package.json'),
        'utf8',
      ),
    ).version as string;
    const parches = readdirSync(join(root, 'patches')).filter((f) =>
      f.startsWith('react-native-screens+'),
    );
    for (const f of parches) {
      expect(f).toBe(`react-native-screens+${version}.patch`);
    }
  });

  it('el código nativo itera sobre una copia de reactSubviews', () => {
    const src = readFileSync(
      join(
        root,
        'node_modules/react-native-screens/ios/RNSScreenStackHeaderConfig.mm',
      ),
      'utf8',
    );
    const fn = src.slice(
      src.indexOf(
        '- (void)updateHeaderStateInShadowTreeInContextOfNavigationBar',
      ),
    );
    const body = fn.slice(0, fn.indexOf('\n}\n'));
    expect(body).toContain('in [self.reactSubviews copy])');
  });
});
