// «Mis acompañados» (BACKLOG §Q, 10/12/2026): quien acompaña elige, de los
// monitores de su alcance, los que lleva, y de cada uno ve de un vistazo lo que
// hay que mirar (racha de faltas, lista sin pasar) o el resumen del trimestre.
// La lista la configura solo el acompañante; coordinación no la ve.

import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import BottomSheet, { SheetScrollView } from '@/components/BottomSheet';
import EmptyState from '@/components/ui/EmptyState';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import type { TeamMember } from '@/services/comunica/contract';
import {
  saveAccompanied,
  useAccompanied,
  useCoordination,
  useMonitorDetail,
} from '@/hooks/comunica/coordination';
import { madridDay } from '@/utils/comunica/madrid';
import { memberLine } from '@/utils/comunica/monitorsRoll';
import { accompaniedLine } from '@/utils/comunica/trimester';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import AreaScreen from '../comun/AreaScreen';
import AreaState from '../comun/AreaState';
import CheckListField from '../comun/form/CheckListField';
import NavRow from '../comun/NavRow';
import PersonRow from '../comun/PersonRow';
import Section from '../comun/Section';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { memberAsPerson } from '../pasar-lista/RollRow';

export const FORBIDDEN_ACCOMPANIED = {
  title:
    'Esta pantalla es de quien acompaña a monitores. Si crees que deberías verla, avisa a la oficina técnica.',
};

export default function AccompaniedScreen() {
  const q = useAccompanied();
  const team = useCoordination();
  return (
    <>
      <Stack.Screen options={{ title: 'Mis acompañados' }} />
      <AreaState query={q} skeleton="list" forbidden={FORBIDDEN_ACCOMPANIED}>
        {(data) => (
          <Accompanied
            ids={data.monitorIds}
            team={team.data?.team ?? []}
            refetch={() => Promise.all([q.refetch(), team.refetch()])}
          />
        )}
      </AreaState>
    </>
  );
}

function Accompanied({
  ids,
  team,
  refetch,
}: {
  ids: string[];
  team: TeamMember[];
  refetch: () => Promise<unknown>;
}) {
  const t = useComunicaTheme();
  const [editing, setEditing] = useState(false);
  const mine = useMemo(() => {
    const byId = new Map(team.map((m) => [m.id, m]));
    return ids.map((id) => byId.get(id)).filter((m): m is TeamMember => !!m);
  }, [ids, team]);

  return (
    <AreaScreen onRefresh={refetch}>
      <Text style={[styles.subtitle, { color: t.textSecondary }]}>
        Los monitores que acompañas. Solo tú ves esta lista.
      </Text>

      {mine.length === 0 ? (
        <EmptyState
          icon="groups"
          title="Todavía no has elegido a quién acompañas."
          titleColor={t.text}
          compact
        />
      ) : (
        <Section>
          {mine.map((m) => (
            <AccompaniedRow key={m.id} member={m} />
          ))}
        </Section>
      )}

      <Section>
        <NavRow
          icon="person.badge.plus"
          title={
            mine.length === 0
              ? 'Elegir a quién acompaño'
              : 'Cambiar a quién acompaño'
          }
          subtitle={`${team.length} monitores en tu alcance`}
          onPress={() => setEditing(true)}
        />
      </Section>

      <EditSheet
        visible={editing}
        team={team}
        initial={ids}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          void refetch();
        }}
      />
    </AreaScreen>
  );
}

function AccompaniedRow({ member }: { member: TeamMember }) {
  const t = useComunicaTheme();
  const router = useRouter();
  const detail = useMonitorDetail(member.id);
  const line = detail.data
    ? accompaniedLine(detail.data, madridDay(new Date()))
    : null;
  return (
    <PersonRow
      person={memberAsPerson(member)}
      subtitle={memberLine(member)}
      marksLabel=""
      onPress={() =>
        router.push({
          pathname: '/comunica/coordinacion/monitor/[id]',
          params: { id: member.id, desde: 'acompanados' },
        })
      }
      accessibilityHint="Abre su ficha"
      below={
        line ? (
          <Text
            style={[
              styles.small,
              { color: line.alert ? t.chip('warning').text : t.textSecondary },
            ]}
          >
            {line.text}
          </Text>
        ) : undefined
      }
      right={<IconSymbol name="chevron.right" size={16} color={t.textMuted} />}
    />
  );
}

function EditSheet({
  visible,
  team,
  initial,
  onClose,
  onSaved,
}: {
  visible: boolean;
  team: TeamMember[];
  initial: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useComunicaTheme();
  const { height: windowHeight } = useWindowDimensions();
  const [value, setValue] = useState<string[]>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastInitial, setLastInitial] = useState(initial);
  if (lastInitial !== initial) {
    setLastInitial(initial);
    setValue(initial);
  }
  const options = team
    .filter((m) => !m.unassigned || m.unassigned.kind === 'support')
    .map((m) => ({
      value: m.id,
      label: `${m.firstName} ${m.lastName} · ${memberLine(m)}`,
    }));
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await saveAccompanied(value);
      onSaved();
    } catch {
      setError(
        'No se ha podido guardar. Revisa la conexión y prueba otra vez.',
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} title="A quién acompaño">
      {/* La lista se desplaza con un tope de alto y «Guardar» queda fuera,
          siempre a la vista: con la altura `auto` de la hoja, una lista sin
          tope crece más que la pantalla y en iOS rebota sin llegar al final. */}
      <SheetScrollView
        style={{ maxHeight: windowHeight * 0.6 }}
        keyboardShouldPersistTaps="handled"
      >
        <CheckListField
          label="Monitores de tu alcance"
          options={options}
          value={value}
          onChange={setValue}
        />
      </SheetScrollView>
      <View style={styles.sheet}>
        {error ? (
          <Text
            style={[styles.small, { color: t.chip('warning').text }]}
            accessibilityRole="alert"
          >
            {error}
          </Text>
        ) : null}
        <AreaPrimaryButton
          label="Guardar"
          onPress={() => void save()}
          loading={saving}
          disabled={saving}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  subtitle: { ...typography.subhead },
  small: { ...typography.caption },
  sheet: { gap: 12, paddingTop: 12, paddingBottom: 8 },
});
