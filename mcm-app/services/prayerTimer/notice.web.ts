// services/prayerTimer/notice.web.ts
//
// En web no hay avisos locales: misma forma que `notice.ts`, sin hacer nada.

export const PRAYER_END_NOTICE_ID = 'contigo-oracion-fin';

export const prayerEndNoticeAvailable = false;

export async function schedulePrayerEndNotice(
  _at: number,
  _minutes: number,
  _sound: string,
): Promise<void> {}

export async function cancelPrayerEndNotice(): Promise<void> {}
