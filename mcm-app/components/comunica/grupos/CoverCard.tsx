// «Hoy le estoy cubriendo»: falta un monitor y otro se queda con su grupo. Un
// toque abre los teléfonos y la salud de ese grupo hasta medianoche. Queda
// apuntado y se dice aquí mismo, antes de tocar. Con él puesto, solo recuerda
// que es por hoy. Quién puede y quién no lo decide el servidor (`cover`).

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback, Spinner } from 'heroui-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useToast } from '@/contexts/AppToastContext';
import { useCoverGroup } from '@/hooks/comunica/useGrupos';
import type { GroupDetail } from '@/services/comunica/contract';
import { h } from '@/utils/haptics';
import CardSurface from '../comun/CardSurface';
import { useComunicaTheme } from '../comun/useComunicaTheme';

export const COVER_TEXT = {
  explain:
    '¿Hoy te quedas con este grupo? Verás los teléfonos y la salud hasta medianoche. Queda apuntado y lo ve coordinación.',
  button: 'Hoy le estoy cubriendo',
  today: 'Hoy estás cubriendo este grupo. A medianoche deja de verse.',
  failed: 'No se ha podido. Hace falta conexión.',
} as const;

export default function CoverCard({
  groupId,
  cover,
  hidden,
}: {
  groupId: string;
  cover: GroupDetail['cover'];
  /** Qué no se ve, delante de la explicación (en la ficha). */
  hidden?: string | null;
}) {
  const t = useComunicaTheme();
  const { toast } = useToast();
  const { cover: send, covering } = useCoverGroup(groupId);
  if (!cover) return null;
  if (cover === 'today') {
    return (
      <View style={styles.today}>
        <IconSymbol name="clock" size={16} color={t.textMuted} />
        <Text style={[styles.small, styles.flex, { color: t.textSecondary }]}>
          {COVER_TEXT.today}
        </Text>
      </View>
    );
  }
  const press = async () => {
    h.tap();
    if (await send()) h.formSuccess();
    else {
      h.error();
      toast.show({ variant: 'danger', label: COVER_TEXT.failed });
    }
  };
  return (
    <CardSurface clip>
      <View style={styles.body}>
        {hidden ? (
          <View style={styles.hidden}>
            <IconSymbol name="lock" size={16} color={t.textMuted} />
            <Text style={[styles.text, styles.flex, { color: t.text }]}>
              {hidden}
            </Text>
          </View>
        ) : null}
        <Text style={[styles.small, { color: t.textSecondary }]}>
          {COVER_TEXT.explain}
        </Text>
        <PressableFeedback
          onPress={() => void press()}
          isDisabled={covering}
          accessibilityRole="button"
          accessibilityState={{ busy: covering }}
          style={[styles.button, { backgroundColor: t.backgroundSunken }]}
        >
          {covering ? <Spinner size="sm" color={t.accentText} /> : null}
          <Text style={[styles.label, { color: t.accentText }]}>
            {COVER_TEXT.button}
          </Text>
          <PressableFeedback.Highlight />
        </PressableFeedback>
      </View>
    </CardSurface>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 12 },
  hidden: { flexDirection: 'row', gap: 8 },
  today: { flexDirection: 'row', gap: 8, paddingHorizontal: 4 },
  flex: { flex: 1 },
  text: { ...typography.body },
  small: { ...typography.subhead },
  button: {
    minHeight: 48,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  label: { ...typography.button },
});
