import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import type { OwnerShop } from '../../types/api';

export function OwnerDashboardPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [copiedShop, setCopiedShop] = useState(false);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [draftPhone, setDraftPhone] = useState<string | null>(null);
  const [draftAddress, setDraftAddress] = useState<string | null>(null);
  const [draftUrl, setDraftUrl] = useState<string | null>(null);
  const [shopError, setShopError] = useState<string | null>(null);
  const [shopSaved, setShopSaved] = useState(false);

  const shopQuery = useQuery({
    queryKey: ['owner', 'shop'],
    queryFn: () => apiFetch<{ shop: OwnerShop }>('/api/owner/shop'),
    refetchInterval: 10000,
  });

  const statusMutation = useMutation({
    mutationFn: ({
      membershipId,
      status,
    }: {
      membershipId: string;
      status: 'APPROVED' | 'DECLINED';
    }) =>
      apiFetch(`/api/owner/barbers/${membershipId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['owner', 'shop'] });
      void queryClient.invalidateQueries({ queryKey: ['public'] });
    },
  });

  const updateShopMutation = useMutation({
    mutationFn: (payload: { name: string; phone?: string; address: string; locationUrl: string }) =>
      apiFetch<{ shop: OwnerShop }>('/api/owner/shop', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      queryClient.setQueryData(['owner', 'shop'], res);
      void queryClient.invalidateQueries({ queryKey: ['public'] });
      setDraftName(null);
      setDraftPhone(null);
      setDraftAddress(null);
      setDraftUrl(null);
      setShopError(null);
      setShopSaved(true);
      setTimeout(() => setShopSaved(false), 2500);
    },
    onError: (err) => setShopError(err instanceof Error ? err.message : t('common.error')),
  });

  if (shopQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-2xl bg-stone-200" />
        <div className="h-44 animate-pulse rounded-2xl bg-stone-200" />
      </div>
    );
  }

  const shop = shopQuery.data?.shop;
  if (!shop) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
        {t('common.error')}
      </div>
    );
  }

  const pendingMembers = shop.memberships.filter((m) => m.status === 'PENDING');
  const approvedMembers = shop.memberships.filter((m) => m.status === 'APPROVED');
  const shopUrl = `${window.location.origin}/shop/${shop.slug}`;

  const shopName = draftName ?? shop.name;
  const shopPhone = draftPhone ?? shop.phone ?? '';
  const shopAddress = draftAddress ?? shop.address ?? '';
  const shopUrlVal = draftUrl ?? shop.locationUrl ?? '';

  async function copyShopLink() {
    await navigator.clipboard.writeText(shopUrl);
    setCopiedShop(true);
    setTimeout(() => setCopiedShop(false), 2000);
  }

  function handleSaveShop(e: FormEvent) {
    e.preventDefault();
    setShopError(null);
    updateShopMutation.mutate({
      name: shopName.trim(),
      ...(shopPhone.trim() ? { phone: shopPhone.trim() } : {}),
      address: shopAddress.trim(),
      locationUrl: shopUrlVal.trim(),
    });
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Shop Public Link */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-bold text-stone-900">{shop.name}</h1>
          <Link
            to={`/shop/${shop.slug}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            <span>{t('barber.openShopPage')}</span>
            <ExternalLink className="h-3.5 w-3.5 text-amber-600" />
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <code
            dir="ltr"
            className="flex-1 truncate rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-700"
          >
            {shopUrl}
          </code>
          <button
            type="button"
            onClick={() => void copyShopLink()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-amber-700"
          >
            {copiedShop ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copiedShop ? t('common.copied') : t('barber.copyShopLink')}</span>
          </button>
        </div>
      </section>

      {/* Pending Barber Requests */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-4">
        <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
          <Users className="h-4 w-4 text-amber-600" />
          <span>
            {t('owner.pendingRequestsTitle')} ({pendingMembers.length})
          </span>
        </h2>

        {pendingMembers.length === 0 ? (
          <p className="rounded-xl bg-stone-50 p-4 text-center text-sm text-stone-500">
            {t('owner.noPendingRequests')}
          </p>
        ) : (
          <div className="space-y-2.5">
            {pendingMembers.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5"
              >
                <div>
                  <div className="font-bold text-sm text-stone-900">{m.barber.name}</div>
                  <div className="text-xs text-stone-600 flex flex-wrap gap-2 mt-0.5">
                    <span dir="ltr">{m.barber.phone}</span>
                    <span>•</span>
                    <span dir="ltr">{m.barber.email}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({ membershipId: m.id, status: 'DECLINED' })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>{t('owner.declineBarber')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({ membershipId: m.id, status: 'APPROVED' })
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{t('owner.approveBarber')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Approved Barbers */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-4">
        <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-emerald-600" />
          <span>
            {t('owner.approvedBarbersTitle')} ({approvedMembers.length})
          </span>
        </h2>

        {approvedMembers.length === 0 ? (
          <p className="rounded-xl bg-stone-50 p-4 text-center text-sm text-stone-500">
            {t('owner.noApprovedBarbers')}
          </p>
        ) : (
          <div className="space-y-2">
            {approvedMembers.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 p-3.5"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                    <User className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="font-semibold text-sm text-stone-900">{m.barber.name}</div>
                    <div className="text-xs text-stone-500 flex flex-wrap gap-2">
                      <span dir="ltr">{m.barber.phone}</span>
                      <span>•</span>
                      <span>{t('booking.servicesCount', { count: m.barber._count.services })}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/owner/barbers/${m.barber.id}/calendar`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
                  >
                    <Calendar className="h-3.5 w-3.5 text-amber-600" />
                    <span>{t('barber.openCalendar')}</span>
                  </Link>
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({ membershipId: m.id, status: 'DECLINED' })
                    }
                    className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-600 hover:bg-red-50 hover:text-red-700"
                  >
                    {t('owner.removeBarber')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Shop Details & Location */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-amber-600" />
          <h2 className="text-base font-bold text-stone-900">{t('owner.shopDetailsTitle')}</h2>
        </div>

        <form onSubmit={handleSaveShop} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ownerEditName" className="block text-xs font-medium text-stone-600">
                {t('auth.shopName')}
              </label>
              <input
                id="ownerEditName"
                type="text"
                required
                value={shopName}
                onChange={(e) => {
                  setShopSaved(false);
                  setDraftName(e.target.value);
                }}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ownerEditPhone" className="block text-xs font-medium text-stone-600">
                {t('auth.phone')}
              </label>
              <input
                id="ownerEditPhone"
                type="tel"
                dir="ltr"
                value={shopPhone}
                onChange={(e) => {
                  setShopSaved(false);
                  setDraftPhone(e.target.value);
                }}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ownerEditAddress" className="block text-xs font-medium text-stone-600">
              {t('auth.shopAddress')}
            </label>
            <input
              id="ownerEditAddress"
              type="text"
              maxLength={200}
              value={shopAddress}
              onChange={(e) => {
                setShopSaved(false);
                setDraftAddress(e.target.value);
              }}
              placeholder={t('auth.shopAddressPlaceholder')}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ownerEditUrl" className="block text-xs font-medium text-stone-600">
              {t('auth.shopLocationUrl')}
            </label>
            <input
              id="ownerEditUrl"
              type="url"
              dir="ltr"
              maxLength={500}
              value={shopUrlVal}
              onChange={(e) => {
                setShopSaved(false);
                setDraftUrl(e.target.value);
              }}
              placeholder={t('auth.shopLocationUrlPlaceholder')}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
            />
          </div>

          {shopError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {shopError}
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            {shopSaved && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <Check className="h-4 w-4" />
                <span>{t('owner.shopSaved')}</span>
              </span>
            )}
            <button
              type="submit"
              disabled={updateShopMutation.isPending}
              className="rounded-xl bg-stone-900 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-stone-800 disabled:opacity-50"
            >
              {updateShopMutation.isPending ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
