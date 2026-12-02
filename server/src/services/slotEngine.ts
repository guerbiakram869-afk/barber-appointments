import { addMinutes } from 'date-fns';
import { algiersDateTimeToUtc, formatTimeInAlgiers } from '../utils/timezone.js';

export interface TimeInterval {
  start: Date;
  end: Date;
}

export interface WorkingHoursRule {
  weekday: number;
  startTime: string;
  endTime: string;
  isOff: boolean;
}

export interface BusyAppointment extends TimeInterval {
  status: string;
}

export interface GenerateSlotsInput {
  date: string; // YYYY-MM-DD in Africa/Algiers
  slotMinutes: number;
  serviceDurationMinutes: number;
  workingHours: WorkingHoursRule | null | undefined;
  appointments: BusyAppointment[];
  blockedSlots: TimeInterval[];
  now?: Date;
}

export interface AvailableSlot {
  start: Date;
  end: Date;
  label: string; // HH:mm in Africa/Algiers
}

const BLOCKING_STATUSES = new Set(['PENDING', 'CONFIRMED']);

export function intervalsOverlap(a: TimeInterval, b: TimeInterval): boolean {
  return a.start.getTime() < b.end.getTime() && a.end.getTime() > b.start.getTime();
}

export function hasOverlap(candidate: TimeInterval, busyIntervals: TimeInterval[]): boolean {
  return busyIntervals.some((busy) => intervalsOverlap(candidate, busy));
}

export function isSlotAlignedToWorkingHours(
  slotStart: Date,
  workStart: Date,
  slotMinutes: number,
): boolean {
  const diffMs = slotStart.getTime() - workStart.getTime();
  const stepMs = slotMinutes * 60_000;
  return diffMs >= 0 && diffMs % stepMs === 0;
}

/**
 * Pure slot generator: splits a barber's Africa/Algiers working hours by slotMinutes
 * and returns every future start time whose [start, start + serviceDurationMinutes)
 * window fits within working hours and does not overlap any blocked slot or
 * PENDING/CONFIRMED appointment.
 */
export function generateAvailableSlots(input: GenerateSlotsInput): AvailableSlot[] {
  const {
    date,
    slotMinutes,
    serviceDurationMinutes,
    workingHours,
    appointments,
    blockedSlots,
    now = new Date(),
  } = input;

  if (!workingHours || workingHours.isOff) {
    return [];
  }
  if (slotMinutes <= 0 || serviceDurationMinutes <= 0) {
    return [];
  }

  const workStart = algiersDateTimeToUtc(date, workingHours.startTime);
  const workEnd = algiersDateTimeToUtc(date, workingHours.endTime);

  if (workStart.getTime() >= workEnd.getTime()) {
    return [];
  }

  const busyIntervals: TimeInterval[] = [
    ...appointments.filter((apt) => BLOCKING_STATUSES.has(apt.status)),
    ...blockedSlots,
  ];

  // Ensure a service longer than one slot covers full consecutive grid slots
  // when checking grid-aligned obstructions, while also respecting exact end time.
  const slots: AvailableSlot[] = [];
  let cursor = workStart;

  while (cursor.getTime() < workEnd.getTime()) {
    const candidateEnd = addMinutes(cursor, serviceDurationMinutes);

    if (candidateEnd.getTime() > workEnd.getTime()) {
      break;
    }

    if (cursor.getTime() > now.getTime()) {
      const candidate: TimeInterval = { start: cursor, end: candidateEnd };
      if (!hasOverlap(candidate, busyIntervals)) {
        slots.push({
          start: cursor,
          end: candidateEnd,
          label: formatTimeInAlgiers(cursor),
        });
      }
    }

    cursor = addMinutes(cursor, slotMinutes);
  }

  return slots;
}
