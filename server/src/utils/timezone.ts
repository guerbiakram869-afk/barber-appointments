import { TZDate } from '@date-fns/tz';
import { addDays, format } from 'date-fns';

export const ALGIERS_TIMEZONE = 'Africa/Algiers';

const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const match = DATE_REGEX.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid YYYY-MM-DD date string: "${dateStr}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new TZDate(year, month - 1, day, 12, 0, ALGIERS_TIMEZONE);
  if (check.getFullYear() !== year || check.getMonth() !== month - 1 || check.getDate() !== day) {
    throw new Error(`Invalid calendar date: "${dateStr}"`);
  }
  return { year, month, day };
}

function parseTimeParts(timeStr: string): { hour: number; minute: number } {
  const match = TIME_REGEX.exec(timeStr);
  if (!match) {
    throw new Error(`Invalid HH:mm time string: "${timeStr}"`);
  }
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

export function algiersDateTimeToUtc(dateStr: string, timeStr: string): Date {
  const { year, month, day } = parseDateParts(dateStr);
  const { hour, minute } = parseTimeParts(timeStr);
  const tzDate = new TZDate(year, month - 1, day, hour, minute, ALGIERS_TIMEZONE);
  return new Date(tzDate.getTime());
}

export function formatTimeInAlgiers(date: Date): string {
  return format(new TZDate(date, ALGIERS_TIMEZONE), 'HH:mm');
}

export function formatDateInAlgiers(date: Date): string {
  return format(new TZDate(date, ALGIERS_TIMEZONE), 'yyyy-MM-dd');
}

export function getAlgiersWeekday(dateStr: string): number {
  const { year, month, day } = parseDateParts(dateStr);
  return new TZDate(year, month - 1, day, 12, 0, ALGIERS_TIMEZONE).getDay();
}

export function getAlgiersDayBoundsUtc(dateStr: string): { start: Date; end: Date } {
  const { year, month, day } = parseDateParts(dateStr);
  const startTz = new TZDate(year, month - 1, day, 0, 0, ALGIERS_TIMEZONE);
  const endTz = addDays(startTz, 1);
  return {
    start: new Date(startTz.getTime()),
    end: new Date(endTz.getTime()),
  };
}

export function addDaysToAlgiersDate(dateStr: string, offsetDays: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const next = addDays(new TZDate(year, month - 1, day, 12, 0, ALGIERS_TIMEZONE), offsetDays);
  return format(next, 'yyyy-MM-dd');
}
