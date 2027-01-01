import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { Skeleton } from '@/components/ui/Skeleton';
import { MaterialIcons } from '@/components/ui/icons';
import BookCover, { coverWidth } from '@/components/contigo/lecturas/BookCover';
import { warm } from '@/components/contigo/theme';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import { h } from '@/utils/haptics';
import type { Recurso } from '@/utils/recursos';

/** Cuántos libros caben en la balda de la portada antes de «Ver todas». */
const SHELF_MAX = 10;

/**
 * «Lecturas para seguir creciendo», abajo en la portada de Contigo: una balda
 * con las portadas de la estantería del MCM (o, mientras no haya ninguna, las
 * últimas propuestas) y la invitación a proponer.
 */
export default function LecturasShelf({
  oficiales,
  propuestas,
  loading = false,
  isDark,
  onOpen,
  onOpenAll,
  onPropose,
}: {
  oficiales: Recurso[];
  propuestas: Recurso[];
  /** Aún no ha llegado la estantería: ni libros ni «sé el primero». */
  loading?: boolean;
  isDark: boolean;
  onOpen: (id: string) => void;
  onOpenAll: () => void;
  onPropose: () => void;
}) {
  const W = warm(isDark);
  const books = (oficiales.length ? oficiales : propuestas).slice(0, SHELF_MAX);

  return (
    <View>
      <View style={styles.header}>
        <Text style={[styles.label, { color: W.textSec }]}>
          Lecturas para seguir creciendo
        </Text>
        <PressableFeedback
          onPress={() => {
            h.navigate();
            onOpenAll();
          }}
          accessibilityRole="button"
          accessibilityLabel="Ver todas las lecturas"
          style={styles.headerAction}
        >
          <Text style={[styles.action, { color: W.accentText }]}>
            Ver todas
          </Text>
        </PressableFeedback>
      </View>

      {loading && !books.length ? (
        <View style={[styles.shelf, styles.shelfGap]}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={[styles.book, { width: coverWidth('md') }]}>
              <Skeleton style={styles.coverGap} />
              <Skeleton style={styles.titleGap} />
            </View>
          ))}
        </View>
      ) : books.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.shelf}
        >
          {books.map((b) => (
            <PressableFeedback
              key={b.id}
              onPress={() => {
                h.navigate();
                onOpen(b.id);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${b.titulo}${b.autor ? `, de ${b.autor}` : ''}`}
              style={[styles.book, { width: coverWidth('md') }]}
            >
              <BookCover
                title={b.titulo}
                author={b.autor}
                uri={b.portada}
                size="md"
              />
              <Text
                style={[styles.bookTitle, { color: W.text }]}
                numberOfLines={2}
              >
                {b.titulo}
              </Text>
            </PressableFeedback>
          ))}
          <PressableFeedback
            onPress={() => {
              h.navigate();
              onPropose();
            }}
            accessibilityRole="button"
            accessibilityLabel="Proponer un libro"
            style={[
              styles.addSlot,
              { borderColor: W.accentMid, backgroundColor: W.accentLight },
            ]}
          >
            <MaterialIcons name="add" size={28} color={W.accentText} />
            <Text style={[styles.addText, { color: W.accentText }]}>
              Proponer
            </Text>
          </PressableFeedback>
        </ScrollView>
      ) : (
        <PressableFeedback
          onPress={() => {
            h.navigate();
            onPropose();
          }}
          accessibilityRole="button"
          accessibilityLabel="Proponer un libro"
          style={[
            styles.empty,
            {
              backgroundColor: W.bgCard,
              borderColor: W.border,
              shadowColor: W.shadow,
            },
          ]}
        >
          <MaterialIcons name="auto-stories" size={28} color={W.accentText} />
          <View style={styles.emptyText}>
            <Text style={[styles.emptyTitle, { color: W.text }]}>
              ¿Un libro que te haya ayudado a crecer?
            </Text>
            <Text style={[styles.emptySub, { color: W.textSec }]}>
              Propónlo y empezamos entre todos la estantería del MCM.
            </Text>
          </View>
          <MaterialIcons name="chevron-right" size={22} color={W.textMuted} />
        </PressableFeedback>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: { ...typography.sectionLabel, flex: 1 },
  headerAction: {
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: spacing.sm,
  },
  action: { ...typography.footnote, fontWeight: '700' },
  shelf: {
    gap: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    paddingRight: spacing.md,
  },
  shelfGap: { flexDirection: 'row', overflow: 'hidden' },
  coverGap: { height: 156, borderRadius: radii.xs },
  titleGap: { height: 32, borderRadius: radii.xs },
  book: { gap: spacing.sm },
  bookTitle: { ...typography.footnote, fontWeight: '600', lineHeight: 16 },
  addSlot: {
    width: coverWidth('md'),
    height: 156,
    borderRadius: radii.xs,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  addText: { ...typography.footnote, fontWeight: '700' },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radii.xl,
    padding: spacing.md,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 1,
  },
  emptyText: { flex: 1 },
  emptyTitle: { ...typography.body, fontWeight: '700' },
  emptySub: { ...typography.caption, marginTop: 2 },
});
