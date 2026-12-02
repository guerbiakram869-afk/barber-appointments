import { describe, expect, it } from 'vitest';
import { algiersDateTimeToUtc } from '../utils/timezone.js';
import { generateAvailableSlots, hasOverlap } from './slotEngine.js';

const DATE = '2026-12-10'; // Thursday

const defaultWorkingHours = {
  weekday: 4,
  startTime: '09:00',
  endTime: '12:00',
  isOff: false,
};

describe('slotEngine', () => {
  it('converts Africa/Algiers working hours to UTC (UTC+1) and splits by slotMinutes', () => {
    const slots = generateAvailableSlots({
      date: DATE,
      slotMinutes: 30,
      serviceDurationMinutes: 30,
      workingHours: defaultWorkingHours,
      appointments: [],
      blockedSlots: [],
      now: new Date('2026-12-09T00:00:00.000Z'),
    });

    expect(slots.map((s) => s.label)).toEqual([
      '09:00',
      '09:30',
      '10:00',
      '10:30',
      '11:00',
      '11:30',
    ]);
    expect(slots[0].start.toISOString()).toBe('2026-12-10T08:00:00.000Z');
    expect(slots[0].end.toISOString()).toBe('2026-12-10T08:30:00.000Z');
  });

  it('returns empty array on day off or missing working hours', () => {
    const offDay = generateAvailableSlots({
      date: DATE,
      slotMinutes: 30,
      serviceDurationMinutes: 30,
      workingHours: { ...defaultWorkingHours, isOff: true },
      appointments: [],
      blockedSlots: [],
      now: new Date('2026-12-09T00:00:00.000Z'),
    });
    expect(offDay).toEqual([]);

    const missing = generateAvailableSlots({
      date: DATE,
      slotMinutes: 30,
      serviceDurationMinutes: 30,
      workingHours: null,
      appointments: [],
      blockedSlots: [],
      now: new Date('2026-12-09T00:00:00.000Z'),
    });
    expect(missing).toEqual([]);
  });

  it('excludes past times based on now', () => {
    // 10:15 Algiers = 09:15 UTC -> 09:00, 09:30, 10:00 are in the past; 10:30+ remain
    const now = algiersDateTimeToUtc(DATE, '10:15');
    const slots = generateAvailableSlots({
      date: DATE,
      slotMinutes: 30,
      serviceDurationMinutes: 30,
      workingHours: defaultWorkingHours,
      appointments: [],
      blockedSlots: [],
      now,
    });

    expect(slots.map((s) => s.label)).toEqual(['10:30', '11:00', '11:30']);

    // Exact boundary: if now === 10:30, 10:30 itself is not strictly in the future
    const exactNow = algiersDateTimeToUtc(DATE, '10:30');
    const slotsExact = generateAvailableSlots({
      date: DATE,
      slotMinutes: 30,
      serviceDurationMinutes: 30,
      workingHours: defaultWorkingHours,
      appointments: [],
      blockedSlots: [],
      now: exactNow,
    });
    expect(slotsExact.map((s) => s.label)).toEqual(['11:00', '11:30']);
  });

  it('blocks PENDING and CONFIRMED appointments but allows DECLINED, CANCELLED, EXPIRED', () => {
    const slots = generateAvailableSlots({
      date: DATE,
      slotMinutes: 30,
      serviceDurationMinutes: 30,
      workingHours: defaultWorkingHours,
      appointments: [
        {
          start: algiersDateTimeToUtc(DATE, '09:00'),
          end: algiersDateTimeToUtc(DATE, '09:30'),
          status: 'PENDING',
        },
        {
          start: algiersDateTimeToUtc(DATE, '10:00'),
          end: algiersDateTimeToUtc(DATE, '10:30'),
          status: 'CONFIRMED',
        },
        {
          start: algiersDateTimeToUtc(DATE, '10:30'),
          end: algiersDateTimeToUtc(DATE, '11:00'),
          status: 'DECLINED',
        },
        {
          start: algiersDateTimeToUtc(DATE, '11:00'),
          end: algiersDateTimeToUtc(DATE, '11:30'),
          status: 'CANCELLED',
        },
        {
          start: algiersDateTimeToUtc(DATE, '11:30'),
          end: algiersDateTimeToUtc(DATE, '12:00'),
          status: 'EXPIRED',
        },
      ],
      blockedSlots: [],
      now: new Date('2026-12-09T00:00:00.000Z'),
    });

    expect(slots.map((s) => s.label)).toEqual(['09:30', '10:30', '11:00', '11:30']);
  });

  it('excludes blocked slots including partial overlaps', () => {
    const slots = generateAvailableSlots({
      date: DATE,
      slotMinutes: 30,
      serviceDurationMinutes: 30,
      workingHours: defaultWorkingHours,
      appointments: [],
      blockedSlots: [
        {
          // Overlaps both 09:30-10:00 and 10:00-10:30
          start: algiersDateTimeToUtc(DATE, '09:45'),
          end: algiersDateTimeToUtc(DATE, '10:15'),
        },
      ],
      now: new Date('2026-12-09T00:00:00.000Z'),
    });

    expect(slots.map((s) => s.label)).toEqual(['09:00', '10:30', '11:00', '11:30']);
  });

  it('requires consecutive free slots for longer services and prevents end-of-day overflow', () => {
    // 60-minute service on a 30-minute grid from 09:00 to 12:00
    // Appointment at 10:00-10:30 eliminates both 09:30 (09:30-10:30) and 10:00 (10:00-11:00)
    // 11:30 is eliminated because 11:30-12:30 > 12:00
    const slots = generateAvailableSlots({
      date: DATE,
      slotMinutes: 30,
      serviceDurationMinutes: 60,
      workingHours: defaultWorkingHours,
      appointments: [
        {
          start: algiersDateTimeToUtc(DATE, '10:00'),
          end: algiersDateTimeToUtc(DATE, '10:30'),
          status: 'CONFIRMED',
        },
      ],
      blockedSlots: [],
      now: new Date('2026-12-09T00:00:00.000Z'),
    });

    expect(slots.map((s) => s.label)).toEqual(['09:00', '10:30', '11:00']);
  });

  it('handles non-multiple durations (e.g. 45-min service on 30-min grid) and back-to-back boundaries', () => {
    const slots = generateAvailableSlots({
      date: DATE,
      slotMinutes: 30,
      serviceDurationMinutes: 45,
      workingHours: defaultWorkingHours,
      appointments: [
        {
          start: algiersDateTimeToUtc(DATE, '10:00'),
          end: algiersDateTimeToUtc(DATE, '10:45'),
          status: 'CONFIRMED',
        },
      ],
      blockedSlots: [],
      now: new Date('2026-12-09T00:00:00.000Z'),
    });

    // 09:00-09:45 fits before 10:00
    // 09:30-10:15 overlaps 10:00-10:45
    // 10:00-10:45 overlaps 10:00-10:45
    // 10:30-11:15 overlaps 10:00-10:45
    // 11:00-11:45 fits
    // 11:30-12:15 exceeds 12:00
    expect(slots.map((s) => s.label)).toEqual(['09:00', '11:00']);

    expect(
      hasOverlap(
        {
          start: algiersDateTimeToUtc(DATE, '09:00'),
          end: algiersDateTimeToUtc(DATE, '10:00'),
        },
        [
          {
            start: algiersDateTimeToUtc(DATE, '10:00'),
            end: algiersDateTimeToUtc(DATE, '10:30'),
          },
        ],
      ),
    ).toBe(false);
  });
});
