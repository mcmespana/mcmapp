// components/comunica/coordinacion/MonitorScreen.tsx
//
// La FICHA DEL MONITOR (plan 06, regla 12; `single_stic_pasar_lista_monitor.php`).
// Sin familia y sin salud. El orden depende de a qué se viene:
//
//   · Quien COORDINA: quién es (y si le falta algo OBLIGATORIO), cómo
//     contactarle, este trimestre, cómo va el curso (tres pistas que NO se
//     promedian: sábados, reuniones y las listas de sus grupos), sus grupos,
//     los seguimientos, por dónde ha pasado y el papeleo, plegado.
//   · Quien ACOMPAÑA (23/12/2026) viene a hablar con esa persona: el
//     contacto, los momentos de acompañamiento y sus notas, cómo le va en su
//     tarea y, lo último, el papeleo. Lo que le falta no se avisa arriba.
//
// Anterior/siguiente: sobre «Tu equipo», los de un grupo (`desde=grupo:<id>`)
// o los de una lista de acompañamiento (`acompanados`, `acompanante:<id>`).

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import {
  ACCOMPANIMENT_GOAL,
  type Mark,
  type MonitorDetail,
  type Phone,
  type Square,
  type TeamMember,
} from '@/services/comunica/contract';
import {
  coordinationOutboxKeys,
  useAccompaniment,
  useAccompanimentPlans,
  useCoordination,
  useMonitorDetail,
} from '@/hooks/comunica/coordination';
import { useGroupDetail } from '@/hooks/comunica/useGrupos';
import { useMe } from '@/hooks/comunica/useMe';
import { useOutbox } from '@/hooks/comunica/useOutbox';
import { useToast } from '@/contexts/AppToastContext';
import { h } from '@/utils/haptics';
import {
  complianceFlag,
  complianceNote,
  groupMeta,
  identityLine,
  LIST_SQUARE_LABEL,
  meetingsTrack,
  missingRequirements,
  ROLL_CALL_FOOTNOTE,
  rollCallTrack,
  squareLine,
  trainingSummary,
  weeklyTrack,
  withNames,
  type TrackView,
} from '@/utils/comunica/monitorDetail';
import { coordinationAccess } from '@/utils/comunica/scope';
import { shortDate } from '@/utils/comunica/sessions';
import { neighborsOf, teamOrder } from '@/utils/comunica/team';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import AreaScreen from '../comun/AreaScreen';
import AreaState from '../comun/AreaState';
import PersonAvatar from '../comun/PersonAvatar';
import StatusChip from '../comun/StatusChip';
import UploadStatus from '../comun/UploadStatus';
import { MARK_FILL } from '../comun/theme';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import AssignSheet from '../grupos/AssignSheet';
import { FichaSection, Fold, openUrl, Pager } from '../grupos/FichaParts';
import { useGroups } from '@/hooks/comunica/usePasarLista';
import { AssignCompanionSheet } from './AssignSheets';
import FollowUps from './FollowUps';
import Moments from './Moments';
import MomentSheet, { type MomentRequest } from './MomentSheet';
import PlanRow from './PlanRow';
import { comunicaNow } from '@/services/comunica';
import {
  companionsOf,
  companionsText,
  membersOf,
} from '@/utils/comunica/accompaniment';
import { planStatus, plansWith } from '@/utils/comunica/accompanimentPlans';
import { longDay } from '@/utils/comunica/dates';
import { seasonOf } from '@/utils/comunica/followUps';
import { madridDay } from '@/utils/comunica/madrid';
import { trimesterSummary } from '@/utils/comunica/trimester';

export const FORBIDDEN_MONITOR = {
  title: 'Este monitor no está en los grupos de tu alcance.',
};

export default function MonitorScreen({
  monitorId,
  from,
  openPlan,
}: {
  monitorId: string;
  /**
   * `grupo:<id>`: anterior/siguiente sobre los de ese grupo; `acompanados`:
   * solo sobre los que acompaña quien mira; `acompanante:<id>`, esa persona.
   */
  from?: string;
  /** El aviso «¿Cómo fue el acompañamiento?»: abre ese programado. */
  openPlan?: string;
}) {
  const q = useMonitorDetail(monitorId);
  return (
    <>
      <Stack.Screen
        options={{
          title: q.data
            ? `${q.data.monitor.firstName} ${q.data.monitor.lastName.split(' ')[0]}`
            : 'Ficha',
        }}
      />
      <AreaState query={q} skeleton="cards" forbidden={FORBIDDEN_MONITOR}>
        {(data) => (
          <Ficha
            data={data}
            from={from}
            openPlan={openPlan}
            refetch={() => q.refetch()}
          />
        )}
      </AreaState>
    </>
  );
}

function Ficha({
  data,
  from,
  openPlan,
  refetch,
}: {
  data: MonitorDetail;
  from?: string;
  openPlan?: string;
  refetch: () => Promise<unknown>;
}) {
  const t = useComunicaTheme();
  const router = useRouter();
  const { me } = useMe();
  const access = coordinationAccess(me?.roles);
  const groups = useGroups();
  const [assigning, setAssigning] = useState(false);
  const m = data.monitor;
  // «Vincular» ya mandado: se dice cómo va, en vez de volver a ofrecerlo.
  const { get, outbox } = useOutbox();
  const linking = m.unassigned
    ? get(coordinationOutboxKeys.assign(m.unassigned.membershipId))
    : undefined;
  const missing = missingRequirements(data.paperwork.compliance);
  const neighbors = useNeighbors(m.id, from, me?.personId ?? '');
  const companion = access.accompaniment;

  const identity = (
    <View style={styles.identity}>
      <PersonAvatar person={m} size={72} tone="brand" />
      <View style={styles.identityText}>
        <Text
          style={[styles.name, { color: t.text }]}
          accessibilityRole="header"
        >
          {m.firstName} {m.lastName}
        </Text>
        <Text style={[styles.small, { color: t.textSecondary }]}>
          {identityLine(m)}
        </Text>
        {missing && !companion ? (
          <StatusChip label={missing} tone="warning" />
        ) : null}
      </View>
    </View>
  );

  const course = (
    <FichaSection title="Cómo va este curso">
      <View style={[styles.card, { backgroundColor: t.card }]}>
        <TrackRow title="Sábados" view={weeklyTrack(data.weekly)} />
        <TrackRow title="Reuniones" view={meetingsTrack(data.meetings)} />
        {data.rollCalls.map((rc) => {
          const tr = rollCallTrack(rc.squares);
          return (
            <ListsRow
              key={rc.group.id}
              title={`Listas del ${rc.group.code ?? 'grupo'}`}
              score={tr.score}
              foot={tr.foot}
              squares={rc.squares}
            />
          );
        })}
      </View>
      {data.rollCalls.length > 0 ? (
        <Text style={[styles.small, { color: t.textSecondary }]}>
          {ROLL_CALL_FOOTNOTE}
        </Text>
      ) : null}
    </FichaSection>
  );

  const itsGroups = (
    <FichaSection title="Sus grupos">
      <View style={[styles.card, { backgroundColor: t.card }]}>
        {data.groups.length === 0 ? (
          <View style={styles.row}>
            <Text style={[styles.body, { color: t.text }]}>
              Sin grupo asignado
            </Text>
            {linking ? (
              <UploadStatus
                state={linking.status}
                onRetry={() => void outbox?.retry(linking.key)}
              />
            ) : access.coordination && m.unassigned?.kind === 'none' ? (
              <PressableFeedback
                onPress={() => {
                  h.tap();
                  setAssigning(true);
                }}
                accessibilityRole="button"
                style={styles.tapTarget}
              >
                <Text style={[styles.link, { color: t.accentText }]}>
                  Vincular
                </Text>
              </PressableFeedback>
            ) : null}
          </View>
        ) : (
          data.groups.map((g) => {
            const leads = g.role === 'leads' && g.group.inRollCall;
            const body = (
              <>
                <Text style={[styles.body, { color: t.text }]}>
                  <Text style={styles.bold}>
                    {g.group.code ? `${g.group.code} ` : ''}
                  </Text>
                  {g.group.name}
                  <Text style={{ color: t.textSecondary }}>
                    {' · '}
                    {g.role === 'leads' ? 'lo lleva' : 'su grupo'}
                  </Text>
                </Text>
                <Text style={[styles.small, { color: t.textSecondary }]}>
                  {[
                    groupMeta(g),
                    g.colleagues.length
                      ? `Con ${withNames(g.colleagues.map((c) => c.name.split(' ')[0]))}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </>
            );
            return leads ? (
              <PressableFeedback
                key={g.group.id}
                onPress={() =>
                  router.push({
                    pathname: '/comunica/pasar-lista/[groupId]',
                    params: { groupId: g.group.id },
                  })
                }
                accessibilityRole="button"
                accessibilityHint="Abre su lista"
                style={styles.groupRow}
              >
                <View style={styles.flex}>{body}</View>
                <IconSymbol
                  name="chevron.right"
                  size={16}
                  color={t.textMuted}
                />
                <PressableFeedback.Highlight />
              </PressableFeedback>
            ) : (
              <View key={g.group.id} style={styles.groupRow}>
                <View style={styles.flex}>{body}</View>
              </View>
            );
          })
        )}
      </View>
    </FichaSection>
  );

  const history =
    data.history.length > 0 ? (
      <FichaSection title="Por dónde ha pasado">
        <View style={[styles.card, { backgroundColor: t.card }]}>
          {data.history.map((season) => (
            <View key={season.season} style={styles.row}>
              <Text style={[styles.body, styles.bold, { color: t.text }]}>
                {season.season}
                {season.current ? (
                  <Text style={{ color: t.textSecondary }}> · este curso</Text>
                ) : null}
              </Text>
              {season.groups.map((g, i) => (
                <Text
                  key={`${g.code}-${i}`}
                  style={[styles.small, { color: t.textSecondary }]}
                >
                  {[
                    [g.code, g.name].filter(Boolean).join(' '),
                    g.schoolLevels.join(', '),
                    g.colleagues.length
                      ? `con ${withNames(g.colleagues)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ))}
            </View>
          ))}
        </View>
      </FichaSection>
    ) : null;

  return (
    <AreaScreen onRefresh={refetch}>
      {identity}
      <Contact monitor={m} />
      {companion ? (
        <AccompanimentSection monitor={m} openPlan={openPlan} />
      ) : null}
      <TrimesterCard data={data} />
      {course}
      {itsGroups}
      {companion ? (
        <FollowUps
          monitorId={m.id}
          only={COORDINATION_NOTES}
          title="Incidencias y valoraciones"
        />
      ) : (
        <FollowUps monitorId={m.id} />
      )}
      {history}
      <Paperwork paperwork={data.paperwork} />

      <Pager
        prev={neighbors.prev}
        next={neighbors.next}
        onGo={(id) =>
          router.replace({
            pathname: '/comunica/coordinacion/monitor/[id]',
            params: { id, ...(from ? { desde: from } : {}) },
          })
        }
      />

      <AssignSheet
        person={
          assigning && m.unassigned
            ? {
                id: m.id,
                firstName: m.firstName,
                schoolLevel: m.schoolLevel,
                unassignedMembershipId: m.unassigned.membershipId,
              }
            : null
        }
        groups={groups.data?.groups ?? []}
        onClose={() => setAssigning(false)}
      />
    </AreaScreen>
  );
}

/** Lo que escribe coordinación (quien acompaña lo lee). */
const COORDINATION_NOTES = ['incident', 'assessment'] as const;
const ACCOMPANIMENT_NOTES = ['accompaniment'] as const;

/**
 * Los momentos de acompañamiento del curso: cuántos van, quién le acompaña, las
 * notas, lo que hay programado y «Nuevo acompañamiento». Sobre uno mismo no
 * sale nada (`FollowUps`).
 */
function AccompanimentSection({
  monitor: m,
  openPlan,
}: {
  monitor: MonitorDetail['monitor'];
  openPlan?: string;
}) {
  const t = useComunicaTheme();
  const { me } = useMe();
  const { plans } = useAccompanimentPlans(m.id !== me?.personId);
  const [request, setRequest] = useState<MomentRequest | null>(null);
  // Se viene del aviso: en cuanto se saben los programados, se abre el suyo
  // (una vez). Si ya no está es que se escribió: se ve la ficha y ya.
  const [opened, setOpened] = useState<string | null>(null);
  if (openPlan && plans && opened !== openPlan) {
    setOpened(openPlan);
    const plan = plans.find(
      (p) =>
        p.id === openPlan &&
        p.monitorId === m.id &&
        p.companionId === me?.personId,
    );
    if (plan) setRequest({ monitor: m, plan });
  }
  const now = comunicaNow();
  const own = plansWith(plans, me?.personId ?? '', m.id);
  const theirs = (plans ?? []).filter(
    (p) =>
      p.monitorId === m.id &&
      p.companionId !== me?.personId &&
      planStatus(p, now) !== 'due',
  );
  const due = own.find((p) => planStatus(p, now) === 'due');
  const overview = useAccompaniment();
  const [assigning, setAssigning] = useState(false);
  const goal = overview.data?.goal ?? ACCOMPANIMENT_GOAL;
  const companions = companionsOf(overview.data, m.id);
  const season = seasonOf(madridDay(now));
  const companionName = (id: string) =>
    overview.data?.companions.find((c) => c.person.id === id)?.person
      .firstName ?? 'Otra persona';
  if (m.id === me?.personId) return null;
  return (
    <>
      <FollowUps
        monitorId={m.id}
        only={ACCOMPANIMENT_NOTES}
        title="Acompañamiento este curso"
        header={(items, canWrite) => (
          <View
            style={[styles.momentsHead, { borderBottomColor: t.separator }]}
          >
            <Moments
              dates={
                items
                  ? items.flatMap((f) =>
                      f.date && seasonOf(f.date) === season ? [f.date] : [],
                    )
                  : null
              }
              goal={goal}
            />
            {overview.data ? (
              <View style={styles.companions}>
                <Text style={[styles.body, styles.flex, { color: t.text }]}>
                  {companionsText(companions)}
                </Text>
                <PressableFeedback
                  onPress={() => {
                    h.tap();
                    setAssigning(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${companions.length > 0 ? 'Cambiar' : 'Asignar'} quién acompaña a ${m.firstName}`}
                  style={styles.tapTarget}
                >
                  <Text style={[styles.link, { color: t.accentText }]}>
                    {companions.length > 0 ? 'Cambiar' : 'Asignar'}
                  </Text>
                </PressableFeedback>
              </View>
            ) : null}
            {own.map((p) => (
              <PlanRow
                key={p.id}
                plan={p}
                bare
                onPress={() => {
                  h.tap();
                  setRequest({ monitor: m, plan: p });
                }}
              />
            ))}
            {theirs.map((p) => (
              <Text
                key={p.id}
                style={[styles.small, { color: t.textSecondary }]}
              >
                {`${companionName(p.companionId)} ha quedado con ${m.firstName} el ${longDay(p.date)}.`}
              </Text>
            ))}
            {canWrite ? (
              <AreaPrimaryButton
                icon="square.and.pencil"
                label={
                  due ? 'Apuntar lo que hablasteis' : 'Nuevo acompañamiento'
                }
                onPress={() => setRequest({ monitor: m, plan: due })}
              />
            ) : null}
          </View>
        )}
      />
      <MomentSheet request={request} onClose={() => setRequest(null)} />
      {overview.data ? (
        <AssignCompanionSheet
          monitor={assigning ? m : null}
          overview={overview.data}
          onClose={() => setAssigning(false)}
        />
      ) : null}
    </>
  );
}

/**
 * Anterior y siguiente: los de «Tu equipo», desde un grupo los suyos y desde
 * una lista de acompañamiento solo los de esa lista, en bucle.
 */
function useNeighbors(id: string, from: string | undefined, viewerId: string) {
  const groupId = from?.startsWith('grupo:') ? from.slice(6) : '';
  const companionId =
    from === 'acompanados'
      ? viewerId
      : from?.startsWith('acompanante:')
        ? from.slice(12)
        : '';
  const home = useCoordination(!groupId);
  const group = useGroupDetail(groupId);
  const overview = useAccompaniment(!!companionId);
  if (companionId) {
    const own = overview.data?.companions.find(
      (c) => c.person.id === companionId,
    );
    const list = membersOf(home.data?.team ?? [], own?.monitorIds ?? []);
    return neighborsOf(list, id, true);
  }
  const list: { id: string; firstName: string }[] = groupId
    ? (group.data?.monitors ?? []).map((x) => ({
        id: x.id,
        firstName: x.firstName,
      }))
    : teamOrder(home.data?.team ?? ([] as TeamMember[]));
  return neighborsOf(list, id);
}

function Contact({ monitor: m }: { monitor: MonitorDetail['monitor'] }) {
  const t = useComunicaTheme();
  const { toast } = useToast();
  const name = m.firstName;
  if (!m.mobile && !m.otherPhone && !m.email) return null;
  return (
    <View style={[styles.card, { backgroundColor: t.card }]}>
      {m.mobile ? (
        <View style={styles.contactRow}>
          <View style={styles.flex}>
            <Text style={[styles.body, { color: t.text }]}>
              {m.mobile.display}
            </Text>
            <Text style={[styles.small, { color: t.textSecondary }]}>
              Móvil
            </Text>
          </View>
          {!m.doNotCall ? (
            <>
              <Round
                icon="message.fill"
                text="WhatsApp"
                label={`WhatsApp a ${name}`}
                onPress={() => void openUrl(whatsapp(m.mobile!))}
              />
              <Round
                icon="phone.fill"
                label={`Llamar a ${name}`}
                onPress={() => void openUrl(`tel:${m.mobile!.tel}`)}
              />
            </>
          ) : (
            <Round
              icon="message.fill"
              text="WhatsApp"
              label={`WhatsApp a ${name}`}
              onPress={() => void openUrl(whatsapp(m.mobile!))}
            />
          )}
        </View>
      ) : null}
      {m.doNotCall ? (
        <Text style={[styles.small, styles.pad, { color: t.textSecondary }]}>
          Ha pedido que no se le llame por teléfono.
        </Text>
      ) : null}
      {m.email ? (
        <View style={styles.contactRow}>
          <Text style={[styles.body, styles.flex, { color: t.text }]}>
            {m.email}
          </Text>
          <PressableFeedback
            onPress={() => {
              h.tap();
              void Clipboard.setStringAsync(m.email!).then(() =>
                toast.show({ variant: 'success', label: 'Correo copiado' }),
              );
            }}
            accessibilityRole="button"
            accessibilityLabel={`Copiar el correo de ${name}`}
            style={styles.tapTarget}
          >
            <Text style={[styles.link, { color: t.accentText }]}>Copiar</Text>
          </PressableFeedback>
        </View>
      ) : null}
      {m.otherPhone ? (
        <View style={styles.contactRow}>
          <View style={styles.flex}>
            <Text style={[styles.body, { color: t.text }]}>
              {m.otherPhone.display}
            </Text>
            <Text style={[styles.small, { color: t.textSecondary }]}>
              Otro teléfono · para una urgencia
            </Text>
          </View>
          <Round
            icon="phone.fill"
            label={`Llamar al otro teléfono de ${name}`}
            onPress={() => void openUrl(`tel:${m.otherPhone!.tel}`)}
          />
        </View>
      ) : null}
    </View>
  );
}

const whatsapp = (p: Phone) => `https://wa.me/${p.whatsapp}`;

function Round({
  icon,
  text,
  label,
  onPress,
}: {
  icon: 'message.fill' | 'phone.fill';
  /** Al lado del icono: el bocadillo solo no dice «WhatsApp». */
  text?: string;
  label: string;
  onPress: () => void;
}) {
  const t = useComunicaTheme();
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.round,
        text ? styles.roundWide : null,
        { backgroundColor: t.backgroundSunken },
      ]}
    >
      <IconSymbol name={icon} size={18} color={t.accentText} />
      {text ? (
        <Text style={[styles.link, { color: t.accentText }]}>{text}</Text>
      ) : null}
      <PressableFeedback.Highlight />
    </PressableFeedback>
  );
}

/** Una pista entera se toca: abre una hoja con cada sesión y su porqué. */
function TrimesterCard({ data }: { data: MonitorDetail }) {
  const t = useComunicaTheme();
  const s = trimesterSummary(data, madridDay(comunicaNow()));
  const pct = (x: { pct: number | null; counted: number } | null) =>
    x && x.counted > 0 ? `${x.pct} %` : 'sin datos';
  const rows: { title: string; value: string; foot?: string }[] = [];
  if (s.weekly)
    rows.push({
      title: 'Sábados',
      value: pct(s.weekly),
      foot: `Vino a ${s.weekly.attended} de ${s.weekly.counted}`,
    });
  if (s.meetings)
    rows.push({
      title: 'Reuniones',
      value: `${s.meetings.attended} de ${s.meetings.counted}`,
    });
  if (s.lists.expected > 0)
    rows.push({
      title: 'Listas de su grupo',
      value: `${s.lists.withList} de ${s.lists.expected}`,
      foot:
        s.lists.other > 0
          ? `${s.lists.mine} ${s.lists.mine === 1 ? 'suya' : 'suyas'}, ${s.lists.other} de otra persona`
          : undefined,
    });
  return (
    <FichaSection title={`Este trimestre · ${s.trimester.label}`}>
      <View style={[styles.card, { backgroundColor: t.card }]}>
        {!s.hasData ? (
          <View style={styles.row}>
            <Text style={[styles.small, { color: t.textSecondary }]}>
              Todavía no hay sesiones celebradas este trimestre.
            </Text>
          </View>
        ) : (
          rows.map((r) => (
            <View key={r.title} style={styles.row}>
              <View style={styles.trackHead}>
                <Text style={[styles.body, styles.bold, { color: t.text }]}>
                  {r.title}
                </Text>
                <Text style={[styles.body, { color: t.text }]}>{r.value}</Text>
              </View>
              {r.foot ? (
                <Text style={[styles.small, { color: t.textSecondary }]}>
                  {r.foot}
                </Text>
              ) : null}
            </View>
          ))
        )}
      </View>
    </FichaSection>
  );
}

function TrackRow({ title, view }: { title: string; view: TrackView | null }) {
  const t = useComunicaTheme();
  const [open, setOpen] = useState(false);
  if (!view) return null;
  if (view.kind === 'message') {
    return (
      <View style={styles.row}>
        <Text style={[styles.body, styles.bold, { color: t.text }]}>
          {title}
        </Text>
        <Text style={[styles.small, { color: t.textSecondary }]}>
          {view.text}
        </Text>
      </View>
    );
  }
  return (
    <>
      <PressableFeedback
        onPress={() => {
          h.tap();
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${view.score}. ${view.foot}`}
        accessibilityHint="Abre cada sesión con su marca"
        style={styles.row}
      >
        <View style={styles.trackHead}>
          <Text style={[styles.body, styles.bold, { color: t.text }]}>
            {title}
          </Text>
          <Text
            style={[
              styles.body,
              { color: view.scoreMuted ? t.textMuted : t.text },
            ]}
          >
            {view.score}
          </Text>
        </View>
        <Squares marks={view.squares.map((s) => s.mark)} />
        {view.foot ? (
          <Text style={[styles.small, { color: t.textSecondary }]}>
            {view.foot}
          </Text>
        ) : null}
        {view.absences?.map((a) => (
          <Text key={a.what} style={[styles.small, { color: t.textSecondary }]}>
            {a.what} · {a.why}
          </Text>
        ))}
        <PressableFeedback.Highlight />
      </PressableFeedback>
      <SquaresSheet
        title={title}
        visible={open}
        squares={view.squares}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

function ListsRow({
  title,
  score,
  foot,
  squares,
}: {
  title: string;
  score: string;
  foot: string;
  squares: MonitorDetail['rollCalls'][number]['squares'];
}) {
  const t = useComunicaTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <PressableFeedback
        onPress={() => {
          h.tap();
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${score}. ${foot}`}
        style={styles.row}
      >
        <View style={styles.trackHead}>
          <Text style={[styles.body, styles.bold, { color: t.text }]}>
            {title}
          </Text>
          <Text style={[styles.body, { color: t.text }]}>{score}</Text>
        </View>
        <View style={styles.squares}>
          {squares.map((s) => (
            <View
              key={s.sessionId}
              style={[
                styles.square,
                s.state === 'mine'
                  ? { backgroundColor: MARK_FILL.yes }
                  : s.state === 'other'
                    ? { backgroundColor: MARK_FILL.partial }
                    : s.state === 'skipped'
                      ? { backgroundColor: t.separator }
                      : {
                          borderColor: t.warningIcon,
                          borderWidth: StyleSheet.hairlineWidth * 2,
                        },
              ]}
            />
          ))}
        </View>
        {foot ? (
          <Text style={[styles.small, { color: t.textSecondary }]}>{foot}</Text>
        ) : null}
        <PressableFeedback.Highlight />
      </PressableFeedback>
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={title}>
        <View style={styles.sheet}>
          {squares.map((s) => (
            <Text key={s.sessionId} style={[styles.body, { color: t.text }]}>
              {shortDate(s.date)} · {LIST_SQUARE_LABEL[s.state]}
            </Text>
          ))}
        </View>
      </BottomSheet>
    </>
  );
}

function Squares({ marks }: { marks: Mark[] }) {
  const t = useComunicaTheme();
  return (
    <View style={styles.squares}>
      {marks.map((mk, i) => (
        <View
          key={i}
          style={[
            styles.square,
            mk
              ? { backgroundColor: MARK_FILL[mk] }
              : {
                  borderColor: t.textMuted,
                  borderWidth: StyleSheet.hairlineWidth * 2,
                },
          ]}
        />
      ))}
    </View>
  );
}

function SquaresSheet({
  title,
  visible,
  squares,
  onClose,
}: {
  title: string;
  visible: boolean;
  squares: Square[];
  onClose: () => void;
}) {
  const t = useComunicaTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.sheet}>
        {[...squares].reverse().map((s) => (
          <Text key={s.sessionId} style={[styles.body, { color: t.text }]}>
            {squareLine(s)}
          </Text>
        ))}
      </View>
    </BottomSheet>
  );
}

function Paperwork({
  paperwork: p,
}: {
  paperwork: MonitorDetail['paperwork'];
}) {
  const t = useComunicaTheme();
  const flag = complianceFlag(p.compliance);
  return (
    <FichaSection title="Papeleo">
      <Fold title="En regla" summary={flag.text}>
        {p.compliance.map((c) => (
          <View key={c.label} style={styles.kv}>
            <IconSymbol
              name={c.ok ? 'checkmark.circle.fill' : 'xmark.circle.fill'}
              size={18}
              color={
                c.ok ? MARK_FILL.yes : c.required ? t.dangerText : t.textMuted
              }
            />
            <View style={styles.flex}>
              <Text style={[styles.body, { color: t.text }]}>{c.label}</Text>
              {complianceNote(c) ? (
                <Text style={[styles.small, { color: t.textSecondary }]}>
                  {complianceNote(c)}
                </Text>
              ) : null}
            </View>
          </View>
        ))}
      </Fold>
      {p.mcm.length > 0 ? (
        <Fold title="Datos MCM">
          {p.mcm.map((r) => (
            <KeyValue key={r.label} label={r.label} value={r.value} />
          ))}
        </Fold>
      ) : null}
      {p.training.length > 0 || p.congresses.length > 0 ? (
        <Fold title="Formación" summary={trainingSummary(p.training)}>
          {p.training.map((r) => (
            <KeyValue
              key={r.label}
              label={r.label}
              value={[r.value, r.note, r.warn].filter(Boolean).join(' · ')}
            />
          ))}
          {p.congresses.length > 0 ? (
            <KeyValue label="Congresos" value={p.congresses.join(', ')} />
          ) : null}
          {p.academic ? <KeyValue label="Estudios" value={p.academic} /> : null}
        </Fold>
      ) : null}
      {p.personal.length > 0 ? (
        <Fold title="Datos personales">
          {p.personal.map((r) => (
            <KeyValue key={r.label} label={r.label} value={r.value} />
          ))}
        </Fold>
      ) : null}
    </FichaSection>
  );
}

function KeyValue({ label, value }: { label: string; value: string }) {
  const t = useComunicaTheme();
  return (
    <View style={styles.kvText}>
      <Text style={[styles.small, { color: t.textSecondary }]}>{label}</Text>
      <Text style={[styles.body, { color: t.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  identityText: { flex: 1, gap: 4, alignItems: 'flex-start' },
  name: { ...typography.h2 },
  body: { ...typography.body },
  bold: { fontWeight: '600' },
  small: { ...typography.caption },
  link: { ...typography.button },
  flex: { flex: 1 },
  pad: { paddingHorizontal: 16, paddingBottom: 12 },
  card: { borderRadius: radii.lg, overflow: 'hidden' },
  row: { padding: 16, gap: 6 },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 16,
    minHeight: 56,
  },
  momentsHead: {
    padding: 16,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  companions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 56,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundWide: {
    width: 'auto',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
  },
  tapTarget: { minHeight: 44, justifyContent: 'center' },
  trackHead: { flexDirection: 'row', justifyContent: 'space-between' },
  squares: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  square: { width: 14, height: 14, borderRadius: radii.xs },
  sheet: { gap: 8, paddingBottom: 16 },
  kv: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 6,
  },
  kvText: { paddingVertical: 6, gap: 2 },
});
