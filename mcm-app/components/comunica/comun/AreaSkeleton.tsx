// La carga de una pantalla del área: las mismas superficies que lo que va a
// llegar (tarjetas, lista agrupada, formulario, mes), con sus mismas medidas.
// Un esqueleto de otro tamaño es un salto con más pasos.
//
// Las medidas salen de la pieza de verdad: `RecordCard`, `PersonRow` (56),
// `NavRow`, `SectionLabel` y el `gap` de 24 de `AreaScreen`. Si cambia una de
// esas, cambia aquí.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Skeleton } from '@/components/ui/Skeleton';
import { radii } from '@/constants/uiStyles';
import CardSurface from './CardSurface';
import { useComunicaTheme } from './useComunicaTheme';

/**
 *   · `cards`: tarjetas sueltas (`RecordCard`).
 *   · `list`: UNA lista de personas o grupos.
 *   · `sections`: bloques con su etiqueta y filas con icono (una portada).
 *   · `form`: bloques con su etiqueta y campos.
 *   · `month`: el mes del calendario y el día de debajo.
 */
export type SkeletonKind = 'cards' | 'list' | 'sections' | 'form' | 'month';

export interface SkeletonShape {
  kind?: SkeletonKind;
  /** Alto de lo que va ARRIBA de las tarjetas (título, buscador, botón…). */
  lead?: readonly number[];
  /** Con etiqueta de sección encima (`cards` y `list`). */
  label?: boolean;
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export default function AreaSkeleton({
  kind = 'cards',
  lead = [],
  label = false,
}: SkeletonShape) {
  const t = useComunicaTheme();
  // El gris por defecto de heroui se pierde sobre el fondo hundido del área.
  const tone = { backgroundColor: t.separator };
  const bar = (height: number, width: number | `${number}%`) => (
    <Skeleton style={[styles.bar, { height, width }, tone]} />
  );
  const hairline = (i: number) =>
    i > 0
      ? {
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: t.separator,
        }
      : null;
  const heading = <View style={styles.label}>{bar(10, 120)}</View>;

  const rows = (n: number, shape: 'avatar' | 'icon' | 'field') => (
    <CardSurface clip>
      {range(n).map((i) => (
        <View
          key={i}
          style={[
            styles.row,
            shape === 'icon' && styles.iconRow,
            shape === 'field' && styles.fieldRow,
            hairline(i),
          ]}
        >
          {shape === 'field' ? null : (
            <Skeleton
              style={[shape === 'avatar' ? styles.avatar : styles.tile, tone]}
            />
          )}
          <View style={styles.rowText}>
            {bar(12, '55%')}
            {bar(10, '35%')}
          </View>
        </View>
      ))}
    </CardSurface>
  );

  const card = (i: number) => (
    <CardSurface key={i} style={styles.card}>
      <View style={styles.cardText}>
        {bar(22, 72)}
        {bar(14, '80%')}
        {bar(10, '50%')}
        {bar(12, '35%')}
      </View>
      <Skeleton style={[styles.capsule, tone]} />
    </CardSurface>
  );

  const block = (key: number, content: React.ReactNode, withLabel: boolean) => (
    <View key={key} style={styles.block}>
      {withLabel ? heading : null}
      {content}
    </View>
  );

  return (
    <View
      style={styles.root}
      accessible
      accessibilityLabel="Cargando"
      accessibilityState={{ busy: true }}
    >
      {lead.map((height, i) => (
        <Skeleton key={i} style={[styles.lead, { height }, tone]} />
      ))}
      {kind === 'cards'
        ? block(
            0,
            <View style={styles.cards}>{range(4).map(card)}</View>,
            label,
          )
        : null}
      {kind === 'list' ? block(0, rows(10, 'avatar'), label) : null}
      {kind === 'sections'
        ? [4, 2].map((n, i) => block(i, rows(n, 'icon'), true))
        : null}
      {kind === 'form'
        ? [6, 3].map((n, i) => block(i, rows(n, 'field'), true))
        : null}
      {kind === 'month' ? (
        <>
          <CardSurface style={styles.month}>
            <View style={styles.monthTitle}>{bar(14, 120)}</View>
            {range(6).map((i) => (
              <View key={i} style={styles.week}>
                {range(7).map((j) => (
                  <Skeleton key={j} style={[styles.day, tone]} />
                ))}
              </View>
            ))}
          </CardSurface>
          {rows(1, 'field')}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 24 },
  lead: { borderRadius: radii.md },
  bar: { borderRadius: radii.xs },
  block: { gap: 8 },
  label: { height: 15, justifyContent: 'center', paddingHorizontal: 4 },
  cards: { gap: 12 },
  card: { flexDirection: 'row', gap: 12, padding: 16, minHeight: 104 },
  cardText: { flex: 1, gap: 8 },
  capsule: { width: 52, height: 52, borderRadius: radii.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
  },
  iconRow: { minHeight: 64 },
  fieldRow: { minHeight: 63 },
  rowText: { flex: 1, gap: 8 },
  avatar: { width: 40, height: 40, borderRadius: radii.pillFull },
  tile: { width: 36, height: 36, borderRadius: radii.sm },
  month: { height: 312, padding: 16, justifyContent: 'space-between' },
  monthTitle: { alignItems: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-around' },
  day: { width: 22, height: 22, borderRadius: radii.pillFull },
});
