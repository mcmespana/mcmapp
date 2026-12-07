// Guardarraíl de MCMAPP-X (iOS, 4 personas en la 2.6.0): crash
// «Collection was mutated while being enumerated» en
// `-[RNSScreenStackHeaderConfig updateHeaderStateInShadowTreeInContextOfNavigationBar:]`.
// La estable 4.30.1 itera `reactSubviews` mientras actualizar el estado de una
// subvista puede montar/desmontar otras; 4.31 lo arregla iterando una copia
// (software-mansion/react-native-screens#4811). Hasta subir a una versión que
// lo traiga, lo hace `patches/react-native-screens+4.30.1.patch`. Si este test
// falla tras subir la librería, mira si ya viene arreglado y borra el parche.

import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..');

describe('parche de react-native-screens (cabecera iOS)', () => {
  it('el parche está en el repo y apunta a la versión instalada', () => {
    const version = JSON.parse(
      readFileSync(
        join(root, 'node_modules/react-native-screens/package.json'),
        'utf8',
      ),
    ).version as string;
    expect(
      existsSync(join(root, `patches/react-native-screens+${version}.patch`)),
    ).toBe(true);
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
