import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  Hourglass,
  MapPin,
  Phone,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import type { AppointmentStatus, PublicAppointment } from '../../types/api';
import { formatDateAlgiers, formatTimeAlgiers } from '../../utils/date';
import { getShopMapHref } from '../../utils/location';
import { saveBookingAccess } from '../../utils/myBookings';
import { toTelHref } from '../../utils/phone';

const STATUS_STYLES: Record<AppointmentStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  DECLINED: 'bg-red-50 text-red-800 border-red-200',
  CANCELLED: 'bg-stone-100 text-stone-700 border-stone-300',
  EXPIRED: 'bg-stone-100 text-stone-600 border-stone-300',
};

function StatusIcon({ status }: { status: AppointmentStatus }) {
  switch (status) {
    case 'CONFIRMED':
      return <CheckCircle2 className="h-6 w-6 text-emerald-600" />;
    case 'DECLINED':
    case 'CANCELLED':
      return <XCircle className="h-6 w-6 text-red-600" />;
    case 'EXPIRED':
      return <AlertCircle className="h-6 w-6 text-stone-500" />;
    default:
      return <Hourglass className="h-6 w-6 text-amber-600" />;
  }
}

export function BookingStatusPage() {
  const { id = '' } = useParams();
  const statusToken = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';
  const { t, i18n } = useTranslation();

  const query = useQuery({
    queryKey: ['public', 'appointment', id],
    queryFn: () =>
      apiFetch<{ appointment: PublicAppointment }>(`/api/public/appointments/${id}`, {
        headers: { 'X-Booking-Token': statusToken },
      }),
    enabled: Boolean(id && statusToken),
    refetchInterval: (q) => {
      const status = q.state.data?.appointment.status;
      return status === 'PENDING' ? 5000 : false;
    },
  });

  useEffect(() => {
    if (query.data?.appointment.id && statusToken) {
      saveBookingAccess(query.data.appointment.id, statusToken);
    }
  }, [query.data?.appointment.id, statusToken]);

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-2xl bg-stone-200" />
        <div className="h-44 animate-pulse rounded-2xl bg-stone-200" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-stone-400" />
        <h1 className="mt-3 text-lg font-bold text-stone-900">{t('booking.bookingNotFound')}</h1>
      </div>
    );
  }

  const { appointment } = query.data;
  const hintKey = `booking.${appointment.status.toLowerCase()}Hint` as const;
  const displayShopName = appointment.shop?.name ?? appointment.barber.shopName;
  const displayShopAddress = appointment.shop?.address ?? appointment.barber.shop?.address;
  const displayShopLocationUrl =
    appointment.shop?.locationUrl ?? appointment.barber.shop?.locationUrl;
  const displayMapHref = getShopMapHref(displayShopAddress, displayShopLocationUrl);
  const bookAnotherPath = appointment.shop
    ? `/shop/${appointment.shop.slug}?barber=${appointment.barber.slug}`
    : `/book/${appointment.barber.slug}`;

  return (
    <div className="space-y-5 pb-8">
      <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              {t('booking.confirmationTitle')}
            </p>
            <h1 className="mt-1 text-xl font-bold text-stone-900">{displayShopName}</h1>
            <p className="mt-0.5 text-sm text-stone-600">
              {t('booking.withBarber', { name: appointment.barber.name })}
            </p>
            {(displayShopAddress || displayShopLocationUrl) && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                {displayShopAddress && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-amber-600" />
                    <span>{displayShopAddress}</span>
                  </span>
                )}
                {displayMapHref && (
                  <a
                    href={displayMapHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline"
                  >
                    <span>{t('barber.openInMaps')}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </div>
          <StatusIcon status={appointment.status} />
        </div>

        <div
          className={`mt-4 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-bold ${STATUS_STYLES[appointment.status]}`}
        >
          <span>{t(`status.${appointment.status}`)}</span>
        </div>

        <p className="mt-3 text-sm text-stone-600">{t(hintKey)}</p>

        {appointment.status === 'PENDING' && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-stone-500">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            <span>{t('booking.liveUpdates')}</span>
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-3 text-sm">
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <span className="text-stone-500">{t('barber.service')}</span>
          <span className="font-semibold text-stone-900">
            {appointment.service.name} ({appointment.service.durationMinutes} {t('common.minutes')})
          </span>
        </div>

        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <span className="text-stone-500">{t('barber.date')}</span>
          <span className="font-semibold text-stone-900">
            {formatDateAlgiers(appointment.start, i18n.language, 'EEEE, d MMMM yyyy')}
          </span>
        </div>

        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <span className="text-stone-500 flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            <span>{t('booking.selectedSlot')}</span>
          </span>
          <span dir="ltr" className="font-bold text-stone-900">
            {formatTimeAlgiers(appointment.start)} – {formatTimeAlgiers(appointment.end)}
          </span>
        </div>

        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <span className="text-stone-500">{t('booking.clientName')}</span>
          <span className="font-semibold text-stone-900">{appointment.clientName}</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-stone-500">{t('barber.price')}</span>
          <span className="font-bold text-amber-700">
            {appointment.service.price} {t('common.currency')}
          </span>
        </div>

        {appointment.note && (
          <div className="rounded-xl bg-stone-50 p-3 text-xs text-stone-600">
            {appointment.note}
          </div>
        )}
      </section>

      <div className="flex flex-col sm:flex-row gap-3">
        <a
          href={toTelHref(appointment.barber.phone)}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-semibold text-stone-800 hover:bg-stone-50"
        >
          <Phone className="h-4 w-4 text-amber-600" />
          <span>{t('booking.callShop')}</span>
        </a>

        <Link
          to={bookAnotherPath}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-3 text-sm font-semibold text-white hover:bg-stone-800"
        >
          <CalendarCheck className="h-4 w-4" />
          <span>{t('booking.bookAnother')}</span>
        </Link>
      </div>
    </div>
  );
}
