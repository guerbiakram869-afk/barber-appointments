export const APPOINTMENT_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'DECLINED',
  'CANCELLED',
  'EXPIRED',
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];
