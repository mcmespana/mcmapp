import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import AppTextField from '@/components/ui/AppTextField';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import EmptyState from '@/components/ui/EmptyState';
import LoginSheet from '@/components/LoginSheet';
import BookCover from '@/components/contigo/lecturas/BookCover';
import { HABITS, warm } from '@/components/contigo/theme';
import {
  contigoHeaderChrome,
  useContigoHeaderInset,
} from '@/components/contigo/headerChrome';
import { useAuth } from '@/contexts/AuthContext';
import { useUserProfile } from '@/contexts/UserProfileContext';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useRecursos } from '@/hooks/useRecursos';
import { useTabBarPaddingBottom } from '@/hooks/useTabBarClearance';
import {
  editRecurso,
  promoteRecurso,
  proposeRecurso,
  searchBooks,
} from '@/services/recursosService';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import { onColor } from '@/utils/colorUtils';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import {
  FIRMA_MAX,
  RESENA_MAX,
  canEdit,
  draftFrom,
  draftProblem,
  emptyDraft,
  firmaDe,
  type BookHit,
  type RecursoDraft,
} from '@/utils/recursos';

const SEARCH_DEBOUNCE_MS = 450;

/**
 * Proponer un libro (cualquiera con sesión), editarlo (quien lo propuso o un
 * admin) o subirlo a la estantería del MCM (`?promover=1`, solo admin).
 */
export default function ProponerLecturaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; promover?: string }>();
  const isDark = useColorScheme() === 'dark';
  const W = warm(isDark);
  const headerInset = useContigoHeaderInset();
  const bottom = useTabBarPaddingBottom(spacing.lg);
  const { user } = useAuth();
  const { profile } = useUserProfile();
  const { isAdmin } = useAdminStatus();
  const { byId } = useRecursos();

  const editing = params.id ? byId(String(params.id)) : null;
  const promote = params.promover === '1' && isAdmin;
  const firma = firmaDe(profile?.name, user?.displayName);

  const [draft, setDraft] = useState<RecursoDraft>(() =>
    editing ? draftFrom(editing) : emptyDraft(firma),
  );
  // Si la ficha llega después de montar (caché fría), se carga una vez.
  const loadedId = useRef<string | null>(editing?.id ?? null);
  useEffect(() => {
    if (editing && loadedId.current !== editing.id) {
      loadedId.current = editing.id;
      setDraft(draftFrom(editing));
    }
  }, [editing]);

  const [query, setQuery] = useState('');
  // Los resultados van con la búsqueda que los pidió: «buscando» es que lo
  // escrito aún no tiene respuesta (sin estados que poner a mano).
  const [found, setFound] = useState<{ q: string; hits: BookHit[] } | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const q = query.trim();
  const searchable = q.length >= 2;
  const hits = searchable && found?.q === q ? found.hits : [];
  const searching = searchable && found?.q !== q;

  useEffect(() => {
    if (!searchable) return;
    let alive = true;
    const t = setTimeout(() => {
      searchBooks(q).then((r) => {
        if (alive) setFound({ q, hits: r });
      });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, searchable]);

  const set = (patch: Partial<RecursoDraft>) => {
    setError(null);
    setDraft((d) => ({ ...d, ...patch }));
  };

  const pick = (b: BookHit) => {
    h.select();
    set({
      titulo: b.titulo,
      autor: b.autor ?? '',
      portada: b.portada ?? '',
      enlace: b.enlace ?? '',
    });
    setQuery('');
  };

  const title = promote
    ? 'Subir a la estantería'
    : editing
      ? 'Editar lectura'
      : 'Proponer un libro';

  const header = (
    <Stack.Screen
      options={{
        headerShown: true,
        headerTitle: title,
        headerTransparent: true,
        headerBackButtonDisplayMode: 'minimal',
        headerShadowVisible: false,
        headerTintColor: W.text,
        headerTitleStyle: { color: W.text, fontWeight: '700' },
        ...contigoHeaderChrome(isDark),
      }}
    />
  );

  if (!user) {
    return (
      <View style={[styles.root, { backgroundColor: W.bg }]}>
        {header}
        <LoginSheet visible onClose={() => router.back()} />
      </View>
    );
  }

  if (params.id && editing && !canEdit(editing, user.uid, isAdmin)) {
    return (
      <View style={[styles.root, { backgroundColor: W.bg }]}>
        {header}
        <EmptyState
          icon="lock-outline"
          title="Esta lectura no la puedes editar"
          subtitle="Solo quien la propuso, mientras es propuesta, o quien administra la app."
          accentColor={W.accentText}
          titleColor={W.text}
          subtitleColor={W.textSec}
        />
      </View>
    );
  }

  const save = async () => {
    const problem = draftProblem(draft);
    if (problem) {
      setError(problem);
      h.error();
      return;
    }
    setSaving(true);
    try {
      // Sin firma escrita, la reseña la firma quien la escribe ahora.
      const d = { ...draft, resenaPor: draft.resenaPor.trim() || firma };
      if (promote && editing) await promoteRecurso(editing.id, d);
      else if (editing) await editRecurso(editing.id, d);
      else await proposeRecurso(d, { uid: user.uid, nombre: firma });
      h.formSuccess();
      router.back();
    } catch (e) {
      logger.warn('[lecturas] guardar', e);
      setError('No se ha podido guardar. Mira la conexión y vuelve a probar.');
      h.error();
    } finally {
      setSaving(false);
    }
  };

  const accent = HABITS.oracion.grad[1];
  const card = [
    styles.card,
    { backgroundColor: W.bgCard, borderColor: W.border },
  ];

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
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingTop: headerInset + spacing.sm, paddingBottom: bottom },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {promote ? (
            <Text style={[styles.note, { color: W.textSec }]}>
              Pasará a ser una recomendación del MCM, sin «propuesto por».
              Retoca la reseña si quieres: si la escribió otra persona, su
              nombre sale en pequeño.
            </Text>
          ) : !editing ? (
            <Text style={[styles.note, { color: W.textSec }]}>
              Sale al momento en «Propuestas que nos llegan». Si gusta, la
              subiremos a la estantería del MCM.
            </Text>
          ) : null}

          {/* ── Buscar el libro ── */}
          <View style={card}>
            <Text style={[styles.label, { color: W.textSec }]}>
              Busca el libro
            </Text>
            <AppTextField
              value={query}
              onChangeText={setQuery}
              placeholder="Título o autor"
              accentColor={accent}
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel="Buscar el libro por título o autor"
            />
            {searching ? (
              <ActivityIndicator style={styles.spinner} color={W.accentText} />
            ) : null}
            {hits.length ? (
              <View style={styles.hits}>
                {hits.map((b, i) => (
                  <PressableFeedback
                    key={`${b.titulo}-${i}`}
                    onPress={() => pick(b)}
                    accessibilityRole="button"
                    accessibilityLabel={`Elegir ${b.titulo}${b.autor ? `, de ${b.autor}` : ''}`}
                    style={[styles.hit, { borderBottomColor: W.border }]}
                  >
                    <BookCover title={b.titulo} uri={b.portada} size="sm" />
                    <View style={styles.hitText}>
                      <Text
                        style={[styles.hitTitle, { color: W.text }]}
                        numberOfLines={2}
                      >
                        {b.titulo}
                      </Text>
                      <Text
                        style={[styles.hitAuthor, { color: W.textSec }]}
                        numberOfLines={1}
                      >
                        {[b.autor, b.anio].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                  </PressableFeedback>
                ))}
              </View>
            ) : null}
            {!searching && query.trim().length >= 2 && !hits.length ? (
              <Text style={[styles.hint, { color: W.textSec }]}>
                No lo encontramos. Escríbelo tú abajo, sin problema.
              </Text>
            ) : null}
          </View>

          {/* ── La ficha ── */}
          <View style={card}>
            <View style={styles.preview}>
              <BookCover
                title={draft.titulo || 'Tu libro'}
                author={draft.autor}
                uri={draft.portada || undefined}
                size="md"
              />
              <View style={styles.previewFields}>
                <Text style={[styles.label, { color: W.textSec }]}>Título</Text>
                <AppTextField
                  value={draft.titulo}
                  onChangeText={(t) => set({ titulo: t })}
                  placeholder="Título del libro"
                  accentColor={accent}
                  error={!!error && !draft.titulo.trim()}
                  accessibilityLabel="Título"
                />
                <Text style={[styles.label, styles.gap, { color: W.textSec }]}>
                  Autor
                </Text>
                <AppTextField
                  value={draft.autor}
                  onChangeText={(t) => set({ autor: t })}
                  placeholder="Opcional"
                  accentColor={accent}
                  accessibilityLabel="Autor"
                />
              </View>
            </View>
            {draft.portada ? (
              <PressableFeedback
                onPress={() => set({ portada: '' })}
                accessibilityRole="button"
                accessibilityLabel="Quitar la portada"
                style={styles.inlineAction}
              >
                <Text style={[styles.inlineText, { color: W.accentText }]}>
                  Quitar la portada
                </Text>
              </PressableFeedback>
            ) : null}
            <Text style={[styles.label, styles.gap, { color: W.textSec }]}>
              Enlace para saber más
            </Text>
            <AppTextField
              value={draft.enlace}
              onChangeText={(t) => set({ enlace: t })}
              placeholder="https://… (opcional)"
              accentColor={accent}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              accessibilityLabel="Enlace para saber más"
            />
          </View>

          {/* ── La reseña ── */}
          <View style={card}>
            <Text style={[styles.label, { color: W.textSec }]}>
              ¿Por qué lo recomiendas?
            </Text>
            <AppTextField
              value={draft.resena}
              onChangeText={(t) => set({ resena: t.slice(0, RESENA_MAX) })}
              placeholder="Qué te aportó, para quién puede ser…"
              multiline
              maxLength={RESENA_MAX}
              accentColor={accent}
              accessibilityLabel="Por qué lo recomiendas"
            />
            <Text style={[styles.counter, { color: W.textSec }]}>
              {draft.resena.length}/{RESENA_MAX}
            </Text>
            {isAdmin && draft.resena.trim() ? (
              <>
                <Text style={[styles.label, styles.gap, { color: W.textSec }]}>
                  Firma de la reseña
                </Text>
                <AppTextField
                  value={draft.resenaPor}
                  onChangeText={(t) =>
                    set({ resenaPor: t.slice(0, FIRMA_MAX) })
                  }
                  placeholder={firma}
                  accentColor={accent}
                  accessibilityLabel="Quién firma la reseña"
                />
                <Text style={[styles.hint, { color: W.textSec }]}>
                  Sale en pequeño: «Reseña de {draft.resenaPor.trim() || firma}
                  ».
                </Text>
              </>
            ) : null}
          </View>

          {error ? (
            <View style={styles.errorRow} accessibilityLiveRegion="polite">
              <MaterialIcons name="error-outline" size={18} color={W.fire} />
              <Text style={[styles.error, { color: W.text }]}>{error}</Text>
            </View>
          ) : null}

          <AppPrimaryButton
            label={
              promote
                ? 'Subir a la estantería'
                : editing
                  ? 'Guardar'
                  : 'Proponer'
            }
            icon={promote ? 'star' : 'check'}
            onPress={() => void save()}
            loading={saving}
            disabled={saving}
            color={accent}
            textColor={onColor(accent)}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    paddingHorizontal: spacing.md,
    gap: spacing.md,
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
  },
  note: { ...typography.subhead, lineHeight: 20 },
  card: {
    borderWidth: 1,
    borderRadius: radii.xl,
    padding: spacing.md,
  },
  label: { ...typography.sectionLabel, marginBottom: spacing.sm },
  gap: { marginTop: spacing.md },
  spinner: { marginTop: spacing.md },
  hits: { marginTop: spacing.sm },
  hit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  hitText: { flex: 1 },
  hitTitle: { ...typography.subhead, fontWeight: '600' },
  hitAuthor: { ...typography.caption },
  hint: { ...typography.caption, marginTop: spacing.sm },
  preview: { flexDirection: 'row', gap: spacing.md },
  previewFields: { flex: 1 },
  inlineAction: { minHeight: 44, justifyContent: 'center' },
  inlineText: { ...typography.footnote, fontWeight: '700' },
  counter: {
    ...typography.micro,
    textAlign: 'right',
    marginTop: spacing.xs,
  },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  error: { ...typography.subhead, flex: 1 },
});
