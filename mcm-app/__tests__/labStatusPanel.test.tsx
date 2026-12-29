/** El Laboratorio Alpha dice de dónde salen las canciones. */
import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { LabStatusPanel } from '@/components/preview-channel/LabStatusPanel';
import { __resetWebCatalogForTests, fetchWebIndex } from '@/utils/webCatalog';

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
  __resetWebCatalogForTests();
});

const node = { updatedAt: 1, huella: 'a' };

it('de Neon con su versión, o que Neon no contesta', async () => {
  await render(
    <LabStatusPanel
      status={{ kind: 'idle' }}
      enabled={false}
      diagnostics={{
        activeChannel: 'production',
        runtimeVersion: '2.8.0',
        updateId: null,
        isEmbeddedLaunch: true,
      }}
      onRestart={() => {}}
    />,
  );
  expect(screen.getByText('entra en el Cantoral')).toBeTruthy();

  global.fetch = (async () => ({
    ok: true,
    json: async () => ({
      v: 1,
      foto: '348',
      songs: { ...node, partes: { entrada: 'e' }, count: 1 },
      tags: node,
      packs: node,
    }),
  })) as unknown as typeof fetch;
  await act(async () => void (await fetchWebIndex()));
  expect(screen.getByText('Neon · versión 348')).toBeTruthy();

  global.fetch = (async () => ({ ok: false, status: 403 })) as never;
  await act(async () => void (await fetchWebIndex('349').catch(() => {})));
  expect(screen.getByText('Neon no contesta')).toBeTruthy();
});
