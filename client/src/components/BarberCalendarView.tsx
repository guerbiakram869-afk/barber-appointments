import { TZDate } from '@date-fns/tz';
import { addMinutes, format } from 'date-fns';
import { ChevronLeft, ChevronRight, Lock, Plus } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { Appointment, BlockedSlot, ExternalBusySlot, WorkingHours } from '../types/api';
import {
  ALGIERS_TIMEZONE,
  algiersLocalToUtcIso,
  formatDateAlgiers,
  getAlgiersDayBoundsIso,
  getAlgiersTodayStr,
  getAlgiersWeekday,
  shiftAlgiersDateStr,
} from '../utils/date';
import { AppointmentCard } from './AppointmentCard';

interface TimelineSlot {
  label: string;
  startMs: number;
  endMs: number;
}

function buildDaySlots(
  dateStr: string,
  startTime: string,
  endTime: string,
  slotMinutes: number,
): TimelineSlot[] {
  const startIso = algiersLocalToUtcIso(dateStr, startTime);
  const endIso = algiersLocalToUtcIso(dateStr, endTime);
  let cursor = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();
  const slots: TimelineSlot[] = [];

  while (cursor + slotMinutes * 60_000 <= endMs) {
    const next = addMinutes(new Date(cursor), slotMinutes).getTime();
    const label = format(new TZDate(cursor, ALGIERS_TIMEZONE), 'HH:mm');
    slots.push({ label, startMs: cursor, endMs: next });
    cursor = next;
  }

  return slots;
}

function overlapsSlot(startIso: string, endIso: string, slot: TimelineSlot): boolean {
  const s = new Date(startIso).getTime();
  const e = new Date(endIso).getTime();
  return s < slot.endMs && e > slot.startMs;
}

export interface BarberCalendarViewProps {
  dateStr: string;
  onDateChange: (nextDateStr: string) => void;
  slotMinutes: number;
  workingHours: WorkingHours[];
  appointments: Appointment[];
  blockedSlots: BlockedSlot[];
  externalBusySlots?: ExternalBusySlot[];
  shopName: string;
  isLoading?: boolean;
  actionError?: string | null;
  isUpdating?: boolean;
  onStatusChange?: (id: string, status: 'CONFIRMED' | 'DECLINED' | 'CANCELLED') => void;
  onAddWalkIn?: (preset: { date: string; time: string }) => void;
}

export function BarberCalendarView({
  dateStr,
  onDateChange,
  slotMinutes,
  workingHours,
  appointments,
  blockedSlots,
  externalBusySlots = [],
  shopName,
  isLoading = false,
  actionError = null,
  isUpdating = false,
  onStatusChange,
  onAddWalkIn,
}: BarberCalendarViewProps) {
  const { t, i18n } = useTranslation();

  const bounds = useMemo(() => getAlgiersDayBoundsIso(dateStr), [dateStr]);
  const weekday = useMemo(() => getAlgiersWeekday(dateStr), [dateStr]);
  const workingRule = workingHours.find((w) => w.weekday === weekday);

  const activeAppointments = useMemo(
    () => appointments.filter((a) => a.status === 'PENDING' || a.status === 'CONFIRMED'),
    [appointments],
  );

  const timelineSlots = useMemo(() => {
    if (!workingRule || workingRule.isOff) return [];
    return buildDaySlots(dateStr, workingRule.startTime, workingRule.endTime, slotMinutes);
  }, [workingRule, dateStr, slotMinutes]);

  const renderedAppointmentIds = new Set<string>();

  const slotNodes = timelineSlots.map((slot) => {
    const overlappingApts = activeAppointments.filter((a) => overlapsSlot(a.start, a.end, slot));
    const overlappingBlock = blockedSlots.find((b) => overlapsSlot(b.start, b.end, slot));
    const overlappingExternal = externalBusySlots.find((e) => overlapsSlot(e.start, e.end, slot));

    if (overlappingApts.length > 0) {
      return (
        <div key={slot.label} className="space-y-2">
          {overlappingApts.map((apt) => {
            if (renderedAppointmentIds.has(apt.id)) {
              return null;
            }
            renderedAppointmentIds.add(apt.id);
            return (
              <AppointmentCard
                key={apt.id}
                appointment={apt}
                shopName={apt.shop?.name ?? shopName}
                isUpdating={isUpdating}
                onStatusChange={onStatusChange}
              />
            );
          })}
        </div>
      );
    }

    if (overlappingBlock || overlappingExternal) {
      return (
        <div
          key={slot.label}
          className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-100 px-4 py-2.5 text-xs sm:text-sm text-stone-600"
        >
          <div className="flex items-center gap-2.5">
            <span dir="ltr" className="font-bold">
              {slot.label}
            </span>
            <Lock className="h-3.5 w-3.5 text-stone-500" />
            <span>
              {overlappingBlock
                ? overlappingBlock.reason || t('barber.blockedLabel')
                : t('owner.busyOtherShop')}
            </span>
          </div>
        </div>
      );
    }

    return (
      <div
        key={slot.label}
        className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-xs sm:text-sm"
      >
        <div className="flex items-center gap-3">
          <span dir="ltr" className="font-bold text-stone-900">
            {slot.label}
          </span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
            {t('barber.openSlot')}
          </span>
        </div>

        {onAddWalkIn && (
          <button
            type="button"
            onClick={() => onAddWalkIn({ date: dateStr, time: slot.label })}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <Plus className="h-3.5 w-3.5 text-amber-600" />
            <span>{t('barber.addWalkIn')}</span>
          </button>
        )}
      </div>
    );
  });

  const remainingAppointments = activeAppointments.filter((a) => !renderedAppointmentIds.has(a.id));

  return (
    <div className="space-y-5">
      {/* Day Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onDateChange(shiftAlgiersDateStr(dateStr, -1))}
            className="rounded-xl border border-stone-200 p-2 hover:bg-stone-100"
            aria-label={t('barber.prevDay')}
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          </button>

          <input
            id="calendarDate"
            name="date"
            type="date"
            dir="ltr"
            aria-label={t('barber.date')}
            value={dateStr}
            onChange={(e) => onDateChange(e.target.value)}
            className="rounded-xl border border-stone-300 px-3 py-1.5 text-sm font-semibold"
          />

          <button
            type="button"
            onClick={() => onDateChange(shiftAlgiersDateStr(dateStr, 1))}
            className="rounded-xl border border-stone-200 p-2 hover:bg-stone-100"
            aria-label={t('barber.nextDay')}
          >
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </button>

          <button
            type="button"
            onClick={() => onDateChange(getAlgiersTodayStr())}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
          >
            {t('barber.todayBtn')}
          </button>
        </div>

        <div className="text-xs sm:text-sm font-semibold text-stone-600">
          {formatDateAlgiers(bounds.from, i18n.language, 'EEEE, d MMMM yyyy')}
          {workingRule && (
            <span className="ms-2 text-stone-500">
              •{' '}
              {workingRule.isOff ? (
                t('barber.dayOff')
              ) : (
                <span dir="ltr">
                  {workingRule.startTime}–{workingRule.endTime}
                </span>
              )}
            </span>
          )}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          <div className="h-14 animate-pulse rounded-xl bg-stone-200" />
          <div className="h-14 animate-pulse rounded-xl bg-stone-200" />
          <div className="h-14 animate-pulse rounded-xl bg-stone-200" />
        </div>
      ) : workingRule?.isOff && activeAppointments.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          {t('booking.closedDay')}
        </div>
      ) : (
        <div className="space-y-2">
          {slotNodes}
          {remainingAppointments.map((apt) => (
            <AppointmentCard
              key={apt.id}
              appointment={apt}
              shopName={apt.shop?.name ?? shopName}
              isUpdating={isUpdating}
              onStatusChange={onStatusChange}
            />
          ))}
        </div>
      )}
    </div>
  );
}
