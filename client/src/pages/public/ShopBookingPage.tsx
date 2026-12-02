import { useQuery } from '@tanstack/react-query';
import { Clock, ExternalLink, MapPin, Phone, Scissors, User } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import { BarberBookingFlow } from '../../components/BarberBookingFlow';
import type { PublicShop } from '../../types/api';
import { getShopMapHref } from '../../utils/location';
import { toTelHref } from '../../utils/phone';

export function ShopBookingPage() {
  const { shopSlug = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useTranslation();
  const [selectedBarberId, setSelectedBarberId] = useState<string | null>(null);
  const barberSlugParam = searchParams.get('barber');

  const shopQuery = useQuery({
    queryKey: ['public', 'shop', shopSlug],
    queryFn: () => apiFetch<{ shop: PublicShop }>(`/api/public/shops/${shopSlug}`),
    enabled: Boolean(shopSlug),
    retry: false,
  });

  if (shopQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-2xl bg-stone-200" />
        <div className="h-32 animate-pulse rounded-2xl bg-stone-200" />
        <div className="h-44 animate-pulse rounded-2xl bg-stone-200" />
      </div>
    );
  }

  const shop = shopQuery.data?.shop;

  if (shopQuery.isError || !shop) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center">
        <Scissors className="mx-auto h-8 w-8 text-stone-400" />
        <h1 className="mt-3 text-lg font-bold text-stone-900">{t('booking.shopNotFound')}</h1>
      </div>
    );
  }

  const selectedBarber =
    (selectedBarberId && shop.barbers.find((b) => b.id === selectedBarberId)) ||
    (barberSlugParam && shop.barbers.find((b) => b.slug === barberSlugParam)) ||
    shop.barbers[0] ||
    null;

  return (
    <div className="space-y-6 pb-8">
      {/* Shop Header */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-stone-900">{shop.name}</h1>
            {(shop.address || shop.locationUrl) && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-stone-600">
                {shop.address && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-amber-600 shrink-0" />
                    <span>{shop.address}</span>
                  </span>
                )}
                {getShopMapHref(shop.address, shop.locationUrl) && (
                  <a
                    href={getShopMapHref(shop.address, shop.locationUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline"
                  >
                    <span>{t('barber.openInMaps')}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </div>
          {shop.phone && (
            <a
              href={toTelHref(shop.phone)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
            >
              <Phone className="h-3.5 w-3.5 text-amber-600" />
              <span dir="ltr">{shop.phone}</span>
            </a>
          )}
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-stone-500">
          <Clock className="h-3.5 w-3.5" />
          <span>{t('common.timezoneNote')}</span>
        </p>
      </section>

      {/* Choose Barber */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-stone-900">{t('booking.chooseBarber')}</h2>
        {shop.barbers.length === 0 ? (
          <p className="mt-3 text-sm text-stone-500">{t('booking.noBarbersInShop')}</p>
        ) : (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {shop.barbers.map((barber) => {
              const active = barber.id === selectedBarber?.id;
              return (
                <button
                  key={barber.id}
                  type="button"
                  onClick={() => {
                    setSelectedBarberId(barber.id);
                    setSearchParams({ barber: barber.slug }, { replace: true });
                  }}
                  className={`flex items-center justify-between rounded-xl border p-3.5 text-start transition ${
                    active
                      ? 'border-amber-600 bg-amber-50/70 ring-1 ring-amber-600'
                      : 'border-stone-200 bg-white hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                        active ? 'bg-amber-600 text-white' : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      <User className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="font-semibold text-stone-900">{barber.name}</div>
                      <div className="text-xs text-stone-500">
                        {t('booking.servicesCount', { count: barber.services.length })}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Selected Barber's Calendar & Slots */}
      {selectedBarber && (
        <BarberBookingFlow key={selectedBarber.id} barber={selectedBarber} shopSlug={shop.slug} />
      )}
    </div>
  );
}
