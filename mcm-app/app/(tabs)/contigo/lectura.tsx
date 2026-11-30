import React, { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import Animated from 'react-native-reanimated';
import { MaterialIcons } from '@/components/ui/icons';
import EmptyState from '@/components/ui/EmptyState';
import LoginSheet from '@/components/LoginSheet';
import BookCover from '@/components/contigo/lecturas/BookCover';
import ReaccionesBar from '@/components/contigo/lecturas/ReaccionesBar';
import { warm } from '@/components/contigo/theme';
import {
  contigoHeaderChrome,
  useContigoHeaderInset,
} from '@/components/contigo/headerChrome';
import { useTabScroll } from '@/components/tabs/useTabScroll';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/AppToastContext';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useRecursos } from '@/hooks/useRecursos';
import {
  deleteRecurso,
  setReaccion,
  unpromoteRecurso,
} from '@/services/recursosService';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import { RECURSO_TIPOS, canEdit, contadores } from '@/utils/recursos';

/** La ficha de una lectura: portada grande, reseña y lo que se puede hacer. */
export default function LecturaScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { scrollRef, onScroll, contentPaddingBottom } = useTabScroll('contigo');
  const isDark = useColorScheme() === 'dark';
  const W = warm(isDark);
  const headerInset = useContigoHeaderInset();
  const { user } = useAuth();
  const { isAdmin } = useAdminStatus();
  const { byId, reacciones, loaded } = useRecursos();
  const { toast } = useToast();
  const [login, setLogin] = useState(false);

  const book = id ? byId(String(id)) : null;
  const header = (
    <Stack.Screen
      options={{
        headerShown: true,
        headerTitle: '',
        headerTransparent: true,
        headerBackButtonDisplayMode: 'minimal',
        headerShadowVisible: false,
        headerTintColor: W.text,
        ...contigoHeaderChrome(isDark),
      }}
    />
  );

  if (!book) {
    return (
      <View style={[styles.root, { backgroundColor: W.bg }]}>
        {header}
        {loaded ? (
          <EmptyState
            icon="auto-stories"
            title="Esta lectura ya no está"
            subtitle="Puede que la hayan quitado de la estantería."
            accentColor={W.accentText}
            titleColor={W.text}
            subtitleColor={W.textSec}
            actionLabel="Ver todas las lecturas"
            onAction={() => router.replace('/(tabs)/contigo/lecturas' as never)}
          />
        ) : null}
      </View>
    );
  }

  const tipo = RECURSO_TIPOS[book.tipo];
  const counts = contadores(reacciones, book.id, user?.uid);
  const editable = canEdit(book, user?.uid, isAdmin);
  const oficial = book.estado === 'oficial';

  const react = (kind: 'gusta' | 'hecho', on: boolean) => {
    if (!user) {
      setLogin(true);
      return;
    }
    setReaccion(book.id, user.uid, kind, on).catch((e) => {
      logger.warn('[lecturas] reacción', e);
      toast.show({ variant: 'danger', label: 'No se ha podido guardar' });
    });
  };

  const edit = (promote: boolean) => {
    h.navigate();
    router.push({
      pathname: '/(tabs)/contigo/proponer-lectura',
      params: promote ? { id: book.id, promover: '1' } : { id: book.id },
    } as never);
  };

  const remove = async () => {
    const ok = await confirmAsync({
      title: 'Quitar esta lectura',
      message: `«${book.titulo}» desaparecerá de la estantería para todos.`,
      confirmLabel: 'Quitar',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteRecurso(book.id);
      h.remove();
      router.back();
    } catch (e) {
      logger.warn('[lecturas] quitar', e);
      toast.show({ variant: 'danger', label: 'No se ha podido quitar' });
    }
  };

  const demote = async () => {
    try {
      await unpromoteRecurso(book.id);
      h.toggle();
    } catch (e) {
      logger.warn('[lecturas] devolver a propuestas', e);
      toast.show({ variant: 'danger', label: 'No se ha podido cambiar' });
    }
  };

  return (
    <View style={styles.root}>
      {header}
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
          {
            paddingTop: headerInset + spacing.sm,
            paddingBottom: contentPaddingBottom,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.coverWrap}>
          <BookCover
            title={book.titulo}
            author={book.autor}
            uri={book.portada}
            size="lg"
          />
        </View>

        <View
          style={[
            styles.badge,
            { backgroundColor: oficial ? W.accentLight : W.bgDeep },
          ]}
        >
          <MaterialIcons
            name={oficial ? 'verified' : 'lightbulb-outline'}
            size={14}
            color={oficial ? W.accentText : W.textSec}
          />
          <Text
            style={[
              styles.badgeText,
              { color: oficial ? W.accentText : W.textSec },
            ]}
          >
            {oficial
              ? 'Recomendado por el MCM'
              : `Propuesto por ${book.propuestoPor.nombre}`}
          </Text>
        </View>

        <Text
          style={[styles.title, { color: W.text }]}
          accessibilityRole="header"
        >
          {book.titulo}
        </Text>
        {book.autor ? (
          <Text style={[styles.author, { color: W.textSec }]}>
            {book.autor}
          </Text>
        ) : null}

        <View style={styles.reactions}>
          <ReaccionesBar
            counts={counts}
            tipo={tipo}
            isDark={isDark}
            onToggle={react}
          />
        </View>

        {book.resena ? (
          <View
            style={[
              styles.review,
              { backgroundColor: W.bgCard, borderColor: W.border },
            ]}
          >
            <Text style={[styles.reviewText, { color: W.text }]}>
              {book.resena}
            </Text>
            {book.resenaPor ? (
              <Text style={[styles.reviewBy, { color: W.textSec }]}>
                Reseña de {book.resenaPor}
              </Text>
            ) : null}
          </View>
        ) : null}

        {book.enlace ? (
          <PressableFeedback
            onPress={() => Linking.openURL(book.enlace!).catch(() => {})}
            accessibilityRole="link"
            accessibilityLabel="Ver más sobre este libro"
            style={styles.link}
          >
            <MaterialIcons name="open-in-new" size={18} color={W.accentText} />
            <Text style={[styles.linkText, { color: W.accentText }]}>
              Ver más sobre el libro
            </Text>
          </PressableFeedback>
        ) : null}

        {editable ? (
          <View style={[styles.admin, { borderTopColor: W.border }]}>
            <Text style={[styles.adminLabel, { color: W.textSec }]}>
              {isAdmin ? 'Administrar' : 'Tu propuesta'}
            </Text>
            {isAdmin && !oficial ? (
              <AdminButton
                icon="star"
                label="Subir a la estantería del MCM"
                hint="Puedes retocar la reseña antes"
                color={W.accentText}
                W={W}
                onPress={() => edit(true)}
              />
            ) : null}
            <AdminButton
              icon="edit"
              label="Editar"
              color={W.text}
              W={W}
              onPress={() => edit(false)}
            />
            {isAdmin && oficial ? (
              <AdminButton
                icon="undo"
                label="Devolver a propuestas"
                color={W.text}
                W={W}
                onPress={() => void demote()}
              />
            ) : null}
            <AdminButton
              icon="delete-outline"
              label="Quitar"
              color={W.fire}
              W={W}
              onPress={() => void remove()}
            />
          </View>
        ) : null}
      </Animated.ScrollView>
      <LoginSheet visible={login} onClose={() => setLogin(false)} />
    </View>
  );
}

function AdminButton({
  icon,
  label,
  hint,
  color,
  W,
  onPress,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  hint?: string;
  color: string;
  W: ReturnType<typeof warm>;
  onPress: () => void;
}) {
  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={hint ? `${label}. ${hint}` : label}
      style={[
        styles.adminBtn,
        { backgroundColor: W.bgCard, borderColor: W.border },
      ]}
    >
      <MaterialIcons name={icon} size={20} color={color} />
      <View style={styles.adminBtnText}>
        <Text style={[styles.adminBtnLabel, { color }]}>{label}</Text>
        {hint ? (
          <Text style={[styles.adminHint, { color: W.textSec }]}>{hint}</Text>
        ) : null}
      </View>
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    paddingHorizontal: spacing.md,
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
  },
  coverWrap: { alignItems: 'center', marginVertical: spacing.md },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: spacing.xs,
    borderRadius: radii.pillFull,
    marginTop: spacing.sm,
  },
  badgeText: { ...typography.footnote, fontWeight: '700' },
  title: {
    ...typography.h1,
    ...typography.serif,
    fontWeight: '400',
    textAlign: 'center',
    marginTop: spacing.md,
  },
  author: {
    ...typography.body,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  reactions: { marginTop: spacing.lg },
  review: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radii.xl,
    borderWidth: 1,
  },
  reviewText: {
    ...typography.body,
    ...typography.serif,
    lineHeight: 24,
  },
  reviewBy: { ...typography.caption, marginTop: spacing.sm },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    marginTop: spacing.md,
    alignSelf: 'center',
  },
  linkText: { ...typography.subhead, fontWeight: '600' },
  admin: {
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  adminLabel: { ...typography.sectionLabel, marginBottom: spacing.xs },
  adminBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: 1,
  },
  adminBtnText: { flex: 1 },
  adminBtnLabel: { ...typography.subhead, fontWeight: '600' },
  adminHint: { ...typography.caption },
});
