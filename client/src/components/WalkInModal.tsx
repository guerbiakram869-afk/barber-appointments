import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { apiFetch, ApiClientError } from '../api/client';
import type { Appointment, Service } from '../types/api';
import { algiersLocalToUtcIso, getAlgiersTodayStr } from '../utils/date';
import { isValidAlgerianPhoneInput } from '../utils/phone';

interface WalkInModalProps {
  open: boolean;
  initialDate?: string;
  initialTime?: string;
  onClose: () => void;
}

export function WalkInModal({ open, initialDate, initialTime, onClose }: WalkInModalProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [serviceId, setServiceId] = useState<string>('');
  const [dateStr, setDateStr] = useState<string>(initialDate ?? getAlgiersTodayStr());
  const [timeStr, setTimeStr] = useState<string>(initialTime ?? '10:00');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const servicesQuery = useQuery({
    queryKey: ['barber', 'services'],
    queryFn: () => apiFetch<{ services: Service[] }>('/api/barber/services'),
    enabled: open,
  });

  const activeServices = (servicesQuery.data?.services ?? []).filter((s) => s.isActive !== false);
  const effectiveServiceId =
    serviceId && activeServices.some((s) => s.id === serviceId)
      ? serviceId
      : (activeServices[0]?.id ?? '');

  const createMutation = useMutation({
    mutationFn: (payload: {
      serviceId: string;
      start: string;
      clientName: string;
      clientPhone: string;
      note?: string;
    }) =>
      apiFetch<{ appointment: Appointment }>('/api/barber/appointments', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['barber', 'appointments'] });
      setClientName('');
      setClientPhone('');
      setNote('');
      setError(null);
      onClose();
    },
    onError: (err) => {
      if (err instanceof ApiClientError && err.status === 409) {
        setError(t('barber.conflictError'));
        return;
      }
      setError(err instanceof Error ? err.message : t('common.error'));
    },
  });

  if (!open) return null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!effectiveServiceId) {
      setError(t('barber.noServicesWarning'));
      return;
    }
    if (clientName.trim().length < 2) {
      setError(t('booking.nameRequired'));
      return;
    }
    if (!isValidAlgerianPhoneInput(clientPhone)) {
      setError(t('booking.phoneInvalid'));
      return;
    }

    createMutation.mutate({
      serviceId: effectiveServiceId,
      start: algiersLocalToUtcIso(dateStr, timeStr),
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      note: note.trim() || undefined,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white p-5 sm:p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <h2 className="text-base font-bold text-stone-900">{t('barber.walkInTitle')}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
            aria-label={t('common.close')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {servicesQuery.isLoading ? (
          <div className="py-8 text-center text-sm text-stone-500">{t('common.loading')}</div>
        ) : activeServices.length === 0 ? (
          <p className="mt-4 rounded-xl bg-amber-50 p-3.5 text-sm text-amber-800">
            {t('barber.noServicesWarning')}
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="walkinSvc" className="block text-sm font-medium text-stone-700">
                {t('barber.service')}
              </label>
              <select
                id="walkinSvc"
                value={effectiveServiceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm"
              >
                {activeServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.durationMinutes} {t('common.minutes')} - {s.price}{' '}
                    {t('common.currency')})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="walkinDate" className="block text-sm font-medium text-stone-700">
                  {t('barber.date')}
                </label>
                <input
                  id="walkinDate"
                  type="date"
                  dir="ltr"
                  required
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="walkinTime" className="block text-sm font-medium text-stone-700">
                  {t('barber.time')}
                </label>
                <input
                  id="walkinTime"
                  type="time"
                  dir="ltr"
                  required
                  value={timeStr}
                  onChange={(e) => setTimeStr(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="walkinName" className="block text-sm font-medium text-stone-700">
                {t('booking.clientName')}
              </label>
              <input
                id="walkinName"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder={t('booking.clientNamePlaceholder')}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="walkinPhone" className="block text-sm font-medium text-stone-700">
                {t('booking.clientPhone')}
              </label>
              <input
                id="walkinPhone"
                type="tel"
                dir="ltr"
                required
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder={t('booking.clientPhonePlaceholder')}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="walkinNote" className="block text-sm font-medium text-stone-700">
                {t('booking.note')}
              </label>
              <input
                id="walkinNote"
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-stone-300 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="flex-1 rounded-xl bg-amber-600 py-2.5 text-sm font-bold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {createMutation.isPending ? t('common.loading') : t('common.add')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
