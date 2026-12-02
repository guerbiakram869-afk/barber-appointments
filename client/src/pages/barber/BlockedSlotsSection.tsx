import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { apiFetch } from '../../api/client';
import type { BlockedSlot } from '../../types/api';
import {
  algiersLocalToUtcIso,
  formatDateAlgiers,
  formatTimeAlgiers,
  getAlgiersTodayStr,
} from '../../utils/date';

export function BlockedSlotsSection() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();

  const [dateStr, setDateStr] = useState(() => getAlgiersTodayStr());
  const [startTime, setStartTime] = useState('12:00');
  const [endTime, setEndTime] = useState('13:00');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['barber', 'blocked-slots'],
    queryFn: () => apiFetch<{ blockedSlots: BlockedSlot[] }>('/api/barber/blocked-slots'),
  });

  function invalidateAll() {
    void queryClient.invalidateQueries({ queryKey: ['barber', 'blocked-slots'] });
    void queryClient.invalidateQueries({ queryKey: ['public'] });
  }

  const createMutation = useMutation({
    mutationFn: (payload: { start: string; end: string; reason?: string }) =>
      apiFetch<{ blockedSlot: BlockedSlot }>('/api/barber/blocked-slots', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setReason('');
      setError(null);
      invalidateAll();
    },
    onError: (err) => setError(err instanceof Error ? err.message : t('common.error')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ ok: boolean }>(`/api/barber/blocked-slots/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setError(null);
      invalidateAll();
    },
    onError: (err) => setError(err instanceof Error ? err.message : t('common.error')),
  });

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (startTime >= endTime) {
      setError(t('barber.invalidBlockRange'));
      return;
    }

    createMutation.mutate({
      start: algiersLocalToUtcIso(dateStr, startTime),
      end: algiersLocalToUtcIso(dateStr, endTime),
      reason: reason.trim() || undefined,
    });
  }

  const blockedSlots = query.data?.blockedSlots ?? [];

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-4">
      <div className="flex items-center gap-2">
        <Lock className="h-4 w-4 text-amber-600" />
        <h2 className="text-base font-bold text-stone-900">{t('barber.blockedSlotsTitle')}</h2>
      </div>

      <form
        onSubmit={handleAdd}
        className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end rounded-xl bg-stone-50 border border-stone-200 p-3"
      >
        <div className="sm:col-span-3">
          <label htmlFor="blockDate" className="block text-xs font-medium text-stone-600 mb-1">
            {t('barber.date')}
          </label>
          <input
            id="blockDate"
            name="date"
            type="date"
            dir="ltr"
            required
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="blockStart" className="block text-xs font-medium text-stone-600 mb-1">
            {t('barber.startTime')}
          </label>
          <input
            id="blockStart"
            name="startTime"
            type="time"
            dir="ltr"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="blockEnd" className="block text-xs font-medium text-stone-600 mb-1">
            {t('barber.endTime')}
          </label>
          <input
            id="blockEnd"
            name="endTime"
            type="time"
            dir="ltr"
            required
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-3">
          <label htmlFor="blockReason" className="block text-xs font-medium text-stone-600 mb-1">
            {t('barber.reason')}
          </label>
          <input
            id="blockReason"
            name="reason"
            type="text"
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('barber.reasonPlaceholder')}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="sm:col-span-2 h-[38px] inline-flex items-center justify-center gap-1 rounded-lg bg-stone-900 px-3 py-2 text-xs sm:text-sm font-bold text-white hover:bg-stone-800 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          <span>{t('barber.addBlock')}</span>
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {query.isLoading ? (
        <div className="h-20 animate-pulse rounded-xl bg-stone-100" />
      ) : blockedSlots.length === 0 ? (
        <p className="text-sm text-stone-500 text-center py-4">{t('barber.noBlockedSlots')}</p>
      ) : (
        <div className="space-y-2">
          {blockedSlots.map((slot) => (
            <div
              key={slot.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 px-3.5 py-2.5"
            >
              <div>
                <div className="text-sm font-semibold text-stone-900">
                  {formatDateAlgiers(slot.start, i18n.language, 'EEE, d MMM yyyy')}{' '}
                  <span dir="ltr" className="ms-1 text-amber-700">
                    {formatTimeAlgiers(slot.start)} – {formatTimeAlgiers(slot.end)}
                  </span>
                </div>
                {slot.reason && <div className="text-xs text-stone-500">{slot.reason}</div>}
              </div>

              <button
                type="button"
                onClick={() => deleteMutation.mutate(slot.id)}
                className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                aria-label={t('common.delete')}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
