import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Path,
  Polygon,
  Rect,
} from 'react-native-svg';

import { PanueloColors } from '@/constants/colors';
import { glyphPath } from '@/constants/panueloGlyphs';
import type { PanueloLook, PanueloMetal } from '@/types/panuelo';

type Props = {
  look: PanueloLook;
  size: number;
  /**
   * Pieza que aún no se tiene: se pinta solo la silueta, en este color. Sin
   * él, la pieza sale con sus colores.
   */
  silhouette?: string;
};

const LOGO = require('@/panuelo-3d/assets/logo-com.png');

const metalColor = (metal: PanueloMetal | undefined) =>
  PanueloColors.metal[metal ?? 'oro'];

/**
 * Una pieza del pañuelo dibujada en plano, para la colección y las fichas.
 *
 * Es la versión 2D de lo que el visor modela en 3D (`panuelo-3d/src/items.ts`)
 * y sale de los mismos datos y de los mismos trazados
 * (`constants/panueloGlyphs.ts`): no hay imágenes que mantener a mano. No
 * pretende ser idéntica al 3D, pretende reconocerse.
 */
export function PanueloItemArt({ look, size, silhouette }: Props) {
  const paint = (color: string) => silhouette ?? color;
  const ink = 'ink' in look ? (look.ink ?? '#ffffff') : '#ffffff';

  const logoOverlay = (scale: number, top = 0.5) =>
    'logo' in look && look.logo && !silhouette ? (
      <Image
        source={LOGO}
        tintColor={look.kind === 'medalla' ? '#ffffff' : ink}
        style={[
          styles.logo,
          {
            width: size * scale,
            height: size * scale,
            left: (size * (1 - scale)) / 2,
            top: size * top - (size * scale) / 2,
            opacity: look.kind === 'medalla' ? 0.7 : 1,
          },
        ]}
        contentFit="contain"
        accessibilityIgnoresInvertColors
      />
    ) : null;

  const glyphAt = (
    glyph: string,
    cx: number,
    cy: number,
    box: number,
    fill: string,
  ) => (
    <G
      transform={`translate(${cx - box / 2} ${cy - box / 2}) scale(${box / 100})`}
    >
      <Path d={glyphPath(glyph)} fill={fill} fillRule="evenodd" />
    </G>
  );

  let art: React.ReactNode;
  switch (look.kind) {
    case 'chapa':
      art = (
        <>
          <Circle cx={50} cy={50} r={46} fill={paint(look.ring ?? look.bg)} />
          {look.ring ? (
            <Circle cx={50} cy={50} r={33} fill={paint(look.bg)} />
          ) : null}
          {look.glyph && !look.logo && !silhouette
            ? glyphAt(look.glyph, 50, 50, look.ring ? 40 : 52, ink)
            : null}
        </>
      );
      break;
    case 'pin':
      art = (
        <G transform="translate(8 8) scale(0.84)">
          <Path
            d={glyphPath(look.shape)}
            fill={paint(look.enamel)}
            stroke={paint(metalColor(look.metal))}
            strokeWidth={7}
            strokeLinejoin="round"
            fillRule="evenodd"
          />
        </G>
      );
      break;
    case 'troncho': {
      const leather = look.leather ?? '#9c5527';
      art = (
        <>
          <Rect
            x={30}
            y={14}
            width={40}
            height={72}
            rx={9}
            fill={paint(leather)}
          />
          {silhouette ? null : (
            <Rect
              x={30}
              y={14}
              width={40}
              height={72}
              rx={9}
              fill="none"
              stroke="#000000"
              strokeOpacity={0.25}
              strokeWidth={3}
            />
          )}
        </>
      );
      break;
    }
    case 'parche': {
      const wide = look.shape === 'arrow' || look.shape === 'rect';
      art = (
        <>
          <Path d={glyphPath(look.shape)} fill={paint(look.border)} />
          <G transform="translate(8 8) scale(0.84)">
            <Path d={glyphPath(look.shape)} fill={paint(look.bg)} />
          </G>
          {look.glyph && !silhouette
            ? glyphAt(look.glyph, wide ? 42 : 50, 50, wide ? 30 : 40, ink)
            : null}
        </>
      );
      break;
    }
    case 'cinta': {
      const stripes = look.colors.length > 0 ? look.colors : ['#ffffff'];
      const w = 30 / stripes.length;
      const tail = (angle: number, id: string) => (
        <G transform={`rotate(${angle} 50 10)`}>
          <Defs>
            <ClipPath id={id}>
              <Polygon points="35,10 65,10 65,90 50,78 35,90" />
            </ClipPath>
          </Defs>
          <G clipPath={`url(#${id})`}>
            {stripes.map((color, i) => (
              <Rect
                key={i}
                x={35 + i * w}
                y={10}
                width={w + 0.5}
                height={80}
                fill={paint(color)}
              />
            ))}
          </G>
        </G>
      );
      art = (
        <>
          {tail(-13, 'cinta-a')}
          {tail(13, 'cinta-b')}
          <Rect
            x={32}
            y={6}
            width={36}
            height={8}
            rx={4}
            fill={paint(PanueloColors.metal.oro)}
          />
        </>
      );
      break;
    }
    case 'pulsera': {
      const threads = look.colors.length > 0 ? look.colors : ['#ffffff'];
      // El aro, y encima un punteado por cada hilo: de lejos, el trenzado.
      const dash = 9;
      art = (
        <>
          <Ellipse
            cx={50}
            cy={44}
            rx={36}
            ry={27}
            fill="none"
            stroke={paint(threads[0])}
            strokeWidth={12}
          />
          {silhouette
            ? null
            : threads
                .slice(1)
                .map((color, i) => (
                  <Ellipse
                    key={i}
                    cx={50}
                    cy={44}
                    rx={36}
                    ry={27}
                    fill="none"
                    stroke={color}
                    strokeWidth={12}
                    strokeDasharray={`${dash} ${dash * (threads.length - 1)}`}
                    strokeDashoffset={-dash * (i + 1)}
                  />
                ))}
          <Path
            d="M50 71 L40 92 M50 71 L58 94"
            stroke={paint(threads[threads.length - 1])}
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
          />
          <Circle cx={50} cy={71} r={6} fill={paint(threads[0])} />
        </>
      );
      break;
    }
    case 'llavero': {
      const cork = look.cork ?? PanueloColors.llavero.cork;
      const cord = look.cord ?? PanueloColors.llavero.cord;
      art = (
        <>
          <Circle
            cx={50}
            cy={10}
            r={6}
            fill="none"
            stroke={paint(metalColor('plata'))}
            strokeWidth={2}
          />
          <Path
            d="M47 16 L48 24 M53 16 L52 24 M48 28 Q42 34 49 38 M52 28 Q58 34 51 38"
            stroke={paint(cord)}
            strokeWidth={3}
            strokeLinecap="round"
            fill="none"
          />
          <Rect
            x={46.5}
            y={23}
            width={7}
            height={6}
            rx={1.5}
            fill={paint(metalColor('plata'))}
          />
          <Ellipse cx={50} cy={66} rx={15} ry={33} fill={paint(cork)} />
          {silhouette ? null : (
            <Ellipse
              cx={50}
              cy={39}
              rx={2.6}
              ry={1.8}
              fill={PanueloColors.llavero.hole}
            />
          )}
        </>
      );
      break;
    }
    case 'medalla': {
      const stripes = look.ribbon.length > 0 ? look.ribbon : ['#ffffff'];
      const w = 30 / stripes.length;
      const tone = metalColor(look.metal);
      art = (
        <>
          <Defs>
            <ClipPath id="medalla-cinta">
              <Polygon points="35,6 65,6 65,34 50,44 35,34" />
            </ClipPath>
          </Defs>
          <G clipPath="url(#medalla-cinta)">
            {stripes.map((color, i) => (
              <Rect
                key={i}
                x={35 + i * w}
                y={6}
                width={w + 0.5}
                height={40}
                fill={paint(color)}
              />
            ))}
          </G>
          <Rect
            x={32}
            y={3}
            width={36}
            height={7}
            rx={3.5}
            fill={paint(tone)}
          />
          <Circle cx={50} cy={68} r={26} fill={paint(tone)} />
          {silhouette ? null : (
            <Circle
              cx={50}
              cy={68}
              r={21}
              fill="none"
              stroke="#ffffff"
              strokeOpacity={0.45}
              strokeWidth={1.5}
            />
          )}
          {!look.logo && !silhouette
            ? glyphAt(look.glyph ?? 'star', 50, 68, 26, '#ffffff')
            : null}
        </>
      );
      break;
    }
  }

  // Una pieza de verdad trae su foto: va encima del dibujo, que se queda de
  // fondo mientras carga (y si no hay red).
  const photo = silhouette ? null : photoFrame(look, size);

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {art}
      </Svg>
      {photo ? (
        <View style={[styles.photo, photo.frame]}>
          <Image
            source={{ uri: photo.uri }}
            style={photo.image}
            contentFit="cover"
          />
        </View>
      ) : look.kind === 'medalla' ? (
        logoOverlay(0.3, 0.68)
      ) : (
        logoOverlay(0.5)
      )}
    </View>
  );
}

/**
 * Dónde va la foto de una pieza de verdad sobre su dibujo. La cara de una
 * chapa lleva el dibujo hasta el 86 % del radio (el resto dobla hacia el
 * canto), así que se amplía y se recorta en círculo; la de un pin ocupa la
 * caja de su forma; el troncho trae su miniatura entera.
 */
function photoFrame(look: PanueloLook, size: number) {
  if (look.kind === 'chapa' && look.image) {
    const d = size * 0.92;
    const inner = d / 0.86;
    return {
      uri: look.image,
      frame: {
        left: (size - d) / 2,
        top: (size - d) / 2,
        width: d,
        height: d,
        borderRadius: d / 2,
      },
      image: {
        width: inner,
        height: inner,
        marginLeft: (d - inner) / 2,
        marginTop: (d - inner) / 2,
      },
    };
  }
  if (look.kind === 'pin' && look.image) {
    const d = size * 0.84;
    return {
      uri: look.image,
      frame: { left: size * 0.08, top: size * 0.08, width: d, height: d },
      image: { width: d, height: d },
    };
  }
  if (look.kind === 'llavero' && look.image) {
    // La cara grabada (óvalo con fondo transparente, 0,39 de ancho por alto)
    // encima del corcho del dibujo.
    const h = size * 0.6;
    const w = h * 0.39;
    return {
      uri: look.image,
      frame: {
        left: (size - w) / 2,
        top: size * 0.66 - h / 2,
        width: w,
        height: h,
      },
      image: { width: w, height: h },
    };
  }
  if (look.kind === 'troncho' && look.image) {
    return {
      uri: look.image,
      frame: { left: 0, top: 0, width: size, height: size },
      image: { width: size, height: size },
    };
  }
  return null;
}

const styles = StyleSheet.create({
  photo: {
    position: 'absolute',
    overflow: 'hidden',
  },
  logo: {
    position: 'absolute',
  },
});
