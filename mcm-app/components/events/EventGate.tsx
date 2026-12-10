// components/events/EventGate.tsx
//
// La puerta de un evento restringido a los inscritos (PLAN_EVENTOS_RESTRINGIDOS
// §2.6, archivado). Envuelve el hub y CADA subpantalla del evento en las dos
// pilas (`withEventGate` en `app/screens/eventStackScreens.tsx`), así que ni
// un enlace ni una notificación se la saltan.
//
//   · Sin regla, abierto, admin o concedido → la pantalla de siempre.
//   · Comprobando → esqueleto (la pantalla real no se monta ni pide nada).
//   · Modo aviso → el mensaje que toca y su acción.
//   · Modo invisible → una pantalla neutra que no dice que el evento existe.
//
// Territorio Evento (design.md §2): estructura institucional con el
// `tintColor` del evento. Solo piezas aprobadas (§7).

import React, { useContext, useEffect } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import ListSkeleton from '@/components/ListSkeleton';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import EmptyState from '@/components/ui/EmptyState';
import ScreenHero from '@/components/ui/ScreenHero';
import { putChooseHandoff } from '@/components/comunica/acceso/handoff';
import { getEvent, type EventConfig } from '@/constants/events';
import { themeColors } from '@/constants/colors';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { useActiveMeta } from '@/contexts/ActiveEventContext';
import { useToast } from '@/contexts/AppToastContext';
import {
  useEventAccess,
  useEventAccessContext,
} from '@/contexts/EventAccessContext';
import { EventIdContext } from '@/hooks/useCurrentEvent';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useTabBarPaddingBottom } from '@/hooks/useTabBarClearance';
import { signOut } from '@/services/comunica/session';
import { confirmAsync } from '@/utils/confirmDialog';
import { paintHeroSvg } from '@/utils/eventHeroSvg';
import { setPendingEventReturnTo } from '@/utils/eventReturnTo';
import { VISITAPAPA_BASE } from '@/utils/eventRoutes';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';

/** Los textos de la puerta (neutros de género, tuteo, sin «error»). */
export const GATE_COPY = {
  needsComunica: {
    title: 'Inicia sesión en Comunica para ver este evento',
    body: 'Este evento es solo para quienes están inscritos. Entra con el correo con el que hiciste la inscripción.',
    hiddenEmail:
      'Entraste en la app con Apple ocultando tu correo, así que no podemos reconocerte solos. Entra con el correo de tu inscripción.',
    action: 'Entrar en Comunica',
  },
  choose: {
    title: 'Elige quién eres',
    body: 'Tu correo tiene varias fichas en Comunica. Elige con cuál te inscribiste.',
    action: 'Elegir',
  },
  notEnrolled: {
    title: 'No te encontramos entre los inscritos',
    body: (name: string | null) =>
      `${name ? `Has entrado en Comunica como ${name}` : 'Has entrado en Comunica'} y no vemos una inscripción en este evento. Si te inscribiste con otra ficha o con otro correo, entra con ella.`,
    action: 'Comprobar otra vez',
    other: 'Entrar con otra ficha',
  },
  unavailable: {
    title: 'No podemos comprobarlo ahora',
    body: 'Inténtalo en un momento.',
    action: 'Reintentar',
  },
  hidden: {
    title: 'Este contenido no está disponible',
    action: 'Volver al inicio',
  },
  admin: 'Restringido: lo ves por ser admin',
} as const;

/** Una vez por evento y arranque: el aviso de admin no se repite en cada pantalla. */
const adminNoticeShown = new Set<string>();

export default function EventGate({
  eventId,
  children,
}: {
  eventId?: string;
  children: React.ReactElement;
}) {
  const { activeEventId, events } = useActiveMeta();
  const contextEventId = useContext(EventIdContext);
  const base = getEvent(eventId ?? contextEventId ?? activeEventId);
  const event = events.find((e) => e.id === base.id) ?? base;
  const access = useEventAccess(event.id);
  const { toast } = useToast();

  useEffect(() => {
    if (!access.adminBypass || adminNoticeShown.has(event.id)) return;
    adminNoticeShown.add(event.id);
    toast.show({ label: GATE_COPY.admin });
  }, [access.adminBypass, event.id, toast]);

  if (access.state === 'open' || access.state === 'granted') return children;
  return <GateScreen event={event} />;
}

function GateScreen({ event }: { event: EventConfig }) {
  const isDark = useColorScheme() === 'dark';
  const theme = themeColors(isDark);
  const access = useEventAccess(event.id);
  const { recheck, choose, hiddenEmail, personName } = useEventAccessContext();
  const pathname = usePathname();
  const bottom = useTabBarPaddingBottom(spacing.xl);
  const tint = event.tintColor;
  const returnTo = `${pathname}?eventId=${encodeURIComponent(event.id)}`;
  // El hub en la pestaña del evento es la raíz: sin cabecera, hay que dejar
  // sitio a la zona segura de arriba.
  const edges = pathname === VISITAPAPA_BASE ? (['top'] as const) : [];

  if (access.state === 'checking') {
    return <ListSkeleton isDark={isDark} rows={6} label="Comprobando" />;
  }

  const goHome = () => router.navigate('/' as never);

  const openComunica = () => {
    setPendingEventReturnTo(returnTo);
    router.navigate({ pathname: '/comunica', params: { returnTo } } as never);
  };

  const openChoose = () => {
    if (!choose) return openComunica();
    setPendingEventReturnTo(returnTo);
    const k = putChooseHandoff({
      body: { idToken: choose.idToken },
      choices: choose.choices,
    });
    router.navigate({
      pathname: '/comunica/acceso-elegir',
      params: { k },
    } as never);
  };

  const otherProfile = async () => {
    const ok = await confirmAsync({
      title: '¿Entrar con otra ficha?',
      message:
        'Saldrás de Comunica en este móvil y podrás entrar con la ficha de tu inscripción.',
      confirmLabel: 'Salir y entrar',
    });
    if (!ok) return;
    try {
      await signOut();
    } catch (e) {
      logger.warn('[eventAccess] no se ha podido salir de Comunica', e);
    }
    openComunica();
  };

  let title: string;
  let body: string | undefined;
  let action: { label: string; onPress: () => void } | null = null;
  let secondary: { label: string; onPress: () => void } | null = null;
  let icon: 'lock' | 'cloud-off' | 'person-search' | 'visibility-off' = 'lock';

  const strict = access.rule?.mode === 'strict';
  if (strict) {
    // Modo invisible: no se explica nada, ni que el evento existe.
    title = GATE_COPY.hidden.title;
    action = { label: GATE_COPY.hidden.action, onPress: goHome };
    icon = 'visibility-off';
  } else if (access.state === 'needs-comunica' && choose) {
    title = GATE_COPY.choose.title;
    body = GATE_COPY.choose.body;
    action = { label: GATE_COPY.choose.action, onPress: openChoose };
    icon = 'person-search';
  } else if (access.state === 'needs-comunica') {
    title = GATE_COPY.needsComunica.title;
    body = hiddenEmail
      ? `${GATE_COPY.needsComunica.body} ${GATE_COPY.needsComunica.hiddenEmail}`
      : GATE_COPY.needsComunica.body;
    action = { label: GATE_COPY.needsComunica.action, onPress: openComunica };
  } else if (access.state === 'not-enrolled') {
    title = GATE_COPY.notEnrolled.title;
    body = GATE_COPY.notEnrolled.body(personName);
    if (access.rule?.message) body = `${body}\n\n${access.rule.message}`;
    action = {
      label: GATE_COPY.notEnrolled.action,
      onPress: () => {
        h.tap();
        recheck();
      },
    };
    secondary = {
      label: GATE_COPY.notEnrolled.other,
      onPress: () => void otherProfile(),
    };
    icon = 'person-search';
  } else {
    title = GATE_COPY.unavailable.title;
    body = GATE_COPY.unavailable.body;
    action = {
      label: GATE_COPY.unavailable.action,
      onPress: () => {
        h.tap();
        recheck();
      },
    };
    icon = 'cloud-off';
  }

  return (
    <SafeAreaView
      edges={edges}
      style={[styles.root, { backgroundColor: theme.background }]}
    >
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: bottom }]}
      >
        {!strict && (
          <ScreenHero
            title={event.title}
            accentColor={tint}
            left={<EventMark event={event} color={tint} />}
          />
        )}
        <EmptyState
          icon={icon}
          title={title}
          subtitle={body}
          accentColor={strict ? undefined : tint}
        />
        <View style={styles.actions}>
          {action && (
            <AppPrimaryButton
              label={action.label}
              onPress={action.onPress}
              color={strict ? undefined : tint}
            />
          )}
          {secondary && (
            <PressableFeedback
              onPress={secondary.onPress}
              accessibilityRole="button"
              style={styles.secondary}
            >
              <Text style={[styles.secondaryText, { color: theme.link }]}>
                {secondary.label}
              </Text>
            </PressableFeedback>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const MARK = 44;

/** El logo del evento, si tiene (imagen subida o SVG); si no, nada. */
function EventMark({ event, color }: { event: EventConfig; color: string }) {
  if (event.heroImage) {
    return (
      <Image
        source={event.heroImage}
        style={styles.mark}
        resizeMode="contain"
        accessibilityElementsHidden
      />
    );
  }
  if (event.heroSvg) {
    return (
      <SvgXml
        xml={paintHeroSvg(event.heroSvg, color)}
        width={MARK}
        height={MARK}
        accessibilityElementsHidden
      />
    );
  }
  return null;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
  actions: { gap: spacing.sm, paddingHorizontal: spacing.md },
  secondary: { alignSelf: 'center', paddingVertical: spacing.sm },
  secondaryText: { ...typography.body, fontWeight: '600' },
  mark: { width: MARK, height: MARK },
});
