/**
 * «Tu selección»: el contador de canciones lleva la duración total estimada
 * («~N min», `utils/songDuration.ts`). Sin duración, ni rastro del «~».
 */
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { PlaylistHeaderBar } from '@/components/playlist/PlaylistHeaderBar';
import type { SelectedSongsStyles } from '@/components/playlist/selectedSongsStyles';

jest.mock('@/components/playlist/ChoirSessionBanner', () => () => null);
jest.mock('@/components/playlist/SungDots', () => ({ SungLegend: () => null }));

// Los estilos no importan aquí: cualquier clave vale.
const styles = new Proxy({}, { get: () => ({}) }) as SelectedSongsStyles;

const bar = (visibleCount: number, totalSeconds?: number | null) =>
  render(
    <PlaylistHeaderBar
      visibleCount={visibleCount}
      totalSeconds={totalSeconds}
      link={null}
      isSynced
      onPressStatus={() => {}}
      onClear={() => {}}
      viewMode="manual"
      setViewMode={() => {}}
      styles={styles}
      showSungLegend={false}
    />,
  );

describe('PlaylistHeaderBar: duración de «Tu selección»', () => {
  it('redondea a minutos', async () => {
    await bar(9, 32 * 60 + 20);
    expect(screen.getByText('9 canciones · ~32 min')).toBeTruthy();
  });

  it('nunca dice «~0 min»: lo poco es 1 min', async () => {
    await bar(1, 20);
    expect(screen.getByText('1 canción · ~1 min')).toBeTruthy();
  });

  it('sin duración (o 0) solo el número de canciones', async () => {
    await bar(3, null);
    expect(screen.getByText('3 canciones')).toBeTruthy();
    await bar(3, 0);
    expect(screen.getByText('3 canciones')).toBeTruthy();
    await bar(2);
    expect(screen.queryByText(/~/)).toBeNull();
  });
});
