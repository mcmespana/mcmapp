// Un binario viejo, sin los módulos nativos de la OTA en segundo plano: cargar
// services/backgroundOta.ts NO puede tocar los paquetes (que reventarían) y
// registrar la tarea no hace nada.
jest.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: () => null,
}));
jest.mock('expo-task-manager', () => {
  throw new Error('ExpoTaskManager no está en el binario');
});
jest.mock('expo-background-task', () => {
  throw new Error('ExpoBackgroundTask no está en el binario');
});
jest.mock('expo-updates', () => ({ isEnabled: true }));
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

describe('OTA en segundo plano en un binario sin los módulos', () => {
  it('carga sin reventar y no registra nada', async () => {
    // Se carga después de los mocks, a propósito.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@/services/backgroundOta');
    expect(mod.canRunBackgroundOta()).toBe(false);
    await expect(mod.registerBackgroundOta()).resolves.toBeUndefined();
    await expect(mod.fetchOtaInBackground()).resolves.toBe(false);
  });
});
