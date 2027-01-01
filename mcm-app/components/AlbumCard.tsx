import { logger } from '@/utils/logger';
import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { PressableFeedback } from 'heroui-native';
import { Skeleton } from '@/components/ui/Skeleton';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@/components/ui/icons';
import { useColorScheme } from '@/hooks/useColorScheme';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii, shadows } from '@/constants/uiStyles';
interface AlbumCardProps {
  album: {
    id: string;
    title: string;
    location?: string;
    date?: string;
    imageUrl: string;
    albumUrl?: string;
  };
  onPress: () => void;
}

const AlbumCard: React.FC<AlbumCardProps> = ({ album, onPress }) => {
  const { width } = useWindowDimensions();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const activeStyles = createStyles(width);
  const a11yLabel = [`Álbum: ${album.title}`, album.location, album.date]
    .filter(Boolean)
    .join(', ');
  return (
    <PressableFeedback
      style={activeStyles.card}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityHint="Abre las fotos del álbum"
    >
      <PressableFeedback.Highlight />
      {/* Image outline: hairline neutro (negro/10 claro · blanco/10 oscuro)
          para un borde nítido y consistente alrededor de la foto. */}
      <View
        style={[
          activeStyles.cardContent,
          {
            borderWidth: 1,
            borderColor: isDark
              ? 'rgba(255, 255, 255, 0.1)'
              : 'rgba(0, 0, 0, 0.1)',
          },
        ]}
      >
        <View style={activeStyles.imageBackground}>
          <Image
            source={{ uri: album.imageUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={300}
            onError={(event) =>
              logger.log(
                `Error loading image for ${album.title}: ${event.error}`,
              )
            }
          />
          <LinearGradient
            // Más opaco y desde antes: sobre portadas claras (Jubileo) el texto
            // blanco quedaba a ~2,7:1 con el scrim anterior.
            colors={['transparent', 'rgba(0,0,0,0.5)', 'rgba(0,0,0,0.8)']}
            locations={[0.2, 0.55, 1]}
            style={activeStyles.gradient}
          />
          <View style={activeStyles.textContainer}>
            <Text style={activeStyles.title} numberOfLines={2}>
              {album.title}
            </Text>
            {(album.location || album.date) && (
              <View style={activeStyles.metaRow}>
                {album.location && (
                  <View style={activeStyles.metaItem}>
                    <MaterialIcons
                      name="location-on"
                      size={13}
                      color="rgba(255,255,255,0.85)"
                      style={activeStyles.icon}
                    />
                    <Text style={activeStyles.metaText}>{album.location}</Text>
                  </View>
                )}
                {album.date && (
                  <View style={activeStyles.metaItem}>
                    <MaterialIcons
                      name="event"
                      size={13}
                      color="rgba(255,255,255,0.85)"
                      style={activeStyles.icon}
                    />
                    <Text style={activeStyles.metaText}>{album.date}</Text>
                  </View>
                )}
              </View>
            )}
          </View>
        </View>
      </View>
    </PressableFeedback>
  );
};

const createStyles = (screenWidth: number) =>
  StyleSheet.create({
    card: {
      width: '100%',
      aspectRatio: screenWidth > 600 ? 1.6 : 1.8,
      borderRadius: radii.xl,
      marginBottom: spacing.md,
      backgroundColor: '#2C2C2E',
      ...shadows.raised,
    },
    cardGap: {
      width: '100%',
      aspectRatio: screenWidth > 600 ? 1.6 : 1.8,
      borderRadius: radii.xl,
      marginBottom: spacing.md,
    },
    cardContent: {
      flex: 1,
      overflow: 'hidden',
      borderRadius: radii.xl,
    },
    imageBackground: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    gradient: {
      ...StyleSheet.absoluteFill,
    },
    textContainer: {
      padding: 16,
      paddingBottom: 14,
    },
    title: {
      fontSize: 19,
      fontWeight: '700',
      color: '#fff',
      letterSpacing: -0.3,
      lineHeight: 24,
      textShadowColor: 'rgba(0,0,0,0.35)',
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 4,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      marginTop: 6,
      gap: 12,
    },
    metaItem: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    metaText: {
      ...typography.caption,
      color: 'rgba(255,255,255,0.85)',
      fontWeight: '500',
    },
    icon: {
      marginRight: 3,
    },
  });

/** El hueco de una portada mientras llega la lista. */
export function AlbumCardSkeleton() {
  const { width } = useWindowDimensions();
  const s = React.useMemo(() => createStyles(width), [width]);
  return <Skeleton style={s.cardGap} />;
}

export default React.memo(AlbumCard);
