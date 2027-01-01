/**
 * Estilos de `app/(tabs)/contigo/evangelio.tsx`.
 *
 * Extraídos tal cual, sin tocar ni un valor: eran 266 líneas de las
 * 1244 del fichero. Mismo patrón que `components/grupos/gruposStyles.ts`.
 */
import { StyleSheet } from 'react-native';
import { radii, shadows } from '@/constants/uiStyles';
import typography from '@/constants/typography';

export const styles = StyleSheet.create({
  shareLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    marginTop: 16,
  },
  shareLinkText: { fontSize: 15, fontWeight: '600' },
  container: {
    flex: 1,
  },
  // Acciones del header NATIVO (guardar / ajustes). Minimal —solo padding— para
  // que iOS 26 las envuelva en su cápsula liquid-glass.
  nativeHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  nativeHeaderBtn: {
    padding: 6,
  },
  scrollContent: {},
  // Custom Segmented Control
  segmentedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 4,
    borderRadius: radii.lg,
  },
  segmentText: {
    fontSize: 15,
  },
  diaLiturgico: {
    ...typography.footnote,
    marginTop: 6,
    fontWeight: '700',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  tituloLiturgico: {
    ...typography.caption,
    marginTop: 4,
    fontWeight: '500',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  // 6 + 2 × 15 y 4 + 2 × 16: dos líneas del día y dos de su título.
  diaBox: { minHeight: 72, alignItems: 'center' },
  // Carga
  tabsGap: { height: 42 },
  citaGap: { width: 110, height: 28 },
  lineGap: { justifyContent: 'center' },
  line: { height: 12, borderRadius: radii.xs },
  // States
  stateContainer: {
    paddingVertical: 80,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  stateText: {
    marginTop: 16,
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 22,
  },
  todayBtn: {
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: radii.pillFull,
  },
  // Main content
  mainContent: {
    paddingHorizontal: 16,
    marginTop: 16,
  },
  evangelioCard: {
    borderRadius: radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 20,
    ...shadows.card,
  },
  cardContent: {
    padding: 20,
  },
  citaBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pillFull,
    marginBottom: 20,
  },
  citaText: {
    ...typography.subhead,
    fontWeight: '700',
  },
  bodyText: {
    fontSize: 18,
    lineHeight: 28,
    fontWeight: '400',
  },
  authorText: {
    ...typography.button,
    fontWeight: '600',
    marginTop: 24,
    textAlign: 'right',
    fontStyle: 'italic',
  },
  sourceLink: {
    marginTop: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sourceText: {
    ...typography.caption,
    fontWeight: '600',
    marginRight: 4,
  },
  // Tracker
  trackerContainer: {
    marginBottom: 28,
    alignItems: 'center',
  },
  trackerBtnWrap: {
    width: '100%',
    borderRadius: radii.lg,
    minHeight: 54,
  },
  trackerGradient: {
    width: '100%',
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'center',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radii.pillFull,
    marginTop: 8,
  },
  statusChipText: {
    ...typography.micro,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  trackerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackerText: {
    fontSize: 15,
    fontWeight: '700',
    marginLeft: 10,
  },
  trackerNote: {
    ...typography.footnote,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 20,
    lineHeight: 17,
  },
  // Other readings
  divider: {
    height: 1,
    marginBottom: 20,
    marginHorizontal: 8,
  },
  otherReadings: {
    marginBottom: 16,
  },
  otherReadingsTitle: {
    ...typography.h3,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginBottom: 16,
    textAlign: 'center',
  },
});
