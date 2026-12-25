// Lo primero de quien acompaña: el botón «Nuevo acompañamiento» y, debajo, lo
// que tiene programado por orden de día (lo que falta por apuntar, arriba). Lo
// llevan «Mis acompañados» y la portada.

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import typography from '@/constants/typography';
import type {
  AccompanimentPlan,
  TeamMember,
} from '@/services/comunica/contract';
import { fullName } from '@/utils/comunica/accompaniment';
import { h } from '@/utils/haptics';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import Section from '../comun/Section';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import MomentSheet, { type MomentRequest } from './MomentSheet';
import PlanRow from './PlanRow';

/** Cuántos programados se ven antes de «Ver todos». */
const PREVIEW = 4;

export default function NewAccompaniment({
  team,
  mineIds,
  plans,
}: {
  team: readonly TeamMember[];
  mineIds: readonly string[];
  /** Los de quien mira, por día. */
  plans: readonly AccompanimentPlan[];
}) {
  const t = useComunicaTheme();
  const [request, setRequest] = useState<MomentRequest | null>(null);
  const [showAll, setShowAll] = useState(false);
  const known = plans.flatMap((plan) => {
    const m = team.find((x) => x.id === plan.monitorId);
    return m ? [{ plan, m }] : [];
  });
  const shown = showAll ? known : known.slice(0, PREVIEW);
  return (
    <View style={styles.wrap}>
      <AreaPrimaryButton
        icon="square.and.pencil"
        label="Nuevo acompañamiento"
        onPress={() => setRequest({})}
      />
      {known.length > 0 ? (
        <View>
          <Section title={`Programados · ${known.length}`}>
            {shown.map(({ plan, m }) => (
              <PlanRow
                key={plan.id}
                plan={plan}
                name={fullName(m)}
                onPress={() => {
                  h.tap();
                  setRequest({ monitor: m, plan });
                }}
              />
            ))}
          </Section>
          {known.length > PREVIEW ? (
            <PressableFeedback
              onPress={() => {
                h.toggle();
                setShowAll((s) => !s);
              }}
              accessibilityRole="button"
              accessibilityState={{ expanded: showAll }}
              style={styles.more}
            >
              <Text style={[styles.link, { color: t.accentText }]}>
                {showAll ? 'Ver menos' : `Ver los ${known.length}`}
              </Text>
            </PressableFeedback>
          ) : null}
        </View>
      ) : null}
      <MomentSheet
        request={request}
        team={team}
        mineIds={mineIds}
        onClose={() => setRequest(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 24 },
  more: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  link: { ...typography.button },
});
