import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BOOK_COVERS,
  BOOK_COVER_INK,
  BOOK_SPINE,
} from '@/components/contigo/theme';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii, shadows } from '@/constants/uiStyles';

export type CoverSize = 'sm' | 'md' | 'lg';

/** Proporción de un libro (2:3). */
const SIZES: Record<CoverSize, { w: number; h: number }> = {
  sm: { w: 44, h: 66 },
  md: { w: 104, h: 156 },
  lg: { w: 150, h: 225 },
};

export const coverWidth = (size: CoverSize) => SIZES[size].w;

/** Siempre la misma tela para el mismo título. */
function coverFor(title: string) {
  let h = 0;
  for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) | 0;
  return BOOK_COVERS[Math.abs(h) % BOOK_COVERS.length];
}

/**
 * La portada de un libro, con su sombra y un lomo sutil. Si no hay imagen (o
 * no carga), se pinta una de tela con el título: la estantería se ve bonita
 * aunque nadie haya encontrado la portada.
 */
export default function BookCover({
  title,
  author,
  uri,
  size = 'md',
}: {
  title: string;
  author?: string;
  uri?: string;
  size?: CoverSize;
}) {
  const [failed, setFailed] = useState(false);
  const { w, h } = SIZES[size];
  const showImage = !!uri && !failed;

  return (
    <View
      style={[styles.shadow, { width: w, height: h }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.clip, { width: w, height: h }]}>
        {showImage ? (
          <Image
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={200}
            onError={() => setFailed(true)}
          />
        ) : (
          <LinearGradient
            colors={coverFor(title)}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[StyleSheet.absoluteFill, styles.fabric]}
          >
            {size !== 'sm' ? (
              <>
                <Text
                  style={[styles.title, size === 'lg' && styles.titleLg]}
                  numberOfLines={size === 'lg' ? 5 : 4}
                >
                  {title}
                </Text>
                {author ? (
                  <Text style={styles.author} numberOfLines={2}>
                    {author}
                  </Text>
                ) : null}
              </>
            ) : null}
          </LinearGradient>
        )}
        <LinearGradient
          colors={BOOK_SPINE}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={[styles.spine, { width: Math.max(4, w * 0.07) }]}
          pointerEvents="none"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    borderRadius: radii.xs,
    ...shadows.raised,
  },
  clip: {
    borderRadius: radii.xs,
    overflow: 'hidden',
  },
  fabric: {
    padding: spacing.sm,
    paddingLeft: spacing.sm + spacing.xs,
    justifyContent: 'space-between',
  },
  title: {
    ...typography.footnote,
    ...typography.serif,
    fontWeight: '700',
    color: BOOK_COVER_INK,
    lineHeight: 16,
  },
  titleLg: { ...typography.title, ...typography.serif, lineHeight: 22 },
  author: { ...typography.micro, color: BOOK_COVER_INK, opacity: 0.85 },
  spine: { position: 'absolute', top: 0, bottom: 0, left: 0 },
});
