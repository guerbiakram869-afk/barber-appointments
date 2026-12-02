import { useQueries } from '@tanstack/react-query';
import { CalendarCheck, ChevronRight, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import type { AppointmentStatus, PublicAppointment } from '../types/api';
import { formatDateAlgiers, formatTimeAlgiers } from '../utils/date';
import { getSavedBookings, removeSavedBooking, type SavedBookingAccess } from '../utils/myBookings';

const STATUS_BADGE: Record<AppointmentStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  DECLINED: 'bg-red-50 text-red-700 border-red-200',
  CANCELLED: 'bg-stone-100 text-stone-700 border-stone-300',
  EXPIRED: 'bg-stone-100 text-stone-500 border-stone-300',
};

export function MyBookingsSection() {
  const { t, i18n } = useTranslation();
  const [bookings, setBookings] = useState<SavedBookingAccess[]>(() => getSavedBookings());

  const queries = useQueries({
    queries: bookings.map(({ id, token }) => ({
      queryKey: ['public', 'appointment', id],
      queryFn: () =>
        apiFetch<{ appointment: PublicAppointment }>(`/api/public/appointments/${id}`, {
          headers: { 'X-Booking-Token': token },
        }),
      retry: false,
      refetchInterval: (q: { state: { data?: { appointment: PublicAppointment } } }) =>
        q.state.data?.appointment.status === 'PENDING' ? 10000 : false,
    })),
  });

  const appointments = queries
    .map((q) => q.data?.appointment)
    .filter((a): a is PublicAppointment => Boolean(a));

  if (bookings.length === 0 || (queries.every((q) => !q.isLoading) && appointments.length === 0)) {
    return null;
  }

  function handleDismiss(id: string) {
    removeSavedBooking(id);
    setBookings(getSavedBookings());
  }

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg sm:text-xl font-bold text-stone-900 flex items-center gap-2">
          <CalendarCheck className="h-5 w-5 text-amber-600" />
          <span>{t('home.myBookingsTitle')}</span>
        </h2>
        <p className="mt-0.5 text-xs sm:text-sm text-stone-600">{t('home.myBookingsSubtitle')}</p>
      </div>

      <div className="grid grid-cols-1 gap-2.5">
        {appointments.map((apt) => (
          <div
            key={apt.id}
            className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
          >
            <Link
              to={`/booking/${apt.id}#token=${bookings.find((booking) => booking.id === apt.id)?.token ?? ''}`}
              className="min-w-0 flex-1"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-stone-900 text-sm">
                  {apt.shop?.name ?? apt.barber.shopName}
                </span>
                <span className="text-xs text-stone-500">
                  • {t('booking.withBarber', { name: apt.barber.name })}
                </span>
                <span
                  className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[apt.status]}`}
                >
                  {t(`status.${apt.status}`)}
                </span>
              </div>
              <div className="mt-1 text-xs text-stone-600 flex flex-wrap items-center gap-2">
                <span>{apt.service.name}</span>
                <span>•</span>
                <span>{formatDateAlgiers(apt.start, i18n.language, 'EEE, d MMM')}</span>
                <span dir="ltr" className="font-semibold text-stone-800">
                  {formatTimeAlgiers(apt.start)}
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-1 shrink-0">
              <Link
                to={`/booking/${apt.id}#token=${bookings.find((booking) => booking.id === apt.id)?.token ?? ''}`}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                aria-label={t('booking.confirmationTitle')}
              >
                <ChevronRight className="h-4 w-4 rtl:rotate-180" />
              </Link>
              <button
                type="button"
                onClick={() => handleDismiss(apt.id)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
                aria-label={t('common.close')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
