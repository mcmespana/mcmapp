import React, { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useRouter } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import Animated from 'react-native-reanimated';
import { MaterialIcons } from '@/components/ui/icons';
import EmptyState from '@/components/ui/EmptyState';
import { FlatRows } from '@/components/ListSkeleton';
import SkeletonOf from '@/components/ui/SkeletonOf';
import LoginSheet from '@/components/LoginSheet';
import BookCover, { coverWidth } from '@/components/contigo/lecturas/BookCover';
import ReaccionesBar from '@/components/contigo/lecturas/ReaccionesBar';
import { HABITS, warm } from '@/components/contigo/theme';
import {
  contigoHeaderChrome,
  useContigoHeaderInset,
} from '@/components/contigo/headerChrome';
import { useTabScroll } from '@/components/tabs/useTabScroll';
import { useAuth } from '@/contexts/AuthContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useRecursos } from '@/hooks/useRecursos';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import { onColor } from '@/utils/colorUtils';
import { h } from '@/utils/haptics';
import { RECURSO_TIPOS, contadores, type Recurso } from '@/utils/recursos';

const MAX_W = 720;

/**
 * «Lecturas para seguir creciendo»: la estantería del MCM (lo recomendado) y,
 * debajo y más discretas, las propuestas que nos llegan. Cualquiera con
 * sesión propone; los administradores promocionan desde la ficha.
 */
export default function LecturasScreen() {
  const router = useRouter();
  const { scrollRef, onScroll, contentPaddingBottom } = useTabScroll('contigo');
  const isDark = useColorScheme() === 'dark';
  const W = warm(isDark);
  const headerInset = useContigoHeaderInset();
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const { oficiales, propuestas, reacciones, loaded } = useRecursos();
  const [login, setLogin] = useState(false);

  const contentW = Math.min(width, MAX_W) - spacing.md * 2;
  const cols = Math.max(
    3,
    Math.floor((contentW + spacing.md) / (coverWidth('md') + spacing.md)),
  );
  const cellW = (contentW - spacing.md * (cols - 1)) / cols;

  const open = (id: string) => {
    h.navigate();
    router.push({
      pathname: '/(tabs)/contigo/lectura',
      params: { id },
    });
  };
  const propose = () => {
    if (!user) {
      setLogin(true);
      return;
    }
    h.navigate();
    router.push('/(tabs)/contigo/proponer-lectura');
  };

  const accent = HABITS.oracion.grad[1];

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          headerShown: true,
          headerTitle: 'Lecturas',
          headerTransparent: true,
          headerBackButtonDisplayMode: 'minimal',
          headerShadowVisible: false,
          headerTintColor: W.text,
          headerTitleStyle: { color: W.text, fontWeight: '700' },
          ...contigoHeaderChrome(isDark),
        }}
      />
      <LinearGradient
        colors={W.bgGradient}
        style={StyleSheet.absoluteFill}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        pointerEvents="none"
      />
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.content,
          { paddingTop: headerInset, paddingBottom: contentPaddingBottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.title, { color: W.text }]}>
          Para seguir creciendo
        </Text>
        <Text style={[styles.intro, { color: W.textSec }]}>
          Libros que nos han ayudado a crecer, por dentro y en la fe. Si uno te
          ha hecho bien, compártelo.
        </Text>

        <PressableFeedback
          onPress={propose}
          accessibilityRole="button"
          accessibilityLabel="Proponer un libro"
          style={[styles.propose, { backgroundColor: accent }]}
        >
          <MaterialIcons name="add" size={22} color={onColor(accent)} />
          <Text style={[styles.proposeText, { color: onColor(accent) }]}>
            Proponer un libro
          </Text>
        </PressableFeedback>

        {/* ── La estantería del MCM ── */}
        <Text style={[styles.label, { color: W.textSec }]}>
          Estantería del MCM
        </Text>
        {!loaded ? (
          <View style={styles.grid}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.cell, { width: cellW }]}>
                <SkeletonOf radius={radii.sm}>
                  <BookCover title="" size="md" />
                  <Text style={styles.cellTitle}>{'Título\n '}</Text>
                  <Text style={styles.cellAuthor}>Autor</Text>
                  <ReaccionesBar
                    compact
                    counts={{ ...contadores(null, '', null), gusta: 1 }}
                    tipo={RECURSO_TIPOS.libro}
                    isDark={isDark}
                  />
                </SkeletonOf>
              </View>
            ))}
          </View>
        ) : oficiales.length ? (
          <View style={styles.grid}>
            {oficiales.map((b) => (
              <PressableFeedback
                key={b.id}
                onPress={() => open(b.id)}
                accessibilityRole="button"
                accessibilityLabel={`${b.titulo}${b.autor ? `, de ${b.autor}` : ''}`}
                style={[styles.cell, { width: cellW }]}
              >
                <BookCover
                  title={b.titulo}
                  author={b.autor}
                  uri={b.portada}
                  size="md"
                />
                <Text
                  style={[styles.cellTitle, { color: W.text }]}
                  numberOfLines={2}
                >
                  {b.titulo}
                </Text>
                {b.autor ? (
                  <Text
                    style={[styles.cellAuthor, { color: W.textSec }]}
                    numberOfLines={1}
                  >
                    {b.autor}
                  </Text>
                ) : null}
                <ReaccionesBar
                  compact
                  counts={contadores(reacciones, b.id, user?.uid)}
                  tipo={RECURSO_TIPOS[b.tipo]}
                  isDark={isDark}
                />
              </PressableFeedback>
            ))}
          </View>
        ) : (
          <EmptyState
            compact
            icon="auto-stories"
            title="La estantería está esperando su primer libro"
            subtitle="Las propuestas que nos lleguen se pueden subir aquí."
            accentColor={W.accentText}
            titleColor={W.text}
            subtitleColor={W.textSec}
          />
        )}

        {/* ── Propuestas ── */}
        <Text style={[styles.label, styles.labelGap, { color: W.textSec }]}>
          Propuestas que nos llegan
        </Text>
        {loaded && propuestas.length === 0 ? (
          <Text style={[styles.none, { color: W.textSec }]}>
            Ninguna por ahora. ¿Te animas con la primera?
          </Text>
        ) : (
          <View
            style={[
              styles.list,
              { backgroundColor: W.bgCard, borderColor: W.border },
            ]}
          >
            {!loaded ? (
              <View style={styles.rowsGap}>
                <FlatRows rows={2} rowHeight={98} />
              </View>
            ) : null}
            {propuestas.map((b, i) => (
              <ProposalRow
                key={b.id}
                book={b}
                isDark={isDark}
                last={i === propuestas.length - 1}
                counts={contadores(reacciones, b.id, user?.uid)}
                onPress={() => open(b.id)}
              />
            ))}
          </View>
        )}
      </Animated.ScrollView>
      <LoginSheet visible={login} onClose={() => setLogin(false)} />
    </View>
  );
}

function ProposalRow({
  book,
  isDark,
  last,
  counts,
  onPress,
}: {
  book: Recurso;
  isDark: boolean;
  last: boolean;
  counts: ReturnType<typeof contadores>;
  onPress: () => void;
}) {
  const W = warm(isDark);
  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${book.titulo}. Propuesto por ${book.propuestoPor.nombre}`}
      style={[
        styles.row,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: W.border,
        },
      ]}
    >
      <BookCover title={book.titulo} uri={book.portada} size="sm" />
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: W.text }]} numberOfLines={2}>
          {book.titulo}
        </Text>
        {book.autor ? (
          <Text
            style={[styles.rowAuthor, { color: W.textSec }]}
            numberOfLines={1}
          >
            {book.autor}
          </Text>
        ) : null}
        <Text style={[styles.rowBy, { color: W.textSec }]}>
          Propuesto por {book.propuestoPor.nombre}
        </Text>
        <ReaccionesBar
          compact
          counts={counts}
          tipo={RECURSO_TIPOS[book.tipo]}
          isDark={isDark}
        />
      </View>
      <MaterialIcons name="chevron-right" size={20} color={W.textMuted} />
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    paddingHorizontal: spacing.md,
    maxWidth: MAX_W,
    width: '100%',
    alignSelf: 'center',
  },
  title: {
    ...typography.h1,
    ...typography.serif,
    fontWeight: '400',
    marginTop: spacing.sm,
  },
  intro: { ...typography.subhead, lineHeight: 20, marginTop: spacing.xs },
  propose: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 48,
    borderRadius: radii.xl,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  proposeText: { ...typography.button },
  label: { ...typography.sectionLabel, marginBottom: spacing.md },
  labelGap: { marginTop: spacing.xl },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    rowGap: spacing.lg,
  },
  cell: { alignItems: 'center', gap: spacing.xs },
  cellTitle: {
    ...typography.footnote,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  cellAuthor: { ...typography.micro, textAlign: 'center' },
  none: { ...typography.subhead },
  rowsGap: { paddingHorizontal: spacing.md },
  list: {
    borderRadius: radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  rowText: { flex: 1 },
  rowTitle: { ...typography.body, fontWeight: '600' },
  rowAuthor: { ...typography.caption },
  rowBy: { ...typography.footnote, marginTop: 2 },
});
