// «No se muestran algunos datos por privacidad»: una línea gris con un candado, no un aviso.
// Dice que el dato está oculto para que nadie crea que falta en el CRM. Sin
// texto, no sale.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { useComunicaTheme } from './useComunicaTheme';

export default function PrivacyNote({ text }: { text: string | null }) {
  const t = useComunicaTheme();
  if (!text) return null;
  return (
    <View style={styles.row}>
      <IconSymbol name="lock" size={14} color={t.textMuted} />
      <Text style={[styles.text, { color: t.textSecondary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, paddingHorizontal: 4 },
  text: { ...typography.caption, flex: 1 },
});
