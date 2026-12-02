import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, Phone, User } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import { BarberCalendarView } from '../../components/BarberCalendarView';
import type { OwnerBarberCalendar } from '../../types/api';
import { getAlgiersDayBoundsIso, getAlgiersTodayStr } from '../../utils/date';
import { toTelHref } from '../../utils/phone';

export function OwnerBarberCalendarPage() {
  const { barberId = '' } = useParams();
  const { t } = useTranslation();
  const [dateStr, setDateStr] = useState<string>(() => getAlgiersTodayStr());

  const bounds = useMemo(() => getAlgiersDayBoundsIso(dateStr), [dateStr]);

  const calendarQuery = useQuery({
    queryKey: ['owner', 'barber-calendar', barberId, dateStr],
    queryFn: () =>
      apiFetch<OwnerBarberCalendar>(
        `/api/owner/barbers/${barberId}/calendar?from=${encodeURIComponent(bounds.from)}&to=${encodeURIComponent(bounds.to)}`,
      ),
    enabled: Boolean(barberId),
    refetchInterval: 15000,
    retry: false,
  });

  if (calendarQuery.isError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-6 text-center space-y-4">
        <p className="text-sm font-medium text-red-700">{t('common.error')}</p>
        <Link
          to="/owner/dashboard"
          className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          <span>{t('owner.backToDashboard')}</span>
        </Link>
      </div>
    );
  }

  const data = calendarQuery.data;

  return (
    <div className="space-y-5 pb-8">
      <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/owner/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{t('owner.backToDashboard')}</span>
          </Link>

          {data && (
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700">
                <User className="h-4 w-4" />
              </span>
              <div>
                <h1 className="text-base font-bold text-stone-900">{data.barber.name}</h1>
                <a
                  href={toTelHref(data.barber.phone)}
                  dir="ltr"
                  className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800"
                >
                  <Phone className="h-3 w-3 text-amber-600" />
                  <span>{data.barber.phone}</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {data && (
          <Link
            to={`/shop/${data.shop.slug}?barber=${data.barber.slug}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <span>{t('owner.viewBookingPage')}</span>
            <ExternalLink className="h-3 w-3 text-amber-600" />
          </Link>
        )}
      </div>

      <BarberCalendarView
        dateStr={dateStr}
        onDateChange={setDateStr}
        slotMinutes={data?.barber.slotMinutes ?? 30}
        workingHours={data?.workingHours ?? []}
        appointments={data?.appointments ?? []}
        blockedSlots={data?.blockedSlots ?? []}
        externalBusySlots={data?.externalBusySlots ?? []}
        shopName={data?.shop.name ?? ''}
        isLoading={calendarQuery.isLoading}
      />
    </div>
  );
}
