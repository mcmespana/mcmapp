// Las tres hojas de repartir el acompañamiento (solo acompañamiento):
//
//   · `AssignMonitorsSheet`: a quién acompaña una persona.
//   · `AssignCompanionSheet`: quién acompaña a un monitor.
//   · `AppointSheet`: nombrar a otra persona acompañante (crea su relación en
//     el CRM), con confirmación: abre las notas de acompañamiento de otros.
//
// En las tres la lista se desplaza con un tope de alto y el buscador y
// «Guardar» quedan fuera, siempre a la vista: con la altura `auto` de la hoja,
// una lista sin tope crece más que la pantalla y en iOS no llega al final.

import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import BottomSheet, { SheetScrollView } from '@/components/BottomSheet';
import EmptyState from '@/components/ui/EmptyState';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { useToast } from '@/contexts/AppToastContext';
import type {
  AccompanimentOverview,
  Companion,
  CompanionPerson,
  TeamMember,
} from '@/services/comunica/contract';
import {
  useAccompanimentWrites,
  useCompanionCandidates,
} from '@/hooks/comunica/coordination';
import {
  accompaniedCount,
  assignmentDiff,
  canBeAccompanied,
  candidateLine,
  companionsOf,
  fullName,
  matchesQuery,
} from '@/utils/comunica/accompaniment';
import { memberLine } from '@/utils/comunica/monitorsRoll';
import { uuidV4 } from '@/utils/comunica/uuid';
import { h } from '@/utils/haptics';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import AreaState from '../comun/AreaState';
import { confirmAction } from '../comun/confirm';
import FilterChips from '../comun/FilterChips';
import CheckListField from '../comun/form/CheckListField';
import PersonRow from '../comun/PersonRow';
import SearchField from '../comun/SearchField';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { memberAsPerson } from '../pasar-lista/RollRow';

const SAVE_ERROR =
  'No se ha podido guardar. Revisa la conexión y prueba otra vez.';

/** La lista con su tope y, debajo, el error y «Guardar». */
function PickSheet({
  visible,
  title,
  onClose,
  top,
  children,
  onSave,
  changed,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  top?: React.ReactNode;
  children: React.ReactNode;
  onSave: () => Promise<void>;
  changed: boolean;
}) {
  const t = useComunicaTheme();
  const { height } = useWindowDimensions();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSave();
      h.formSuccess();
      onClose();
    } catch {
      h.error();
      setError(SAVE_ERROR);
    } finally {
      setSaving(false);
    }
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      {top ? <View style={styles.top}>{top}</View> : null}
      <SheetScrollView
        style={{ maxHeight: height * 0.5 }}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </SheetScrollView>
      <View style={styles.actions}>
        {error ? (
          <Text
            style={[styles.small, { color: t.warningText }]}
            accessibilityRole="alert"
          >
            {error}
          </Text>
        ) : null}
        <AreaPrimaryButton
          label="Guardar"
          onPress={() => void save()}
          loading={saving}
          disabled={saving || !changed}
          haptic={false}
        />
      </View>
    </BottomSheet>
  );
}

/** El valor de una hoja: al abrirla, parte otra vez de lo guardado. */
function useSheetValue(visible: boolean, initial: string[]) {
  const [value, setValue] = useState(initial);
  const [before, setBefore] = useState(initial);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setValue(initial);
      setBefore(initial);
    }
  }
  return { value, setValue, before };
}

// ── A quién acompaña ────────────────────────────────────────────────────────

export function AssignMonitorsSheet({
  visible,
  companion,
  isViewer,
  overview,
  team,
  onClose,
}: {
  visible: boolean;
  companion: Companion;
  /** Es quien mira: «A quién acompañas». */
  isViewer: boolean;
  overview: AccompanimentOverview;
  team: TeamMember[];
  onClose: () => void;
}) {
  const t = useComunicaTheme();
  const { assign } = useAccompanimentWrites();
  const { value, setValue, before } = useSheetValue(
    visible,
    companion.monitorIds,
  );
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<'all' | 'free'>('all');

  const options = useMemo(
    () =>
      team
        // Nadie se acompaña a sí mismo; lo ya asignado sale siempre.
        .filter(
          (m) =>
            m.id !== companion.person.id &&
            (canBeAccompanied(m) || companion.monitorIds.includes(m.id)),
        )
        .map((m) => {
          const others = companionsOf(overview, m.id).filter(
            (c) => c.person.id !== companion.person.id,
          );
          return {
            value: m.id,
            label: fullName(m),
            hint: [
              memberLine(m),
              others.length > 0
                ? `con ${others.map((c) => c.person.firstName).join(' y ')}`
                : null,
            ]
              .filter(Boolean)
              .join(' · '),
            free: others.length === 0,
          };
        }),
    [team, companion, overview],
  );
  const free = options.filter((o) => o.free);
  const shown = (show === 'free' ? free : options).filter((o) =>
    matchesQuery(`${o.label} ${o.hint}`, query),
  );
  const diff = assignmentDiff(before, value);

  return (
    <PickSheet
      visible={visible}
      title={
        isViewer
          ? 'A quién acompañas'
          : `A quién acompaña ${companion.person.firstName}`
      }
      onClose={onClose}
      changed={diff.add.length + diff.remove.length > 0}
      onSave={() => assign(companion.person.id, diff.add, diff.remove)}
      top={
        <>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Buscar monitor o grupo…"
          />
          <FilterChips
            bare
            label="Filtrar monitores"
            chips={[
              { key: 'all', label: 'Todos', count: options.length },
              { key: 'free', label: 'Sin nadie más', count: free.length },
            ]}
            value={show}
            onChange={setShow}
          />
        </>
      }
    >
      {shown.length === 0 ? (
        <EmptyState
          title="Nadie con ese nombre o grupo."
          titleColor={t.text}
          compact
        />
      ) : (
        <CheckListField
          label={`Elegidos: ${value.length}`}
          options={shown}
          value={value}
          onChange={setValue}
        />
      )}
    </PickSheet>
  );
}

// ── Quién le acompaña ───────────────────────────────────────────────────────

export function AssignCompanionSheet({
  monitor,
  overview,
  onClose,
}: {
  /** `null`, cerrada. */
  monitor: Pick<TeamMember, 'id' | 'firstName'> | null;
  overview: AccompanimentOverview;
  onClose: () => void;
}) {
  const { assign } = useAccompanimentWrites();
  // Al cerrarse, el nombre sigue ahí mientras baja la hoja.
  const [last, setLast] = useState(monitor);
  if (monitor && monitor !== last) setLast(monitor);
  const id = last?.id ?? '';
  const { value, setValue, before } = useSheetValue(
    !!monitor,
    companionsOf(overview, monitor?.id ?? id).map((c) => c.person.id),
  );
  const diff = assignmentDiff(before, value);
  const save = async () => {
    for (const c of diff.add) await assign(c, [id], []);
    for (const c of diff.remove) await assign(c, [], [id]);
  };
  return (
    <PickSheet
      visible={!!monitor}
      title={`Quién acompaña a ${last?.firstName ?? ''}`}
      onClose={onClose}
      changed={diff.add.length + diff.remove.length > 0}
      onSave={save}
    >
      <CheckListField
        label="Acompañantes"
        options={overview.companions
          .filter((c) => c.person.id !== id)
          .map((c) => ({
            value: c.person.id,
            label: fullName(c.person),
            hint: accompaniedCount(c.monitorIds.length),
          }))}
        value={value}
        onChange={setValue}
      />
    </PickSheet>
  );
}

// ── Nombrar acompañante ─────────────────────────────────────────────────────

export function AppointSheet({
  visible,
  onClose,
  onAppointed,
}: {
  visible: boolean;
  onClose: () => void;
  onAppointed: (person: CompanionPerson) => void;
}) {
  const t = useComunicaTheme();
  const { toast } = useToast();
  const { height } = useWindowDimensions();
  const { appoint } = useAccompanimentWrites();
  const q = useCompanionCandidates(visible);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Un id por persona: reintentar tras un corte es la misma petición.
  const clientIds = useRef(new Map<string, string>());

  const choose = async (p: CompanionPerson) => {
    if (busy) return;
    const ok = await confirmAction(
      `¿Nombrar acompañante a ${fullName(p)}?`,
      'Verá a todos los monitores de la delegación y podrá leer las notas de acompañamiento. Se apunta en el CRM desde hoy.',
      'Nombrar',
    );
    if (!ok) return;
    const clientId = clientIds.current.get(p.id) ?? uuidV4();
    clientIds.current.set(p.id, clientId);
    setBusy(p.id);
    setError(null);
    try {
      const person = await appoint(p.id, clientId);
      h.formSuccess();
      toast.show({
        variant: 'success',
        label: `${person.firstName} ya es acompañante`,
      });
      setQuery('');
      onAppointed(person);
    } catch {
      h.error();
      setError(
        'No se ha podido confirmar. Revisa la conexión y prueba otra vez: no se nombra dos veces.',
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Nombrar acompañante"
    >
      <View style={styles.top}>
        <Text style={[styles.small, { color: t.textSecondary }]}>
          Monitores, coordinación y gente de los grupos, con 18 años o más.
          Después eliges a quién acompaña.
        </Text>
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Buscar por nombre…"
        />
        {error ? (
          <Text
            style={[styles.small, { color: t.warningText }]}
            accessibilityRole="alert"
          >
            {error}
          </Text>
        ) : null}
      </View>
      <SheetScrollView
        style={{ maxHeight: height * 0.55 }}
        keyboardShouldPersistTaps="handled"
      >
        <AreaState query={q} skeleton="list">
          {(data) => {
            const shown = data.candidates.filter((c) =>
              matchesQuery(fullName(c.person), query),
            );
            return shown.length === 0 ? (
              <EmptyState
                title="Nadie con ese nombre."
                subtitle="Si falta alguien, mira en el CRM que tenga fecha de nacimiento y una relación en vigor con la delegación."
                titleColor={t.text}
                subtitleColor={t.textSecondary}
                compact
              />
            ) : (
              shown.map((c) => (
                <PersonRow
                  key={c.person.id}
                  person={memberAsPerson(c.person)}
                  subtitle={
                    busy === c.person.id ? 'Nombrando…' : candidateLine(c)
                  }
                  disabled={!!busy}
                  onPress={() => void choose(c.person)}
                  accessibilityHint="Pide confirmación antes de nombrar"
                  right={
                    <IconSymbol
                      name="person.badge.plus"
                      size={20}
                      color={t.accentText}
                    />
                  }
                />
              ))
            );
          }}
        </AreaState>
      </SheetScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  small: { ...typography.caption },
  top: { gap: 8, paddingBottom: 8 },
  actions: { gap: 12, paddingTop: 12, paddingBottom: 8 },
});
