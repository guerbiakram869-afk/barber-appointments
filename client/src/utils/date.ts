import { TZDate } from '@date-fns/tz';
import { addDays, format } from 'date-fns';
import { arDZ, enUS, fr } from 'date-fns/locale';

export const ALGIERS_TIMEZONE = 'Africa/Algiers';

export function getDateLocale(lang: string) {
  if (lang === 'ar') return arDZ;
  if (lang === 'fr') return fr;
  return enUS;
}

export function toAlgiersDate(isoOrDate: string | Date): TZDate {
  return new TZDate(
    typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate,
    ALGIERS_TIMEZONE,
  );
}

export function formatTimeAlgiers(isoOrDate: string | Date): string {
  return format(toAlgiersDate(isoOrDate), 'HH:mm');
}

export function formatDateAlgiers(
  isoOrDate: string | Date,
  lang = 'en',
  pattern = 'EEE, d MMM',
): string {
  return format(toAlgiersDate(isoOrDate), pattern, { locale: getDateLocale(lang) });
}

export function getAlgiersTodayStr(): string {
  return format(new TZDate(new Date(), ALGIERS_TIMEZONE), 'yyyy-MM-dd');
}

export function getNextDaysAlgiers(
  count: number,
): { dateStr: string; weekday: number; date: TZDate }[] {
  const todayStr = getAlgiersTodayStr();
  const [y, m, d] = todayStr.split('-').map(Number);
  const start = new TZDate(y, m - 1, d, 12, 0, ALGIERS_TIMEZONE);

  return Array.from({ length: count }, (_, idx) => {
    const day = addDays(start, idx);
    return {
      dateStr: format(day, 'yyyy-MM-dd'),
      weekday: day.getDay(),
      date: day,
    };
  });
}

export function algiersLocalToUtcIso(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const tz = new TZDate(y, m - 1, d, hh, mm, ALGIERS_TIMEZONE);
  return new Date(tz.getTime()).toISOString();
}

export function shiftAlgiersDateStr(dateStr: string, offsetDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const next = addDays(new TZDate(y, m - 1, d, 12, 0, ALGIERS_TIMEZONE), offsetDays);
  return format(next, 'yyyy-MM-dd');
}

export function getAlgiersDayBoundsIso(dateStr: string): { from: string; to: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const start = new TZDate(y, m - 1, d, 0, 0, ALGIERS_TIMEZONE);
  const end = addDays(start, 1);
  return {
    from: new Date(start.getTime()).toISOString(),
    to: new Date(end.getTime()).toISOString(),
  };
}

export function getAlgiersWeekday(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new TZDate(y, m - 1, d, 12, 0, ALGIERS_TIMEZONE).getDay();
}
