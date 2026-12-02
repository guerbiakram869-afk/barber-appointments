import { Check, MessageCircle, Phone, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Appointment, AppointmentStatus } from '../types/api';
import { formatDateAlgiers, formatTimeAlgiers } from '../utils/date';
import { toTelHref, toWhatsAppHref } from '../utils/phone';

const STATUS_BADGE: Record<AppointmentStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  DECLINED: 'bg-red-50 text-red-700 border-red-200',
  CANCELLED: 'bg-stone-100 text-stone-700 border-stone-300',
  EXPIRED: 'bg-stone-100 text-stone-500 border-stone-300',
};

interface AppointmentCardProps {
  appointment: Appointment;
  shopName: string;
  isUpdating?: boolean;
  onStatusChange?: (id: string, status: 'CONFIRMED' | 'DECLINED' | 'CANCELLED') => void;
}

export function AppointmentCard({
  appointment,
  shopName,
  isUpdating = false,
  onStatusChange,
}: AppointmentCardProps) {
  const { t, i18n } = useTranslation();

  const dateLabel = formatDateAlgiers(appointment.start, i18n.language, 'EEE, d MMM');
  const startTime = formatTimeAlgiers(appointment.start);
  const endTime = formatTimeAlgiers(appointment.end);

  const waMessage = t('barber.whatsappMessage', {
    name: appointment.clientName,
    shop: shopName,
    date: dateLabel,
    time: startTime,
  });

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span dir="ltr" className="text-base font-bold text-stone-900">
              {startTime} – {endTime}
            </span>
            <span className="text-xs text-stone-500">• {dateLabel}</span>
          </div>
          <h3 className="mt-1 text-sm font-bold text-stone-900">{appointment.clientName}</h3>
          <p className="text-xs text-stone-600">
            {appointment.service.name} ({appointment.service.durationMinutes} {t('common.minutes')}{' '}
            • {appointment.service.price} {t('common.currency')})
          </p>
          {appointment.shop && (
            <span className="mt-1 inline-block rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
              {appointment.shop.name}
            </span>
          )}
        </div>

        <span
          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[appointment.status]}`}
        >
          {t(`status.${appointment.status}`)}
        </span>
      </div>

      {appointment.note && (
        <p className="rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-600">
          {appointment.note}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <a
          href={toTelHref(appointment.clientPhone)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
        >
          <Phone className="h-3.5 w-3.5 text-stone-600" />
          <span>{t('barber.call')}</span>
        </a>

        <a
          href={toWhatsAppHref(appointment.clientPhone, waMessage)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          <span>{t('barber.whatsapp')}</span>
        </a>

        <div className="flex-1" />

        {onStatusChange && appointment.status === 'PENDING' && (
          <>
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onStatusChange(appointment.id, 'DECLINED')}
              className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
              <span>{t('barber.decline')}</span>
            </button>

            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onStatusChange(appointment.id, 'CONFIRMED')}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{t('barber.approve')}</span>
            </button>
          </>
        )}

        {onStatusChange && appointment.status === 'CONFIRMED' && (
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => onStatusChange(appointment.id, 'CANCELLED')}
            className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5" />
            <span>{t('barber.cancelBooking')}</span>
          </button>
        )}
      </div>
    </div>
  );
}
