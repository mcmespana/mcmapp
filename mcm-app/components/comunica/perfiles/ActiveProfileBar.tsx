// «Viendo a · Lucía ▾» (plan 11): arriba de cada pantalla de familias, solo si hay hijos. Abre «Ver como…». `scope` y `section` dicen a dónde se va
// al cambiar (FAM-a8): una compartida se queda; una personal, a la portada.

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import { Skeleton } from '@/components/ui/Skeleton';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import {
  useActiveProfile,
  useMyProfiles,
  useProfileScope,
} from '@/hooks/comunica/useActiveProfile';
import {
  selfLabel,
  shortName,
  type FamilySection,
  type ProfileScope,
} from '@/utils/comunica/profiles';
import { h } from '@/utils/haptics';
import { radii } from '@/constants/uiStyles';
import CardSurface from '../comun/CardSurface';
import { useArea } from '../comun/ComunicaAreaProvider';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import ProfileInitial from './ProfileInitial';
import ProfileSwitcherSheet from './ProfileSwitcherSheet';

export default function ActiveProfileBar({
  scope = 'personal',
  section = null,
}: {
  scope?: ProfileScope;
  section?: FamilySection | null;
}) {
  const t = useComunicaTheme();
  const router = useRouter();
  const { ready, profiles, active, isSelf } = useActiveProfile();
  const switchProfile = useProfileScope(scope, section);
  const [open, setOpen] = useState(false);
  const roles = useArea().session.me?.roles;
  const guardian = !!roles?.includes('guardian');
  const query = useMyProfiles(guardian);
  // Quien tiene hijos va a ver la barra: se le guarda el sitio mientras llega.
  // Aparecer tarde bajaba la pantalla entera 58 px. Si falla o no hay red, no.
  if (!ready && guardian && !query.error && query.fetchStatus !== 'paused') {
    const tone = { backgroundColor: t.separator };
    return (
      <CardSurface accessible accessibilityLabel="Cargando">
        <View style={styles.bar}>
          <Skeleton style={[styles.initialGap, tone]} />
          <View style={styles.text}>
            <Skeleton style={[styles.lineGap, tone]} />
          </View>
        </View>
      </CardSurface>
    );
  }
  // Sin hijos no hay a quién cambiar: la barra no se pinta.
  if (!ready || !profiles || !active || profiles.children.length === 0)
    return null;
  const who = isSelf ? selfLabel(profiles.self) : shortName(active);
  return (
    <>
      {/* Superficie, no bloque de marca: sale en muchas pantallas, algunas con
          su acción principal. Solo la inicial lleva el degradado (una marca). */}
      <CardSurface clip>
        <PressableFeedback
          onPress={() => {
            h.tap();
            setOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Viendo a ${who}. Cambiar de persona`}
          style={styles.bar}
        >
          <ProfileInitial profile={active} selected />
          <View style={styles.text}>
            <Text style={[styles.caption, { color: t.textSecondary }]}>
              Viendo a
            </Text>
            <Text style={[styles.who, { color: t.text }]} numberOfLines={1}>
              {who}
            </Text>
          </View>
          <Text style={[styles.change, { color: t.accentText }]}>Cambiar</Text>
          <IconSymbol name="chevron.down" size={16} color={t.accentText} />
          <PressableFeedback.Highlight />
        </PressableFeedback>
      </CardSurface>
      <ProfileSwitcherSheet
        visible={open}
        profiles={profiles}
        activeId={active.id}
        onChoose={switchProfile}
        onSeeAll={() => router.push('/comunica/perfiles')}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  text: { flex: 1 },
  initialGap: { width: 36, height: 36, borderRadius: radii.pillFull },
  lineGap: { width: '45%', height: 12, borderRadius: radii.xs },
  caption: { ...typography.caption },
  who: { ...typography.body, fontWeight: '600' },
  change: { ...typography.subhead, fontWeight: '600' },
});
