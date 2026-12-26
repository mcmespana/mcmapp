// Cómo contactar con un monitor/a: en su ficha (coordinación y acompañamiento)
// y en la tarjeta que ve el resto del equipo. Solo pinta lo que llega: lo que
// la delegación no deja ver no viaja.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { PressableFeedback } from 'heroui-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import type { MonitorDetail, Phone } from '@/services/comunica/contract';
import { useToast } from '@/contexts/AppToastContext';
import { h } from '@/utils/haptics';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { openUrl } from '../grupos/FichaParts';

type Contactable = Pick<
  MonitorDetail['monitor'],
  'firstName' | 'mobile' | 'otherPhone' | 'email'
> & { doNotCall?: boolean };

export default function MonitorContact({
  monitor: m,
}: {
  monitor: Contactable;
}) {
  const t = useComunicaTheme();
  const { toast } = useToast();
  const name = m.firstName;
  if (!m.mobile && !m.otherPhone && !m.email) return null;
  return (
    <View style={[styles.card, { backgroundColor: t.card }]}>
      {m.mobile ? (
        <View style={styles.contactRow}>
          <View style={styles.flex}>
            <Text style={[styles.body, { color: t.text }]}>
              {m.mobile.display}
            </Text>
            <Text style={[styles.small, { color: t.textSecondary }]}>
              Móvil
            </Text>
          </View>
          {!m.doNotCall ? (
            <>
              <Round
                icon="message.fill"
                text="WhatsApp"
                label={`WhatsApp a ${name}`}
                onPress={() => void openUrl(whatsapp(m.mobile!))}
              />
              <Round
                icon="phone.fill"
                label={`Llamar a ${name}`}
                onPress={() => void openUrl(`tel:${m.mobile!.tel}`)}
              />
            </>
          ) : (
            <Round
              icon="message.fill"
              text="WhatsApp"
              label={`WhatsApp a ${name}`}
              onPress={() => void openUrl(whatsapp(m.mobile!))}
            />
          )}
        </View>
      ) : null}
      {m.doNotCall ? (
        <Text style={[styles.small, styles.pad, { color: t.textSecondary }]}>
          Ha pedido que no se le llame por teléfono.
        </Text>
      ) : null}
      {m.email ? (
        <View style={styles.contactRow}>
          <Text style={[styles.body, styles.flex, { color: t.text }]}>
            {m.email}
          </Text>
          <PressableFeedback
            onPress={() => {
              h.tap();
              void Clipboard.setStringAsync(m.email!).then(() =>
                toast.show({ variant: 'success', label: 'Correo copiado' }),
              );
            }}
            accessibilityRole="button"
            accessibilityLabel={`Copiar el correo de ${name}`}
            style={styles.tapTarget}
          >
            <Text style={[styles.link, { color: t.accentText }]}>Copiar</Text>
          </PressableFeedback>
        </View>
      ) : null}
      {m.otherPhone ? (
        <View style={styles.contactRow}>
          <View style={styles.flex}>
            <Text style={[styles.body, { color: t.text }]}>
              {m.otherPhone.display}
            </Text>
            <Text style={[styles.small, { color: t.textSecondary }]}>
              Otro teléfono · para una urgencia
            </Text>
          </View>
          <Round
            icon="phone.fill"
            label={`Llamar al otro teléfono de ${name}`}
            onPress={() => void openUrl(`tel:${m.otherPhone!.tel}`)}
          />
        </View>
      ) : null}
    </View>
  );
}

const whatsapp = (p: Phone) => `https://wa.me/${p.whatsapp}`;

function Round({
  icon,
  text,
  label,
  onPress,
}: {
  icon: 'message.fill' | 'phone.fill';
  /** Al lado del icono: el bocadillo solo no dice «WhatsApp». */
  text?: string;
  label: string;
  onPress: () => void;
}) {
  const t = useComunicaTheme();
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.round,
        text ? styles.roundWide : null,
        { backgroundColor: t.backgroundSunken },
      ]}
    >
      <IconSymbol name={icon} size={18} color={t.accentText} />
      {text ? (
        <Text style={[styles.link, { color: t.accentText }]}>{text}</Text>
      ) : null}
      <PressableFeedback.Highlight />
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.lg, overflow: 'hidden' },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 56,
  },
  flex: { flex: 1 },
  body: { ...typography.body },
  small: { ...typography.caption },
  pad: { paddingHorizontal: 16, paddingBottom: 12 },
  link: { ...typography.button },
  tapTarget: { minHeight: 44, justifyContent: 'center' },
  round: {
    width: 44,
    height: 44,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundWide: {
    width: 'auto',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
  },
});
