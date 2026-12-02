import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Calendar } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { apiFetch, ApiClientError } from '../api/client';
import type {
  AvailableSlot,
  DayAvailability,
  PublicAppointment,
  Service,
  WorkingHours,
} from '../types/api';
import { formatDateAlgiers, getDateLocale, getNextDaysAlgiers } from '../utils/date';
import { saveBookingAccess } from '../utils/myBookings';
import { isValidAlgerianPhoneInput } from '../utils/phone';

export interface BookableBarber {
  id: string;
  name: string;
  slug: string;
  services: Service[];
  workingHours: WorkingHours[];
}

export function BarberBookingFlow({
  barber,
  shopSlug,
}: {
  barber: BookableBarber;
  shopSlug?: string;
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);
  const [selectedSlotStart, setSelectedSlotStart] = useState<string | null>(null);

  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const services = barber.services;
  const effectiveServiceId =
    selectedServiceId && services.some((s) => s.id === selectedServiceId)
      ? selectedServiceId
      : (services[0]?.id ?? '');

  const days = useMemo(() => getNextDaysAlgiers(14), []);
  const firstDateStr = days[0]?.dateStr ?? '';

  const availabilityQuery = useQuery({
    queryKey: ['public', 'availability', barber.slug, firstDateStr, effectiveServiceId],
    queryFn: () =>
      apiFetch<{ days: DayAvailability[] }>(
        `/api/public/barbers/${barber.slug}/availability?from=${encodeURIComponent(firstDateStr)}&days=14&serviceId=${encodeURIComponent(effectiveServiceId)}`,
      ),
    enabled: Boolean(barber.slug && effectiveServiceId && firstDateStr),
  });

  const availabilityMap = useMemo(() => {
    const map = new Map<string, DayAvailability>();
    for (const item of availabilityQuery.data?.days ?? []) {
      map.set(item.date, item);
    }
    return map;
  }, [availabilityQuery.data]);

  const defaultOpenDateStr = useMemo(() => {
    const availDays = availabilityQuery.data?.days;
    if (availDays && availDays.length > 0) {
      const firstWithSlots = availDays.find((d) => !d.isOff && d.availableCount > 0);
      if (firstWithSlots) return firstWithSlots.date;
    }
    const firstOpen = days.find((day) => {
      const rule = barber.workingHours.find((w) => w.weekday === day.weekday);
      return rule && !rule.isOff;
    });
    return firstOpen?.dateStr ?? days[0]?.dateStr ?? '';
  }, [availabilityQuery.data, barber.workingHours, days]);

  const effectiveDateStr = selectedDateStr ?? defaultOpenDateStr;
  const selectedDayObj = days.find((d) => d.dateStr === effectiveDateStr);
  const selectedDayWorkingRule = barber.workingHours.find(
    (w) => w.weekday === selectedDayObj?.weekday,
  );
  const isSelectedDayClosed = Boolean(selectedDayWorkingRule?.isOff);

  const slotsQuery = useQuery({
    queryKey: ['public', 'slots', barber.slug, effectiveDateStr, effectiveServiceId],
    queryFn: () =>
      apiFetch<{ slots: AvailableSlot[] }>(
        `/api/public/barbers/${barber.slug}/slots?date=${encodeURIComponent(effectiveDateStr)}&serviceId=${encodeURIComponent(effectiveServiceId)}`,
      ),
    enabled: Boolean(barber.slug && effectiveServiceId && effectiveDateStr && !isSelectedDayClosed),
  });

  const slots = slotsQuery.data?.slots ?? [];
  const effectiveSlot = slots.find((s) => s.start === selectedSlotStart) ?? null;

  const bookMutation = useMutation({
    mutationFn: (payload: {
      serviceId: string;
      shopSlug?: string;
      start: string;
      clientName: string;
      clientPhone: string;
      note?: string;
    }) =>
      apiFetch<{ appointment: PublicAppointment; statusToken: string }>(
        `/api/public/barbers/${barber.slug}/appointments`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      ),
    onSuccess: (res) => {
      saveBookingAccess(res.appointment.id, res.statusToken);
      navigate(`/booking/${res.appointment.id}#token=${res.statusToken}`);
    },
    onError: (err) => {
      if (err instanceof ApiClientError && err.status === 409) {
        setSelectedSlotStart(null);
        setFormError(t('booking.slotTakenError'));
        void queryClient.invalidateQueries({
          queryKey: ['public', 'slots', barber.slug, effectiveDateStr, effectiveServiceId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['public', 'availability', barber.slug, firstDateStr, effectiveServiceId],
        });
        return;
      }
      setFormError(err instanceof Error ? err.message : t('common.error'));
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!effectiveServiceId || !effectiveSlot) {
      setFormError(t('booking.slotRequired'));
      return;
    }
    if (clientName.trim().length < 2) {
      setFormError(t('booking.nameRequired'));
      return;
    }
    if (!isValidAlgerianPhoneInput(clientPhone)) {
      setFormError(t('booking.phoneInvalid'));
      return;
    }

    bookMutation.mutate({
      serviceId: effectiveServiceId,
      ...(shopSlug ? { shopSlug } : {}),
      start: effectiveSlot.start,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      note: note.trim() || undefined,
    });
  }

  const locale = getDateLocale(i18n.language);
  const selectedService = services.find((s) => s.id === effectiveServiceId);

  return (
    <div className="space-y-6">
      {/* Step 1: Service Picker */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-stone-900">{t('booking.stepService')}</h2>
        {services.length === 0 ? (
          <p className="mt-3 text-sm text-stone-500">{t('booking.noServices')}</p>
        ) : (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {services.map((svc) => {
              const active = svc.id === effectiveServiceId;
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => {
                    setSelectedServiceId(svc.id);
                    setSelectedSlotStart(null);
                    setFormError(null);
                  }}
                  className={`flex items-center justify-between rounded-xl border p-3.5 text-start transition ${
                    active
                      ? 'border-amber-600 bg-amber-50/70 ring-1 ring-amber-600'
                      : 'border-stone-200 bg-white hover:border-stone-300'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-stone-900">{svc.name}</div>
                    <div className="mt-0.5 text-xs text-stone-500">
                      {svc.durationMinutes} {t('common.minutes')}
                    </div>
                  </div>
                  <div className="text-sm font-bold text-amber-700 whitespace-nowrap">
                    {svc.price} {t('common.currency')}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Step 2: 14-day Calendar Strip with live open slot counts */}
      {services.length > 0 && (
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-amber-600" />
            <span>{t('booking.stepDate')}</span>
          </h2>

          <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
            {days.map((day) => {
              const active = day.dateStr === effectiveDateStr;
              const rule = barber.workingHours.find((w) => w.weekday === day.weekday);
              const avail = availabilityMap.get(day.dateStr);
              const isOff = avail ? avail.isOff : Boolean(rule?.isOff);
              const count = avail?.availableCount;

              return (
                <button
                  key={day.dateStr}
                  type="button"
                  onClick={() => {
                    setSelectedDateStr(day.dateStr);
                    setSelectedSlotStart(null);
                    setFormError(null);
                  }}
                  className={`flex min-w-[5rem] shrink-0 flex-col items-center rounded-xl border px-2.5 py-2.5 text-center transition ${
                    active
                      ? 'border-stone-900 bg-stone-900 text-white'
                      : isOff || count === 0
                        ? 'border-stone-200 bg-stone-100 text-stone-400'
                        : 'border-stone-200 bg-white text-stone-800 hover:border-stone-400'
                  }`}
                >
                  <span className="text-[11px] font-medium uppercase">
                    {format(day.date, 'EEE', { locale })}
                  </span>
                  <span className="mt-0.5 text-lg font-bold leading-none">
                    {format(day.date, 'd', { locale })}
                  </span>
                  <span className="mt-0.5 text-[11px] opacity-80">
                    {format(day.date, 'MMM', { locale })}
                  </span>
                  <span
                    className={`mt-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                      active
                        ? 'bg-white/20 text-white'
                        : isOff
                          ? 'bg-stone-200 text-stone-500'
                          : count === 0
                            ? 'bg-stone-200 text-stone-500'
                            : typeof count === 'number'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'text-stone-400'
                    }`}
                  >
                    {isOff
                      ? t('booking.closedShort')
                      : typeof count === 'number'
                        ? count === 0
                          ? t('booking.fullDay')
                          : t('booking.freeSlotsCount', { count })
                        : '…'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Step 3: Empty Time Slots Grid */}
      {services.length > 0 && (
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-stone-900">{t('booking.stepSlot')}</h2>

          {isSelectedDayClosed ? (
            <p className="mt-3 rounded-xl bg-stone-100 p-4 text-sm text-stone-600 text-center">
              {t('booking.closedDay')}
            </p>
          ) : slotsQuery.isLoading ? (
            <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 gap-2">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="h-11 animate-pulse rounded-xl bg-stone-100" />
              ))}
            </div>
          ) : slotsQuery.isError ? (
            <div className="mt-3 rounded-xl bg-red-50 p-4 text-sm text-red-700 flex items-center justify-between gap-2">
              <span>{t('common.error')}</span>
              <button
                type="button"
                onClick={() => void slotsQuery.refetch()}
                className="font-semibold underline"
              >
                {t('common.retry')}
              </button>
            </div>
          ) : slots.length === 0 ? (
            <p className="mt-3 rounded-xl bg-stone-100 p-4 text-sm text-stone-600 text-center">
              {t('booking.noSlots')}
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 gap-2">
              {slots.map((slot) => {
                const active = slot.start === effectiveSlot?.start;
                return (
                  <button
                    key={slot.start}
                    type="button"
                    dir="ltr"
                    onClick={() => {
                      setSelectedSlotStart(slot.start);
                      setFormError(null);
                    }}
                    className={`rounded-xl border py-2.5 text-sm font-semibold transition ${
                      active
                        ? 'border-amber-600 bg-amber-600 text-white shadow-xs'
                        : 'border-stone-200 bg-white text-stone-800 hover:border-amber-500'
                    }`}
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Step 4: Details Form */}
      {services.length > 0 && (
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-stone-900">{t('booking.stepDetails')}</h2>

          {effectiveSlot && selectedService && (
            <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs sm:text-sm text-amber-900 flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                {selectedService.name} — {formatDateAlgiers(effectiveSlot.start, i18n.language)}
              </span>
              <span dir="ltr" className="font-bold">
                {effectiveSlot.label}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="clientName" className="block text-sm font-medium text-stone-700">
                {t('booking.clientName')}
              </label>
              <input
                id="clientName"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder={t('booking.clientNamePlaceholder')}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-600 focus:outline-hidden"
              />
            </div>

            <div>
              <label htmlFor="clientPhone" className="block text-sm font-medium text-stone-700">
                {t('booking.clientPhone')}
              </label>
              <input
                id="clientPhone"
                type="tel"
                dir="ltr"
                required
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder={t('booking.clientPhonePlaceholder')}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-600 focus:outline-hidden"
              />
              <p className="mt-1 text-xs text-stone-500">{t('booking.phoneHint')}</p>
            </div>

            <div>
              <label htmlFor="note" className="block text-sm font-medium text-stone-700">
                {t('booking.note')}
              </label>
              <input
                id="note"
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('booking.notePlaceholder')}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-600 focus:outline-hidden"
              />
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={bookMutation.isPending || !effectiveSlot}
              className="w-full rounded-xl bg-amber-600 px-5 py-3 text-sm font-bold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50 transition"
            >
              {bookMutation.isPending ? t('booking.submitting') : t('booking.submit')}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
