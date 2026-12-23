import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ViewStyle,
  TextStyle,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { router } from 'expo-router';
import { MaterialIcons } from '@/components/ui/icons';
import useFontScale from '@/hooks/useFontScale';
import { useAppSettings, ThemeScheme } from '@/contexts/AppSettingsContext';
import SegmentedControl, {
  type SegmentedOption,
} from '@/components/ui/SegmentedControl';
import colors, { Colors, themeColors } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useResolvedProfileConfig } from '@/hooks/useResolvedProfileConfig';
import { useActiveSurveys } from '@/hooks/useActiveSurveys';
import SurveyBanner from '@/components/SurveyBanner';
import { useProfileConfigContext } from '@/contexts/ProfileConfigContext';
import { useUserProfile } from '@/contexts/UserProfileContext';
import { usePanueloAvailable } from '@/hooks/usePanueloAvailable';
import { useCarismochitoHunt } from '@/contexts/CarismochitoHuntContext';
import { CARISMOCHITO_VARIANTS } from '@/utils/carismochitoCollection';
import type { ProfileType } from '@/types/profileConfig';
import BottomSheet, { SheetScrollView } from './BottomSheet';
import SocialLoginSection from '@/components/SocialLoginSection';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import { hexAlpha } from '@/utils/colorUtils';
import typography from '@/constants/typography';
import SectionHeader from '@/components/ui/SectionHeader';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const THEME_OPTIONS: SegmentedOption<ThemeScheme>[] = [
  { value: 'light', icon: 'light-mode', label: 'Claro' },
  { value: 'dark', icon: 'dark-mode', label: 'Oscuro' },
  { value: 'system', icon: 'brightness-auto', label: 'Auto' },
];

export default function SettingsBottomSheet({ visible, onClose }: Props) {
  const { settings, setSettings } = useAppSettings();
  const scheme = useColorScheme();
  const theme = Colors[scheme ?? 'light'];
  // Pistas y descripciones: `textSecondary` llega a 4,5:1 sobre la superficie;
  // `icon` con opacity encima se quedaba en ~3:1.
  const hintColor = themeColors(scheme === 'dark').textSecondary;
  const fontScale = useFontScale();
  const resolved = useResolvedProfileConfig();
  const { rawConfig } = useProfileConfigContext();
  const { profile, setProfile } = useUserProfile();
  const settingsSurveys = useActiveSurveys('app-settings');
  const { available: panueloAvailable } = usePanueloAvailable();
  const { huntEnabled: carismochitoAvailable, collection } =
    useCarismochitoHunt();
  const carismochitosFound = CARISMOCHITO_VARIANTS.filter(
    (v) => collection[v.id],
  ).length;
  type PanelView = 'settings' | 'profile' | 'delegation';
  const [panelView, setPanelView] = useState<PanelView>('settings');

  const increase = () => {
    setSettings({ fontScale: Math.min(settings.fontScale + 0.1, 2) });
  };

  const decrease = () => {
    setSettings({ fontScale: Math.max(1, settings.fontScale - 0.1) });
  };

  const surfaceBg =
    scheme === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.04)';
  const segmentBg =
    scheme === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.07)';
  const accentColor = scheme === 'dark' ? colors.info : colors.primary;

  const delegationLabel = useMemo(() => {
    if (!profile.delegationId) return 'Sin delegación';
    const found = rawConfig.delegationList.find(
      (d) => d.id === profile.delegationId,
    );
    return found?.label ?? resolved.delegationLabel ?? 'Sin delegación';
  }, [
    profile.delegationId,
    rawConfig.delegationList,
    resolved.delegationLabel,
  ]);

  const profileLabel = profile.profileType
    ? (rawConfig.profiles[profile.profileType]?.label ?? resolved.profileLabel)
    : 'Sin elegir';

  const handleSelectProfile = (profileType: ProfileType) => {
    setProfile({ profileType, onboardingCompleted: true });
    setPanelView('settings');
  };

  const handleSelectDelegation = (delegationId: string | null) => {
    setProfile({ delegationId, onboardingCompleted: true });
    setPanelView('settings');
  };

  const handleClose = () => {
    setPanelView('settings');
    onClose();
  };

  const sheetTitle =
    panelView === 'profile'
      ? 'Perfil'
      : panelView === 'delegation'
        ? 'Delegación'
        : 'Ajustes';

  const headerLeft =
    panelView !== 'settings' ? (
      <TouchableOpacity
        onPress={() => setPanelView('settings')}
        accessibilityRole="button"
        accessibilityLabel="Volver a ajustes"
        style={styles.backButton}
        hitSlop={spacing.xs}
      >
        <MaterialIcons name="arrow-back" size={22} color={theme.text} />
      </TouchableOpacity>
    ) : undefined;

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={handleClose}
        title={sheetTitle}
        headerLeft={headerLeft}
      >
        <SheetScrollView
          style={styles.panelScroll}
          contentContainerStyle={[
            styles.container,
            { backgroundColor: theme.background },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {panelView === 'profile' && (
            <>
              {(Object.keys(rawConfig.profiles) as ProfileType[]).map((key) => {
                const p = rawConfig.profiles[key];
                const selected = profile.profileType === key;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[
                      styles.optionRow,
                      { backgroundColor: surfaceBg },
                      selected && {
                        borderColor: accentColor,
                        backgroundColor: hexAlpha(accentColor, '15'),
                      },
                    ]}
                    onPress={() => handleSelectProfile(key)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.optionLabel, { color: theme.text }]}>
                        {p.label}
                      </Text>
                      <Text
                        style={[styles.optionDesc, { color: hintColor }]}
                        numberOfLines={2}
                      >
                        {p.description}
                      </Text>
                    </View>
                    {selected && (
                      <MaterialIcons
                        name="check-circle"
                        size={20}
                        color={accentColor}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </>
          )}

          {panelView === 'delegation' && (
            <>
              <View>
                {rawConfig.delegationList.map((item, idx) => {
                  const selected = profile.delegationId === item.id;
                  return (
                    <React.Fragment key={item.id}>
                      {idx > 0 && <View style={{ height: 8 }} />}
                      <TouchableOpacity
                        style={[
                          styles.optionRowCompact,
                          { backgroundColor: surfaceBg },
                          selected && {
                            borderColor: accentColor,
                            backgroundColor: hexAlpha(accentColor, '15'),
                          },
                        ]}
                        onPress={() => handleSelectDelegation(item.id)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                      >
                        <Text
                          style={[
                            styles.optionLabel,
                            { color: theme.text, flex: 1 },
                          ]}
                        >
                          {item.label}
                        </Text>
                        {selected && (
                          <MaterialIcons
                            name="check-circle"
                            size={20}
                            color={accentColor}
                          />
                        )}
                      </TouchableOpacity>
                    </React.Fragment>
                  );
                })}
                <View style={{ height: 16 }} />
              </View>
            </>
          )}

          {panelView === 'settings' && (
            <>
              {/* ── Sección: Cuenta ── */}
              <SectionHeader label="Cuenta" style={styles.sectionHeader} />
              <View
                style={[
                  styles.surface,
                  {
                    backgroundColor: surfaceBg,
                    gap: 10,
                    paddingVertical: spacing.md,
                  },
                ]}
              >
                <SocialLoginSection />
              </View>

              {/* ── Sección: Tu perfil MCM ── */}
              <SectionHeader
                label="Tu perfil en MCM"
                style={styles.sectionHeaderSpaced}
              />

              <PressableFeedback
                style={[
                  styles.surface,
                  styles.surfaceClickable,
                  { backgroundColor: surfaceBg },
                ]}
                onPress={() => setPanelView('profile')}
                accessibilityRole="button"
                accessibilityLabel="Cambiar perfil"
              >
                <PressableFeedback.Highlight />
                <View style={[styles.surfaceRow, { flex: 1 }]}>
                  <MaterialIcons name="person" size={20} color={theme.icon} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.surfaceLabel, { color: theme.text }]}>
                      Perfil
                    </Text>
                    <Text style={[styles.surfaceHint, { color: hintColor }]}>
                      {profileLabel}
                    </Text>
                  </View>
                </View>
                <MaterialIcons
                  name="chevron-right"
                  size={20}
                  color={theme.icon}
                  style={{ opacity: 0.4 }}
                />
              </PressableFeedback>

              <PressableFeedback
                style={[
                  styles.surface,
                  styles.surfaceClickable,
                  { backgroundColor: surfaceBg },
                ]}
                onPress={() => setPanelView('delegation')}
                accessibilityRole="button"
                accessibilityLabel="Cambiar delegación"
              >
                <PressableFeedback.Highlight />
                <View style={[styles.surfaceRow, { flex: 1 }]}>
                  <MaterialIcons name="place" size={20} color={theme.icon} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.surfaceLabel, { color: theme.text }]}>
                      Delegación
                    </Text>
                    <Text style={[styles.surfaceHint, { color: hintColor }]}>
                      {delegationLabel}
                    </Text>
                  </View>
                </View>
                <MaterialIcons
                  name="chevron-right"
                  size={20}
                  color={theme.icon}
                  style={{ opacity: 0.4 }}
                />
              </PressableFeedback>

              {/* El pañuelo es «tuyo»: cuelga del perfil. Solo si la palanca
                  `global.panuelo` lo deja ver (alpha + Laboratorio, o all). */}
              {panueloAvailable && (
                <PressableFeedback
                  style={[
                    styles.surface,
                    styles.surfaceClickable,
                    { backgroundColor: surfaceBg },
                  ]}
                  onPress={() => {
                    handleClose();
                    router.push('/panuelo');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir mi pañuelo"
                >
                  <PressableFeedback.Highlight />
                  <View style={[styles.surfaceRow, { flex: 1 }]}>
                    <MaterialIcons
                      name="checkroom"
                      size={20}
                      color={theme.icon}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[styles.surfaceLabel, { color: theme.text }]}
                      >
                        Mi pañuelo
                      </Text>
                      <Text style={[styles.surfaceHint, { color: hintColor }]}>
                        Tus chapas, pines y medallas
                      </Text>
                    </View>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={20}
                    color={theme.icon}
                    style={{ opacity: 0.4 }}
                  />
                </PressableFeedback>
              )}

              {/* La colección de Carismochitos, debajo del pañuelo: también es
                  «tuya» (PANUELO.md, «Dónde debería vivir»). Solo con el
                  interruptor de Carismochito abierto. */}
              {carismochitoAvailable && (
                <PressableFeedback
                  style={[
                    styles.surface,
                    styles.surfaceClickable,
                    { backgroundColor: surfaceBg },
                  ]}
                  onPress={() => {
                    handleClose();
                    router.push('/carismochito');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir mis Carismochitos"
                >
                  <PressableFeedback.Highlight />
                  <View style={[styles.surfaceRow, { flex: 1 }]}>
                    <MaterialIcons
                      name="auto-awesome"
                      size={20}
                      color={theme.icon}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[styles.surfaceLabel, { color: theme.text }]}
                      >
                        Mis Carismochitos
                      </Text>
                      <Text style={[styles.surfaceHint, { color: hintColor }]}>
                        {carismochitosFound === 0
                          ? 'Tu colección, aún vacía'
                          : `${carismochitosFound} de ${CARISMOCHITO_VARIANTS.length} encontrados`}
                      </Text>
                    </View>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={20}
                    color={theme.icon}
                    style={{ opacity: 0.4 }}
                  />
                </PressableFeedback>
              )}

              {/* ── Sección: Apariencia ── */}
              <SectionHeader
                label="Apariencia"
                style={styles.sectionHeaderSpaced}
              />

              {/* Theme segmented control */}
              <View style={[styles.surface, { backgroundColor: surfaceBg }]}>
                <View style={styles.surfaceRow}>
                  <MaterialIcons name="palette" size={20} color={theme.icon} />
                  <Text style={[styles.surfaceLabel, { color: theme.text }]}>
                    Tema
                  </Text>
                </View>
                <SegmentedControl
                  options={THEME_OPTIONS}
                  value={settings.theme}
                  onChange={(theme) => setSettings({ theme })}
                  accentColor={accentColor}
                  accessibilityLabel="Tema de la app"
                />
              </View>

              {/* Font size */}
              <View style={[styles.surface, { backgroundColor: surfaceBg }]}>
                <View style={styles.surfaceRow}>
                  <MaterialIcons
                    name="text-fields"
                    size={20}
                    color={theme.icon}
                  />
                  <Text style={[styles.surfaceLabel, { color: theme.text }]}>
                    Tamaño de texto
                  </Text>
                </View>
                <View style={styles.fontRow}>
                  <PressableFeedback
                    onPress={settings.fontScale <= 1 ? undefined : decrease}
                    style={[
                      styles.fontBtn,
                      { backgroundColor: segmentBg },
                      settings.fontScale <= 1 && { opacity: 0.35 },
                    ]}
                    accessibilityLabel="Reducir tamaño de texto"
                    accessibilityRole="button"
                  >
                    <PressableFeedback.Highlight />
                    <MaterialIcons
                      name="text-fields"
                      size={20}
                      color={theme.text}
                      style={{ transform: [{ scaleY: 0.75 }] }}
                    />
                  </PressableFeedback>

                  <Text
                    style={[
                      styles.fontValue,
                      { color: theme.text, fontSize: 16 * fontScale },
                    ]}
                  >
                    {(settings.fontScale * 100).toFixed(0)}%
                  </Text>

                  <PressableFeedback
                    onPress={settings.fontScale >= 2 ? undefined : increase}
                    style={[
                      styles.fontBtn,
                      { backgroundColor: segmentBg },
                      settings.fontScale >= 2 && { opacity: 0.35 },
                    ]}
                    accessibilityLabel="Aumentar tamaño de texto"
                    accessibilityRole="button"
                  >
                    <PressableFeedback.Highlight />
                    <MaterialIcons
                      name="text-fields"
                      size={28}
                      color={theme.text}
                    />
                  </PressableFeedback>
                </View>
              </View>

              {/* ── Sección: Sobre la app ── */}
              <SectionHeader
                label="Sobre la app"
                style={styles.sectionHeaderSpaced}
              />

              <PressableFeedback
                style={[
                  styles.surface,
                  styles.surfaceClickable,
                  { backgroundColor: surfaceBg },
                ]}
                onPress={() => {
                  handleClose();
                  router.push('/evaluacion-app');
                }}
                accessibilityRole="button"
                accessibilityLabel="Evalúa la app"
              >
                <PressableFeedback.Highlight />
                <View style={[styles.surfaceRow, { flex: 1 }]}>
                  <MaterialIcons
                    name="rate-review"
                    size={20}
                    color={theme.icon}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.surfaceLabel, { color: theme.text }]}>
                      Evalúa la app
                    </Text>
                    <Text style={[styles.surfaceHint, { color: hintColor }]}>
                      Errores, utilidad e ideas
                    </Text>
                  </View>
                </View>
                <MaterialIcons
                  name="chevron-right"
                  size={20}
                  color={theme.icon}
                  style={{ opacity: 0.4 }}
                />
              </PressableFeedback>

              {/* Encuestas genéricas con placement "app-settings" */}
              {settingsSurveys.map((s) => (
                <View
                  key={s.id}
                  style={[styles.surface, { backgroundColor: surfaceBg }]}
                >
                  <SurveyBanner
                    entry={s}
                    compact
                    onPress={() => {
                      handleClose();
                      router.navigate(`/encuesta/${s.id}` as never);
                    }}
                  />
                </View>
              ))}
            </>
          )}
        </SheetScrollView>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    // El lateral (16) lo pone BottomSheet; sumar otro aquí daba 40 pt.
    paddingBottom: 40,
  } as ViewStyle,
  panelScroll: {
    maxHeight: Dimensions.get('window').height * 0.78,
  } as ViewStyle,
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.md,
  } as ViewStyle,
  backLabel: {
    ...typography.subhead,
    fontWeight: '500',
  } as TextStyle,

  // `SectionHeader` trae padding lateral y margen propios: aquí el contenedor
  // ya tiene su padding y la primera sección va pegada arriba.
  sectionHeader: {
    paddingHorizontal: 0,
    marginTop: 0,
  } as ViewStyle,
  sectionHeaderSpaced: {
    paddingHorizontal: 0,
    marginTop: spacing.md,
  } as ViewStyle,
  // Zona táctil de «volver» en las subvistas: 22 de icono + 2×8 = 38, y el
  // hitSlop la lleva a 46 (mínimo 44).
  backButton: { padding: spacing.sm } as ViewStyle,

  surface: {
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    marginBottom: spacing.md,
    gap: spacing.sm + 2,
  } as ViewStyle,
  surfaceClickable: {
    flexDirection: 'row',
    alignItems: 'center',
  } as ViewStyle,
  surfaceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  } as ViewStyle,
  surfaceLabel: {
    ...typography.button,
    fontWeight: '600',
  } as TextStyle,
  surfaceHint: {
    ...typography.footnote,
    marginTop: 2,
  } as TextStyle,

  fontBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    justifyContent: 'center',
    alignItems: 'center',
  } as ViewStyle,
  fontRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  } as ViewStyle,

  fontValue: {
    flex: 1,
    textAlign: 'center',
    fontWeight: '700',
    ...typography.body,
  } as TextStyle,

  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: 'transparent',
    marginBottom: spacing.sm,
  } as ViewStyle,
  optionRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
  } as ViewStyle,
  optionLabel: {
    fontSize: 15,
    fontWeight: '700',
  } as TextStyle,
  optionDesc: {
    ...typography.footnote,
    marginTop: 2,
    lineHeight: 16,
  } as TextStyle,
});
