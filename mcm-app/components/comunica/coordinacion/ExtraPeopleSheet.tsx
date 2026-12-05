// components/comunica/coordinacion/ExtraPeopleSheet.tsx
//
// «Añadir a alguien del equipo» (Preparar la sesión → «Y también a»): el
// equipo de coordinación con un buscador, para mandar la sesión entera a quien
// no la recibe por sus grupos. Primero quien no lleva grupo de Pasar Lista
// (Apoyo, sin grupo, otros grupos), que es a quien suele hacer falta; luego
// el resto, por etapa. Tocar añade o quita al momento (se ve detrás, en el
// formulario); «Listo» cierra.

import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet, { SheetScrollView } from '@/components/BottomSheet';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { PLAN_EXTRA_MAX, type TeamMember } from '@/services/comunica/contract';
import { useCoordination } from '@/hooks/comunica/coordination';
import { h } from '@/utils/haptics';
import { memberLine } from '@/utils/comunica/monitorsRoll';
import type { ExtraPerson } from '@/utils/comunica/sessionPlanDraft';
import { searchTeam, teamSections } from '@/utils/comunica/team';
import AreaState from '../comun/AreaState';
import PersonRow from '../comun/PersonRow';
import { memberAsPerson } from '../pasar-lista/RollRow';
import SearchField from '../comun/SearchField';
import Section from '../comun/Section';
import { useComunicaTheme } from '../comun/useComunicaTheme';

export const asExtra = (m: TeamMember): ExtraPerson => ({
  id: m.id,
  firstName: m.firstName,
  lastName: m.lastName,
  detail: memberLine(m),
});

export default function ExtraPeopleSheet({
  visible,
  onClose,
  selected,
  onToggle,
  meId,
}: {
  visible: boolean;
  onClose: () => void;
  selected: readonly ExtraPerson[];
  onToggle: (p: ExtraPerson) => void;
  /** Quien prepara la sesión: no sale aquí, tiene su «A mí también». */
  meId: string | null;
}) {
  const t = useComunicaTheme();
  const q = useCoordination(visible);
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Añadir a la sesión"
      headerRight={
        <PressableFeedback
          onPress={onClose}
          accessibilityRole="button"
          style={styles.done}
        >
          <Text style={[styles.doneText, { color: t.accentText }]}>Listo</Text>
        </PressableFeedback>
      }
    >
      <AreaState query={q} skeleton="list">
        {(data) => (
          <Picker
            team={data.team.filter((m) => m.id !== meId)}
            selected={selected}
            onToggle={onToggle}
          />
        )}
      </AreaState>
    </BottomSheet>
  );
}

function Picker({
  team,
  selected,
  onToggle,
}: {
  team: TeamMember[];
  selected: readonly ExtraPerson[];
  onToggle: (p: ExtraPerson) => void;
}) {
  const t = useComunicaTheme();
  const [query, setQuery] = useState('');
  const view = useMemo(
    () => teamSections(searchTeam(team, query)),
    [team, query],
  );
  const chosen = new Set(selected.map((x) => x.id));
  const full = selected.length >= PLAN_EXTRA_MAX;
  // Quien no lleva grupo de Pasar Lista, primero: es a quien suele hacer falta.
  const blocks = [
    { key: 'support', label: 'Apoyo', members: view.support },
    { key: 'none', label: 'Sin grupo', members: view.unassigned },
    { key: 'outside', label: 'De otros grupos', members: view.outside },
    ...view.sections.map((s) => ({
      key: s.stage ?? 'rest',
      label: s.label,
      members: s.members,
    })),
  ].filter((b) => b.members.length);

  return (
    <SheetScrollView
      contentContainerStyle={styles.body}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.intro, { color: t.textSecondary }]}>
        Les llega la sesión entera, con todas las partes, aunque no lleven
        ninguno de esos grupos.
      </Text>
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder="Buscar por nombre o grupo…"
      />
      {blocks.length === 0 ? (
        <Text style={[styles.intro, { color: t.textSecondary }]}>
          {query.trim()
            ? 'Nadie con ese nombre en tu equipo.'
            : 'No hay nadie más en tu equipo.'}
        </Text>
      ) : null}
      {blocks.map((b) => (
        <Section key={b.key} title={b.label}>
          {b.members.map((m) => {
            const on = chosen.has(m.id);
            const off = !on && full;
            return (
              <PersonRow
                key={m.id}
                person={memberAsPerson(m)}
                subtitle={memberLine(m)}
                stateLabel={on ? 'Añadido' : undefined}
                disabled={off}
                accessibilityHint={
                  off
                    ? `Como mucho ${PLAN_EXTRA_MAX} personas sueltas.`
                    : on
                      ? 'Toca para quitarlo'
                      : 'Toca para añadirlo'
                }
                onPress={() => {
                  if (off) return;
                  if (on) h.remove();
                  else h.add();
                  onToggle(asExtra(m));
                }}
                right={
                  <IconSymbol
                    name={on ? 'checkmark.circle.fill' : 'circle'}
                    size={24}
                    color={on ? t.accentText : t.textMuted}
                  />
                }
              />
            );
          })}
        </Section>
      ))}
      <View style={styles.end} />
    </SheetScrollView>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 16 },
  intro: { ...typography.body },
  done: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  doneText: { ...typography.button },
  end: { height: 16 },
});
