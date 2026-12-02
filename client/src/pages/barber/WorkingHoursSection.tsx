import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { apiFetch } from '../../api/client';
import type { WorkingHours } from '../../types/api';

const WEEKDAYS_ORDER = [0, 1, 2, 3, 4, 5, 6] as const;

export function WorkingHoursSection() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [draft, setDraft] = useState<WorkingHours[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const query = useQuery({
    queryKey: ['barber', 'working-hours'],
    queryFn: () => apiFetch<{ workingHours: WorkingHours[] }>('/api/barber/working-hours'),
  });

  const serverRows: WorkingHours[] = WEEKDAYS_ORDER.map((weekday) => {
    const found = query.data?.workingHours.find((w) => w.weekday === weekday);
    return (
      found ?? {
        weekday,
        startTime: '09:00',
        endTime: '19:00',
        isOff: weekday === 5,
      }
    );
  });

  const rows = draft ?? serverRows;

  const saveMutation = useMutation({
    mutationFn: (workingHours: WorkingHours[]) =>
      apiFetch<{ workingHours: WorkingHours[] }>('/api/barber/working-hours', {
        method: 'PUT',
        body: JSON.stringify({
          workingHours: workingHours.map(({ weekday, startTime, endTime, isOff }) => ({
            weekday,
            startTime,
            endTime,
            isOff,
          })),
        }),
      }),
    onSuccess: (res) => {
      queryClient.setQueryData(['barber', 'working-hours'], res);
      void queryClient.invalidateQueries({ queryKey: ['public'] });
      setDraft(null);
      setError(null);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : t('common.error'));
    },
  });

  function updateRow(weekday: number, patch: Partial<WorkingHours>) {
    setSavedNotice(false);
    setError(null);
    setDraft(rows.map((r) => (r.weekday === weekday ? { ...r, ...patch } : r)));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const hasInvalid = rows.some((r) => !r.isOff && r.startTime >= r.endTime);
    if (hasInvalid) {
      setError(t('barber.invalidHoursError'));
      return;
    }

    saveMutation.mutate(rows);
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 text-amber-600" />
        <h2 className="text-base font-bold text-stone-900">{t('barber.workingHoursTitle')}</h2>
      </div>

      {query.isLoading ? (
        <div className="mt-4 space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-11 animate-pulse rounded-xl bg-stone-100" />
          ))}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-2.5">
          {rows.map((row) => (
            <div
              key={row.weekday}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 px-3 py-2.5"
            >
              <div className="flex items-center gap-3 min-w-[8.5rem]">
                <input
                  id={`day-active-${row.weekday}`}
                  type="checkbox"
                  checked={!row.isOff}
                  onChange={(e) => updateRow(row.weekday, { isOff: !e.target.checked })}
                  className="h-4 w-4 rounded accent-amber-600"
                />
                <label
                  htmlFor={`day-active-${row.weekday}`}
                  className={`text-sm font-semibold ${row.isOff ? 'text-stone-400' : 'text-stone-800'}`}
                >
                  {t(`weekdays.${row.weekday}`)}
                </label>
              </div>

              {row.isOff ? (
                <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-500">
                  {t('barber.dayOff')}
                </span>
              ) : (
                <div className="flex items-center gap-2" dir="ltr">
                  <input
                    id={`day-start-${row.weekday}`}
                    name={`startTime-${row.weekday}`}
                    type="time"
                    value={row.startTime}
                    onChange={(e) => updateRow(row.weekday, { startTime: e.target.value })}
                    aria-label={`${t(`weekdays.${row.weekday}`)} ${t('barber.startTime')}`}
                    className="rounded-lg border border-stone-300 px-2 py-1 text-xs sm:text-sm"
                  />
                  <span className="text-xs text-stone-400">–</span>
                  <input
                    id={`day-end-${row.weekday}`}
                    name={`endTime-${row.weekday}`}
                    type="time"
                    value={row.endTime}
                    onChange={(e) => updateRow(row.weekday, { endTime: e.target.value })}
                    aria-label={`${t(`weekdays.${row.weekday}`)} ${t('barber.endTime')}`}
                    className="rounded-lg border border-stone-300 px-2 py-1 text-xs sm:text-sm"
                  />
                </div>
              )}
            </div>
          ))}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <Check className="h-4 w-4" />
                <span>{t('barber.hoursSaved')}</span>
              </span>
            )}
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="rounded-xl bg-stone-900 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-stone-800 disabled:opacity-50"
            >
              {saveMutation.isPending ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
