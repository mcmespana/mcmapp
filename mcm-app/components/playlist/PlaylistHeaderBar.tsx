/**
 * Cabecera del resumen de la playlist: banner de Modo Coro, cuenta de
 * canciones, **estado de sincronización con el coro** y el conmutador
 * «Por categoría / Orden ajustado».
 *
 * Lo del domingo (lecturas, cantos propuestos) y el historial del coro NO van
 * aquí: se comían una fila entera encima de las canciones y los usa poca
 * gente. Viven en el menú ⋯ (sección «Domingo» y «Mi coro»); aquí solo queda
 * la leyenda de los puntos cuando el historial está encendido.
 *
 * El estado es la parte nueva y la que más preguntas quita de encima: dice si
 * lo que ves es lo que hay subido («guardada en X») o si has tocado algo desde
 * entonces («cambios sin guardar»), y al tocarlo lleva directo a guardar. Antes
 * solo se veía un código de 4 dígitos, que no contaba ninguna de las dos cosas.
 *
 * Va memoizada porque la pantalla se re-renderiza en cada cambio de la
 * selección y esta cabecera solo depende de sus props.
 */
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import ChoirSessionBanner from '@/components/playlist/ChoirSessionBanner';
import { SungLegend } from '@/components/playlist/SungDots';
import type { SelectedSongsStyles } from '@/components/playlist/selectedSongsStyles';
import type { PlaylistLink } from '@/hooks/usePlaylistLink';
import { formatRelativeDate } from '@/utils/playlistSync';

export type ViewMode = 'category' | 'manual';

export interface PlaylistHeaderBarProps {
  visibleCount: number;
  /** Duración total estimada (s) de lo que se ve; `null` si no se sabe. */
  totalSeconds?: number | null;
  /** Enlace con la copia en la nube, si la playlist viene de/ha ido a un coro. */
  link: PlaylistLink | null;
  /** ¿Coincide lo que ves con lo subido? */
  isSynced: boolean;
  onPressStatus: () => void;
  onClear: () => void;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  styles: SelectedSongsStyles;
  /** Historial del coro encendido: los puntos necesitan su leyenda. */
  showSungLegend: boolean;
}

export const PlaylistHeaderBar = React.memo(function PlaylistHeaderBar({
  visibleCount,
  totalSeconds = null,
  link,
  isSynced,
  onPressStatus,
  onClear,
  viewMode,
  setViewMode,
  styles,
  showSungLegend,
}: PlaylistHeaderBarProps) {
  const statusLabel = link
    ? isSynced
      ? `${link.choirName ? `Guardada en ${link.choirName}` : 'Guardada'}${
          link.syncedAt ? ` · ${formatRelativeDate(link.syncedAt)}` : ''
        }`
      : `Cambios sin guardar en «${link.name ?? link.code}»`
    : null;

  // Tres filas y no una: con el contador, «Vaciar», el estado y el
  // conmutador en la misma línea, en un iPhone normal el contador se partía en
  // dos («9 / CANCIONES») y el estado —lo que más importa saber— se quedaba en
  // «Cambios s…». Ahora el estado tiene la fila entera y el conmutador también.
  return (
    <View>
      <ChoirSessionBanner />
      <View style={styles.summaryRow}>
        <Text style={styles.selectionCount} numberOfLines={1}>
          {visibleCount} {visibleCount === 1 ? 'canción' : 'canciones'}
          {totalSeconds
            ? ` · ~${Math.max(1, Math.round(totalSeconds / 60))} min`
            : ''}
        </Text>
        {visibleCount > 0 ? (
          <TouchableOpacity
            onPress={onClear}
            style={styles.clearBtn}
            hitSlop={6}
            accessibilityLabel="Vaciar la playlist"
          >
            <MaterialIcons name="delete-sweep" size={18} color="#8E8E93" />
            <Text style={styles.clearBtnText}>Vaciar</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {statusLabel ? (
        <TouchableOpacity
          onPress={onPressStatus}
          style={styles.statusRow}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityHint="Abre las opciones para guardar en el coro"
        >
          <MaterialIcons
            name={isSynced ? 'cloud-done' : 'edit-note'}
            size={18}
            style={[styles.subInfo, !isSynced && styles.subInfoDirty]}
          />
          <Text
            style={[
              styles.subInfo,
              styles.statusText,
              !isSynced && styles.subInfoDirty,
            ]}
            numberOfLines={2}
          >
            {statusLabel}
          </Text>
          {!isSynced ? (
            <Text style={[styles.subInfo, styles.statusAction]}>Guardar</Text>
          ) : null}
        </TouchableOpacity>
      ) : null}
      {showSungLegend ? (
        <View style={styles.statusRow}>
          <SungLegend />
        </View>
      ) : null}
      {visibleCount > 1 ? (
        <View style={styles.viewToggleRow}>
          <View style={styles.viewToggle} accessibilityRole="tablist">
            <TouchableOpacity
              onPress={() => setViewMode('category')}
              style={[
                styles.viewToggleBtn,
                viewMode === 'category' && styles.viewToggleBtnActive,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: viewMode === 'category' }}
            >
              <Text
                style={[
                  styles.viewToggleText,
                  viewMode === 'category' && styles.viewToggleTextActive,
                ]}
              >
                Por categoría
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setViewMode('manual')}
              style={[
                styles.viewToggleBtn,
                viewMode === 'manual' && styles.viewToggleBtnActive,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: viewMode === 'manual' }}
            >
              <Text
                style={[
                  styles.viewToggleText,
                  viewMode === 'manual' && styles.viewToggleTextActive,
                ]}
              >
                Orden ajustado
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </View>
  );
});
