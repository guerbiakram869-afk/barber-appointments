import { useQuery } from '@tanstack/react-query';
import { Clock, ExternalLink, MapPin, Phone, Scissors, User, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import { BarberBookingFlow } from '../../components/BarberBookingFlow';
import type { PublicBarber, PublicShop } from '../../types/api';
import { getShopMapHref } from '../../utils/location';
import { toTelHref } from '../../utils/phone';

export function BookBarberPage() {
  const { slug = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useTranslation();
  const requestedShopSlug = searchParams.get('shop');

  const barberQuery = useQuery({
    queryKey: ['public', 'barber', slug],
    queryFn: () => apiFetch<{ barber: PublicBarber }>(`/api/public/barbers/${slug}`),
    enabled: Boolean(slug),
    retry: false,
  });

  // Fallback: if /book/:slug matches a Shop slug (e.g. /book/salon-atlas), redirect to /shop/:slug
  const shopFallbackQuery = useQuery({
    queryKey: ['public', 'shop-fallback', slug],
    queryFn: () => apiFetch<{ shop: PublicShop }>(`/api/public/shops/${slug}`),
    enabled: Boolean(slug && barberQuery.isError),
    retry: false,
  });

  if (barberQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-2xl bg-stone-200" />
        <div className="h-44 animate-pulse rounded-2xl bg-stone-200" />
        <div className="h-36 animate-pulse rounded-2xl bg-stone-200" />
      </div>
    );
  }

  if (barberQuery.isError && shopFallbackQuery.isSuccess && shopFallbackQuery.data?.shop) {
    return <Navigate to={`/shop/${shopFallbackQuery.data.shop.slug}`} replace />;
  }

  if (barberQuery.isError && shopFallbackQuery.isLoading) {
    return <div className="h-28 animate-pulse rounded-2xl bg-stone-200" />;
  }

  const barber = barberQuery.data?.barber;

  if (!barber) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center">
        <Scissors className="mx-auto h-8 w-8 text-stone-400" />
        <h1 className="mt-3 text-lg font-bold text-stone-900">{t('booking.barberNotFound')}</h1>
      </div>
    );
  }

  const approvedShops = barber.approvedShops ?? (barber.shop ? [barber.shop] : []);
  const activeShop =
    (requestedShopSlug && approvedShops.find((s) => s.slug === requestedShopSlug)) ||
    (requestedShopSlug && barber.shop?.slug === requestedShopSlug ? barber.shop : null) ||
    barber.shop ||
    approvedShops[0] ||
    null;

  const displayShopName = activeShop?.name ?? barber.shopName;
  const displayShopAddress = activeShop?.address ?? barber.shop?.address;
  const displayShopLocationUrl = activeShop?.locationUrl ?? barber.shop?.locationUrl;
  const mapHref = getShopMapHref(displayShopAddress, displayShopLocationUrl);
  const siblingBarbers =
    barber.shop && (!activeShop || activeShop.slug === barber.shop.slug)
      ? (barber.shop.barbers ?? [])
      : [];

  return (
    <div className="space-y-6 pb-8">
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-stone-900">{displayShopName}</h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-stone-600">
              <User className="h-4 w-4 text-amber-600" />
              <span>{t('booking.withBarber', { name: barber.name })}</span>
            </p>
            {(displayShopAddress || displayShopLocationUrl) && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                {displayShopAddress && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-amber-600" />
                    <span>{displayShopAddress}</span>
                  </span>
                )}
                {mapHref && (
                  <a
                    href={mapHref}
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
          <a
            href={toTelHref(barber.phone)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
          >
            <Phone className="h-3.5 w-3.5 text-amber-600" />
            <span dir="ltr">{barber.phone}</span>
          </a>
        </div>

        {approvedShops.length > 1 && (
          <div className="mt-4 border-t border-stone-100 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              {approvedShops.map((shopItem) => (
                <button
                  key={shopItem.id}
                  type="button"
                  onClick={() => setSearchParams({ shop: shopItem.slug }, { replace: true })}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    activeShop?.slug === shopItem.slug
                      ? 'bg-amber-600 text-white'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {shopItem.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {siblingBarbers.length > 1 && barber.shop && (
          <div className="mt-4 border-t border-stone-100 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500">
                <Users className="h-3.5 w-3.5" />
                <span>{t('booking.switchBarber')}:</span>
              </span>
              {siblingBarbers.map((b) => (
                <Link
                  key={b.id}
                  to={activeShop ? `/book/${b.slug}?shop=${activeShop.slug}` : `/book/${b.slug}`}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    b.slug === barber.slug
                      ? 'bg-stone-900 text-white'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {b.name}
                </Link>
              ))}
            </div>
          </div>
        )}

        <p className="mt-3 flex items-center gap-1.5 text-xs text-stone-500">
          <Clock className="h-3.5 w-3.5" />
          <span>{t('common.timezoneNote')}</span>
        </p>
      </section>

      <BarberBookingFlow
        key={`${barber.id}:${activeShop?.slug ?? ''}`}
        barber={barber}
        shopSlug={activeShop?.slug}
      />
    </div>
  );
}
