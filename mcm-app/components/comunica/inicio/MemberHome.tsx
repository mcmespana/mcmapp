// La parte de familia de la portada (plan 11, `single_stic_home.php`): quien ha entrado y, si tiene hijos, a quién está viendo.
//
//   1. «Viendo a · Lucía ▾» (solo con hijos).
//   2. El saludo (sin ×: siempre dice a quién se ve). No sale debajo de lo del equipo, que ya empieza con su propio encabezado.
//   2b. A quien es gestor/a de un evento (plan 18), «Eventos que gestionas» (debajo de lo del equipo ya sale allí).
//   2c. Viendo a un hijo, «Asistencia»: a cuántas sesiones ha venido y qué pasó la última vez (`AttendanceHomeEntry`).
//   3. «A quién tienes a cargo» (solo el familiar a secas): las mismas tarjetas de «¿A quién ves?» con «Ver su ficha».
//   4. «Actividades» (o «Tus pagos» para el familiar a secas), con la descripción de cada sección. Debajo de lo del equipo, con una
//      raya antes, «Mis actividades»: ahí ya empieza lo tuyo como participante, no lo de monitor (usuario, 4/12/2026).
//   4b. «Próximas actividades» (si hay Calendario y algo cerca) y «Ver calendario».
//   5. «Tu perfil»: «Mis datos» o «Datos de Lucía» y, a un monitor viéndose a sí mismo, «Monitor/a».
//
// La portada no conoce las rutas de los otros planes: abre DESTINOS DEL PLUGIN (`SECTION_PAGE`) con `nativeHrefFor` y, si aún no hay pantalla nativa
// (planes 12-16), la web con la sesión puesta y, viendo a un hijo, con él ya elegido. «Próximas actividades» (`UpcomingAgenda`) sale del calendario (plan 16), si se enseña Calendario y hay algo.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { nativeHrefFor, type Destination } from '@/services/comunica/links';
import {
  useActiveProfile,
  useMyProfiles,
} from '@/hooks/comunica/useActiveProfile';
import { useMe } from '@/hooks/comunica/useMe';
import { useCalendar } from '@/hooks/comunica/useCalendar';
import { useFirstAnswers } from '@/hooks/comunica/useFirstAnswers';
import { useManagedEvents } from '@/hooks/comunica/managedEvents';
import { useOpenLegacy } from '@/hooks/comunica/useOpenLegacy';
import {
  dataTitle,
  firstNameOf,
  greeting,
  greetingIntro,
  hasMonitorData,
  homeSections,
  SECTION_PAGE,
  type FamilySection,
} from '@/utils/comunica/profiles';
import AreaHero from '../comun/AreaHero';
import AreaState, { AreaSkeleton } from '../comun/AreaState';
import NavRow, { type NavIcon } from '../comun/NavRow';
import Section from '../comun/Section';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import ActiveProfileBar from '../perfiles/ActiveProfileBar';
import ProfileCard from '../perfiles/ProfileCard';
import AttendanceHomeEntry from '../asistencia/AttendanceHomeEntry';
import UpcomingAgenda from './UpcomingAgenda';
import ManagedHomeEntry from '../gestor/ManagedHomeEntry';

const ICON: Record<FamilySection, NavIcon> = {
  profile: 'person.crop.circle',
  events: 'ticket',
  registrations: 'list.bullet.clipboard',
  calendar: 'calendar',
  attendance: 'checkmark.circle.fill',
  payments: 'creditcard',
  documents: 'doc.text',
};

/** Abrir una sección: la pantalla nativa si ya existe; si no, la web con la sesión (y el hijo elegido, si se ve a uno). */
export function useOpenSection() {
  const router = useRouter();
  const openLegacy = useOpenLegacy();
  const { active, isSelf } = useActiveProfile();
  return (section: FamilySection, title: string) => {
    const destination: Destination = { internalpage: SECTION_PAGE[section] };
    const native = nativeHrefFor(destination);
    if (native) router.push(native as never);
    else
      void openLegacy(
        destination,
        title,
        !isSelf && active ? active.id : undefined,
      );
  };
}

/** El saludo y, debajo, los bloques de filas. */
const SKELETON = { kind: 'sections', lead: [108] } as const;

export default function MemberHome({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const query = useMyProfiles();
  // Debajo de lo del equipo, un fallo o una espera no estropean la portada: simplemente no sale.
  if (embedded && !query.data) return null;
  return (
    <AreaState query={query} skeleton={SKELETON}>
      {() => <Content embedded={embedded} />}
    </AreaState>
  );
}

function Content({ embedded }: { embedded: boolean }) {
  const t = useComunicaTheme();
  const router = useRouter();
  const meQuery = useMe();
  const { me } = meQuery;
  const { ready, profiles, active, isSelf, audience } = useActiveProfile();
  const openSection = useOpenSection();
  // Los eventos que gestionas, la asistencia y las próximas actividades salen
  // ENTRE lo demás: si llegan después, empujan las filas justo al ir a tocarlas
  // (230 px). Se espera a que contesten, con el saludo ya puesto.
  const managed = useManagedEvents(!embedded && !!me?.managesEvents);
  const calendar = useCalendar(audience === 'guardian' ? null : active?.id);
  const answered = useFirstAnswers(
    { isLoading: !ready && !meQuery.error },
    managed,
    calendar,
  );
  // Sin `me` (falló y no había nada guardado) la portada se quedaba en blanco:
  // ahora sale el esqueleto o el error con «Reintentar». Debajo de lo del
  // equipo, simplemente no sale.
  if (!me) {
    return embedded ? null : (
      <AreaState query={meQuery} skeleton={SKELETON}>
        {() => null}
      </AreaState>
    );
  }
  if (!ready || !profiles || !active) return null;
  const sections = homeSections(audience);
  const activeFirst = firstNameOf(active);
  // El saludo no se cierra: así siempre queda claro a quién se está viendo.
  const showGreeting = !embedded;
  // Debajo de lo del equipo, lo de cada uno se llama por su nombre: «Mis
  // actividades» (viendo a un hijo, siguen siendo las suyas).
  const sectionsTitle =
    embedded && audience === 'member' ? 'Mis actividades' : sections.title;

  const hero = showGreeting ? (
    <AreaHero
      title={greeting(me)}
      body={greetingIntro(audience, activeFirst)}
    />
  ) : null;
  if (!answered) {
    return embedded ? null : (
      <View style={styles.wrap}>
        {hero}
        <AreaSkeleton kind="sections" />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {/* Debajo de lo del equipo, una raya: de aquí para abajo, lo tuyo. */}
      {embedded ? (
        <View
          style={[styles.divider, { backgroundColor: t.cardBorder }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      ) : null}
      {/* Solo debajo de lo del equipo: en la portada de familia la barra va
          FIJA arriba (`AreaScreen profileBar`). */}
      {embedded ? <ActiveProfileBar scope="personal" /> : null}
      {hero}

      {/* Plan 18: un gestor puede no ser del equipo. */}
      {!embedded ? <ManagedHomeEntry /> : null}

      {audience === 'child' ? <AttendanceHomeEntry /> : null}

      {audience === 'guardian' && profiles.children.length > 0 ? (
        <Section title="A quién tienes a tu cargo" bare>
          {profiles.children.map((c) => (
            <ProfileCard
              key={c.id}
              profile={c}
              isSelf={false}
              isActive={false}
              actionLabel="Ver su ficha"
              // Sus datos, sin cambiar a quién se ve: ver una ficha no es
              // pasar a ser esa persona. Para apuntarla, se elige en «Viendo a».
              onPress={() =>
                router.push({
                  pathname: '/comunica/datos/[pid]',
                  params: { pid: c.id },
                })
              }
            />
          ))}
        </Section>
      ) : null}

      <Section title={sectionsTitle}>
        {sections.rows.map((r) => (
          <NavRow
            key={r.section}
            icon={ICON[r.section]}
            title={r.title}
            subtitle={r.description}
            onPress={() => openSection(r.section, r.title)}
          />
        ))}
      </Section>

      {sections.rows.some((r) => r.section === 'calendar') ? (
        <UpcomingAgenda />
      ) : null}

      {audience !== 'guardian' || isSelf ? (
        <Section title="Tu perfil">
          <NavRow
            icon="person.crop.circle"
            title={dataTitle(active, isSelf)}
            subtitle={
              isSelf
                ? 'Tus datos personales, de contacto, MCM, salud y RGPD.'
                : 'Sus datos personales, de contacto, MCM, salud y RGPD.'
            }
            onPress={() => openSection('profile', dataTitle(active, isSelf))}
          />
          {isSelf && hasMonitorData(me) ? (
            <NavRow
              icon="graduationcap"
              title="Monitor/a"
              subtitle="Tu trayectoria, formación y certificado de delitos sexuales."
              onPress={() => router.push('/comunica/yo/monitor')}
            />
          ) : null}
        </Section>
      ) : null}

      {/* Ya pasados: al final (ver ManagedHomeEntry). */}
      {!embedded ? <ManagedHomeEntry placement="bottom" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 24 },
  divider: { height: StyleSheet.hairlineWidth, marginTop: 8 },
});
