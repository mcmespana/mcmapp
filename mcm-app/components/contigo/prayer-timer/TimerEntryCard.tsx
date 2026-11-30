import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@/components/ui/icons';
import { HABITS, warm } from '@/components/contigo/theme';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import { onColor } from '@/utils/colorUtils';
import { h } from '@/utils/haptics';

/**
 * La puerta al temporizador de oración: en la portada de Contigo y arriba de
 * «Mi rato de oración».
 */
export default function TimerEntryCard({
  isDark,
  onPress,
  subtitle = 'Con temporizador y campana, y se apunta solo',
}: {
  isDark: boolean;
  onPress: () => void;
  subtitle?: string;
}) {
  const W = warm(isDark);
  const grad = HABITS.oracion.grad;
  const ink = onColor(grad[1]);
  return (
    <PressableFeedback
      onPress={() => {
        h.navigate();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`Empezar un rato de oración. ${subtitle}`}
      style={[
        styles.card,
        {
          backgroundColor: W.bgCard,
          borderColor: W.border,
          shadowColor: W.shadow,
        },
      ]}
    >
      <LinearGradient
        colors={grad}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.icon}
      >
        <MaterialIcons name="self-improvement" size={24} color={ink} />
      </LinearGradient>
      <View style={styles.text}>
        <Text style={[styles.title, { color: W.text }]}>
          Empezar un rato de oración
        </Text>
        <Text style={[styles.subtitle, { color: W.textSec }]}>{subtitle}</Text>
      </View>
      <MaterialIcons name="chevron-right" size={22} color={W.textMuted} />
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radii.xl,
    paddingVertical: spacing.sm + spacing.xs,
    paddingHorizontal: spacing.md,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 1,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  title: { ...typography.body, fontWeight: '700' },
  subtitle: { ...typography.caption, marginTop: 2 },
});
