// Claves de AsyncStorage de Contigo que se leen desde más de un sitio.
//
// Los hábitos los escribe `ContigoHabitsContext`; los recordatorios
// (`services/contigoReminders.ts`) los leen para saber si algo ya está hecho
// hoy sin tener que montar el provider. Una sola declaración: si cambia una,
// cambian las dos.

/** Mapa fecha → `DayRecord` con los tres hábitos del día. */
export const CONTIGO_HABITS_KEY = '@contigo_habits';

/** Examen del día: una clave por fecha (`@contigo_revision_<fecha>`). */
export const CONTIGO_REVISION_PREFIX = '@contigo_revision_';

/** uid de la cuenta a la que pertenece lo guardado (`utils/contigoOwner.ts`). */
export const CONTIGO_OWNER_KEY = '@contigo_owner';

/** Configuración de los recordatorios de Contigo (`ReminderConfig`). */
export const CONTIGO_REMINDERS_KEY = '@contigo_reminders';

/** Última configuración del temporizador de oración (`PrayerTimerConfig`). */
export const PRAYER_TIMER_PREFS_KEY = '@contigo_prayer_timer_prefs';

/**
 * El rato de oración en curso (`PrayerSession`), para retomarlo si la app se
 * cierra a mitad o si se vuelve desde el aviso de fin.
 */
export const PRAYER_TIMER_SESSION_KEY = '@contigo_prayer_timer_session';
