import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, ExternalLink, Hourglass, Plus, Store } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import { AppointmentCard } from '../../components/AppointmentCard';
import { WalkInModal } from '../../components/WalkInModal';
import { useAuth } from '../../context/AuthContext';
import type { Appointment, PublicShopSummary } from '../../types/api';
import { getAlgiersDayBoundsIso, getAlgiersTodayStr } from '../../utils/date';

type DashboardTab = 'pending' | 'today' | 'upcoming';

export function DashboardPage() {
  const { t } = useTranslation();
  const { barber } = useAuth();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<DashboardTab>('pending');
  const [selectedShopId, setSelectedShopId] = useState<string>('ALL');
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [applySlug, setApplySlug] = useState('');
  const [applyError, setApplyError] = useState<string | null>(null);

  const memberships = useMemo(() => barber?.memberships ?? [], [barber?.memberships]);
  const approvedMemberships = useMemo(
    () => memberships.filter((m) => m.status === 'APPROVED'),
    [memberships],
  );
  const pendingOrDeclined = useMemo(
    () => memberships.filter((m) => m.status !== 'APPROVED'),
    [memberships],
  );
  const isApproved = approvedMemberships.length > 0;

  const shopsDirectoryQuery = useQuery({
    queryKey: ['public', 'shops'],
    queryFn: () => apiFetch<{ shops: PublicShopSummary[] }>('/api/public/shops'),
  });

  const availableShopsToApply = useMemo(() => {
    const existingIds = new Set(memberships.map((m) => m.shop.id));
    return (shopsDirectoryQuery.data?.shops ?? []).filter((s) => !existingIds.has(s.id));
  }, [shopsDirectoryQuery.data, memberships]);

  const effectiveApplySlug = applySlug || availableShopsToApply[0]?.slug || '';

  const applyShopMutation = useMutation({
    mutationFn: (shopSlug: string) =>
      apiFetch('/api/barber/memberships', {
        method: 'POST',
        body: JSON.stringify({ shopSlug }),
      }),
    onSuccess: () => {
      setApplySlug('');
      setApplyError(null);
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
    onError: (err) => setApplyError(err instanceof Error ? err.message : t('common.error')),
  });

  const todayStr = getAlgiersTodayStr();
  const todayBounds = useMemo(() => getAlgiersDayBoundsIso(todayStr), [todayStr]);

  const appointmentsQuery = useQuery({
    queryKey: ['barber', 'appointments', 'all'],
    queryFn: () => apiFetch<{ appointments: Appointment[] }>('/api/barber/appointments'),
    enabled: isApproved,
    refetchInterval: 15000,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'CONFIRMED' | 'DECLINED' | 'CANCELLED' }) =>
      apiFetch<{ appointment: Appointment }>(`/api/barber/appointments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['barber', 'appointments'] });
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : t('common.error'));
    },
  });

  const appointments = useMemo(() => {
    const list = appointmentsQuery.data?.appointments ?? [];
    if (selectedShopId === 'ALL') return list;
    return list.filter((a) => a.shop?.id === selectedShopId);
  }, [appointmentsQuery.data, selectedShopId]);

  const pendingList = useMemo(
    () => appointments.filter((a) => a.status === 'PENDING'),
    [appointments],
  );

  const todayList = useMemo(() => {
    const startMs = new Date(todayBounds.from).getTime();
    const endMs = new Date(todayBounds.to).getTime();
    return appointments.filter((a) => {
      const aptStart = new Date(a.start).getTime();
      return aptStart >= startMs && aptStart < endMs;
    });
  }, [appointments, todayBounds]);

  const upcomingList = useMemo(() => {
    const todayStartMs = new Date(todayBounds.from).getTime();
    return appointments.filter(
      (a) =>
        new Date(a.start).getTime() >= todayStartMs &&
        (a.status === 'PENDING' || a.status === 'CONFIRMED'),
    );
  }, [appointments, todayBounds]);

  const visibleList = tab === 'pending' ? pendingList : tab === 'today' ? todayList : upcomingList;

  async function handleCopyLink() {
    if (!barber) return;
    const url = `${window.location.origin}/book/${barber.slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleApplySubmit(e: FormEvent) {
    e.preventDefault();
    if (!effectiveApplySlug) return;
    setApplyError(null);
    applyShopMutation.mutate(effectiveApplySlug);
  }

  // Case 1: Barber has NO approved shop yet -> Waiting for Owner Approval view
  if (!isApproved) {
    return (
      <div className="mx-auto max-w-xl space-y-5 py-4">
        <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Hourglass className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-lg font-bold text-stone-900">
                {t('barber.awaitingApprovalTitle')}
              </h1>
              <p className="mt-1 text-sm text-stone-600">{t('barber.awaitingApprovalSubtitle')}</p>
            </div>
          </div>

          {memberships.length > 0 && (
            <div className="space-y-2 border-t border-stone-100 pt-4">
              {memberships.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2">
                    <Store className="h-4 w-4 text-amber-600" />
                    <span className="font-semibold text-sm text-stone-900">{m.shop.name}</span>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      m.status === 'DECLINED'
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {t(`barber.membershipStatus.${m.status}`)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {availableShopsToApply.length > 0 && (
          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-stone-900">{t('barber.requestAnotherShop')}</h2>
            <form onSubmit={handleApplySubmit} className="flex flex-wrap gap-2">
              <select
                value={effectiveApplySlug}
                onChange={(e) => setApplySlug(e.target.value)}
                className="flex-1 min-w-[12rem] rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                {availableShopsToApply.map((s) => (
                  <option key={s.id} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={applyShopMutation.isPending}
                className="rounded-xl bg-stone-900 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-stone-800 disabled:opacity-50"
              >
                {t('barber.applyToShop')}
              </button>
            </form>
            {applyError && <p className="text-xs text-red-600">{applyError}</p>}
          </section>
        )}
      </div>
    );
  }

  // Case 2: Approved barber -> logged directly into Dashboard showing all their shops
  return (
    <div className="space-y-5">
      {/* Approved Barbershops Strip */}
      <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wide text-stone-500 flex items-center gap-1.5">
            <Store className="h-3.5 w-3.5 text-amber-600" />
            <span>{t('barber.myShopsTitle')}</span>
          </h2>

          {availableShopsToApply.length > 0 && (
            <form onSubmit={handleApplySubmit} className="flex items-center gap-1.5">
              <select
                value={effectiveApplySlug}
                onChange={(e) => setApplySlug(e.target.value)}
                aria-label={t('barber.requestAnotherShop')}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs"
              >
                {availableShopsToApply.map((s) => (
                  <option key={s.id} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={applyShopMutation.isPending}
                className="rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1 text-xs font-semibold text-stone-800 hover:bg-stone-100"
              >
                + {t('barber.applyToShop')}
              </button>
            </form>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {approvedMemberships.map((m) => (
            <Link
              key={m.id}
              to={`/shop/${m.shop.slug}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              <Store className="h-3.5 w-3.5 text-emerald-700" />
              <span>{m.shop.name}</span>
              <ExternalLink className="h-3 w-3 opacity-70" />
            </Link>
          ))}
          {pendingOrDeclined.map((m) => (
            <span
              key={m.id}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs text-stone-600"
            >
              <span>{m.shop.name}</span>
              <span className="font-semibold">({t(`barber.membershipStatus.${m.status}`)})</span>
            </span>
          ))}
        </div>
        {applyError && <p className="text-xs text-red-600">{applyError}</p>}
      </section>

      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-stone-800 hover:bg-stone-50"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-600" />
            ) : (
              <Copy className="h-4 w-4 text-amber-600" />
            )}
            <span>{copied ? t('common.copied') : t('common.copyBookingLink')}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setWalkInOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-amber-700 transition"
        >
          <Plus className="h-4 w-4" />
          <span>{t('barber.addWalkIn')}</span>
        </button>
      </div>

      {/* Multi-shop filter pills if barber works at 2+ shops */}
      {approvedMemberships.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedShopId('ALL')}
            className={`rounded-full px-3 py-1 text-xs font-semibold border transition ${
              selectedShopId === 'ALL'
                ? 'border-stone-900 bg-stone-900 text-white'
                : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
            }`}
          >
            {t('barber.allShopsFilter')}
          </button>
          {approvedMemberships.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedShopId(m.shop.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold border transition ${
                selectedShopId === m.shop.id
                  ? 'border-stone-900 bg-stone-900 text-white'
                  : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
              }`}
            >
              {m.shop.name}
            </button>
          ))}
        </div>
      )}

      {/* Tabs: Today / Upcoming / Pending */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-stone-200/70 p-1">
        {(
          [
            { key: 'today', label: `${t('barber.tabs.today')} (${todayList.length})` },
            { key: 'upcoming', label: `${t('barber.tabs.upcoming')} (${upcomingList.length})` },
            { key: 'pending', label: `${t('barber.tabs.pending')} (${pendingList.length})` },
          ] as const
        ).map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`rounded-lg py-2 px-2 text-xs sm:text-sm font-semibold transition ${
                active ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      {/* Appointments List */}
      {appointmentsQuery.isLoading ? (
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-2xl bg-stone-200" />
          <div className="h-28 animate-pulse rounded-2xl bg-stone-200" />
        </div>
      ) : appointmentsQuery.isError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
          {t('common.error')}
        </div>
      ) : visibleList.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          {t('barber.noAppointments')}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleList.map((apt) => (
            <AppointmentCard
              key={apt.id}
              appointment={apt}
              shopName={apt.shop?.name ?? barber?.shopName ?? ''}
              isUpdating={statusMutation.isPending}
              onStatusChange={(id, status) => statusMutation.mutate({ id, status })}
            />
          ))}
        </div>
      )}

      <WalkInModal open={walkInOpen} onClose={() => setWalkInOpen(false)} />
    </div>
  );
}
