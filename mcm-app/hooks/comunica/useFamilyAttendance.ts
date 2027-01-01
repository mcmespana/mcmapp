// La asistencia de la persona que se ve, del calendario ya guardado (misma clave y misma caché): abre al momento y también sin red.

import { comunicaNow } from '@/services/comunica';
import { familyAttendance } from '@/utils/comunica/familyAttendance';
import { useActiveProfile } from './useActiveProfile';
import { useCalendar } from './useCalendar';

export function useFamilyAttendance() {
  const { active } = useActiveProfile();
  const query = useCalendar(active?.id);
  return {
    query,
    events: query.data
      ? familyAttendance(query.data.sessions, comunicaNow())
      : undefined,
  };
}
