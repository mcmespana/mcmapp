// Las secciones con formato propio del cuerpo de un evento (`utils/comunica/bodySections.ts`), las mismas que en la web:
//
//   · Preguntas frecuentes: una superficie con una fila por pregunta, plegadas; se pueden tener varias abiertas.
//   · Plan de viaje o de pagos: paradas unidas por una línea.
//   · Qué incluye y Qué llevar: la lista de siempre con otra marca. Las casillas son de dibujo (no se marcan).
//
// Los bloques de dentro los pinta `EventBody` (le llegan por `render`): aquí solo va la forma de la sección.

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import type { BodyBlock } from '@/services/comunica/contract';
import {
  inlineText,
  type BodyGroup,
  type SectionPart,
} from '@/utils/comunica/bodySections';
import { h } from '@/utils/haptics';
import CardSurface from '../comun/CardSurface';
import { useComunicaTheme } from '../comun/useComunicaTheme';

/** La marca de una lista sin numerar: el punto de siempre, sí, no o casilla. */
export type ListMark = 'dot' | 'yes' | 'no' | 'box';

type Render = (
  blocks: readonly BodyBlock[],
  mark?: ListMark,
) => React.ReactNode;

export default function BodySection({
  section,
  render,
}: {
  section: Exclude<BodyGroup, { kind: 'plain' }>;
  render: Render;
}) {
  const { kind, title, intro, parts } = section;
  const listMark = (negative: boolean): ListMark =>
    kind === 'bring'
      ? 'box'
      : kind === 'includes'
        ? negative
          ? 'no'
          : 'yes'
        : 'dot';
  return (
    <View style={styles.section}>
      {render([{ type: 'heading', level: 1, text: [...title] }])}
      {intro.length > 0 ? render(intro, listMark(false)) : null}
      {kind === 'faq' && parts.length > 0 ? (
        <CardSurface clip>
          {parts.map((p, i) => (
            <Question key={i} part={p} first={i === 0} render={render} />
          ))}
        </CardSurface>
      ) : null}
      {kind === 'plan' && parts.length > 0 ? (
        <View>
          {parts.map((p, i) => (
            <Stop
              key={i}
              part={p}
              last={i === parts.length - 1}
              render={render}
            />
          ))}
        </View>
      ) : null}
      {kind === 'bring' || kind === 'includes'
        ? parts.map((p, i) => (
            <View key={i} style={styles.part}>
              {render([{ type: 'heading', level: 2, text: [...p.title] }])}
              {render(p.blocks, listMark(p.negative))}
            </View>
          ))
        : null}
    </View>
  );
}

function Question({
  part,
  first,
  render,
}: {
  part: SectionPart;
  first: boolean;
  render: Render;
}) {
  const t = useComunicaTheme();
  const [open, setOpen] = useState(false);
  // Sin enlaces ni formato: tocar la pregunta es desplegarla.
  const question = inlineText(part.title);
  const edge = first
    ? null
    : {
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: t.cardBorder,
      };
  // Una pregunta aún sin respuesta no se despliega: no habría nada que ver.
  if (part.blocks.length === 0)
    return (
      <View style={[styles.question, edge]}>
        <Text style={[styles.questionText, { color: t.text }]}>{question}</Text>
      </View>
    );
  return (
    <View style={edge}>
      <PressableFeedback
        onPress={() => {
          h.toggle();
          setOpen((o) => !o);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={question}
        style={styles.question}
      >
        <Text style={[styles.questionText, { color: t.text }]}>{question}</Text>
        <IconSymbol
          name={open ? 'chevron.up' : 'chevron.down'}
          size={18}
          color={t.accentText}
        />
        <PressableFeedback.Highlight />
      </PressableFeedback>
      {open ? <View style={styles.answer}>{render(part.blocks)}</View> : null}
    </View>
  );
}

function Stop({
  part,
  last,
  render,
}: {
  part: SectionPart;
  last: boolean;
  render: Render;
}) {
  const t = useComunicaTheme();
  return (
    <View style={styles.stop}>
      <View style={styles.rail} importantForAccessibility="no">
        <View style={[styles.stopDot, { borderColor: t.accentText }]} />
        {last ? null : (
          <View style={[styles.line, { backgroundColor: t.cardBorder }]} />
        )}
      </View>
      <View style={[styles.stopBody, last ? null : styles.stopGap]}>
        {render([{ type: 'heading', level: 2, text: [...part.title] }])}
        {part.blocks.length > 0 ? render(part.blocks) : null}
      </View>
    </View>
  );
}

/** El dibujo que ocupa el sitio del punto en «Qué incluye» y «Qué llevar». */
export function MarkIcon({ mark }: { mark: Exclude<ListMark, 'dot'> }) {
  const t = useComunicaTheme();
  return (
    <View style={styles.mark}>
      {mark === 'box' ? (
        <View style={[styles.box, { borderColor: t.accentText }]} />
      ) : (
        <IconSymbol
          name={mark === 'yes' ? 'checkmark' : 'xmark'}
          size={20}
          color={mark === 'yes' ? t.accentText : t.textSecondary}
        />
      )}
    </View>
  );
}

const DOT = 14;

const styles = StyleSheet.create({
  section: { gap: 12 },
  part: { gap: 8 },
  question: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  questionText: { ...typography.body, fontWeight: '600', flex: 1 },
  answer: { paddingHorizontal: 16, paddingBottom: 16 },
  stop: { flexDirection: 'row', gap: 12 },
  rail: { width: DOT, alignItems: 'center', paddingTop: 4 },
  stopDot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 3 },
  // Llega hasta el punto de la parada siguiente.
  line: { flex: 1, width: 2, marginBottom: -4 },
  stopBody: { flex: 1, gap: 6 },
  stopGap: { paddingBottom: 20 },
  mark: { width: 22, height: 24, justifyContent: 'center' },
  box: { width: 18, height: 18, borderWidth: 2, borderRadius: radii.xs },
});
