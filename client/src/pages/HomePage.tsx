import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ExternalLink, MapPin, Store, User } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { MyBookingsSection } from '../components/MyBookingsSection';
import type { PublicShopSummary } from '../types/api';
import { getShopMapHref } from '../utils/location';

export function HomePage() {
  const { t } = useTranslation();
  const websiteUrl = new URL('/', window.location.origin).toString();

  const shopsQuery = useQuery({
    queryKey: ['public', 'shops'],
    queryFn: () => apiFetch<{ shops: PublicShopSummary[] }>('/api/public/shops'),
  });

  const shops = shopsQuery.data?.shops ?? [];

  return (
    <div className="space-y-8 py-4 sm:py-6">
      <MyBookingsSection />

      <section className="flex items-center justify-between gap-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-stone-900">{t('home.qrTitle')}</h2>
          <p className="mt-1 text-sm text-stone-600">{t('home.qrSubtitle')}</p>
          <p className="mt-2 truncate text-xs font-medium text-amber-700">{new URL(websiteUrl).host}</p>
        </div>
        <div className="shrink-0 rounded-xl border border-stone-100 bg-white p-2">
          <QRCodeSVG value={websiteUrl} size={112} level="M" includeMargin title={t('home.qrTitle')} />
        </div>
      </section>

      {/* Registered Barbershops Directory */}
      <section className="space-y-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900">{t('home.shopsTitle')}</h1>
          <p className="mt-0.5 text-sm text-stone-600">{t('home.shopsSubtitle')}</p>
        </div>

        {shopsQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-3">
            <div className="h-32 animate-pulse rounded-2xl bg-stone-200" />
          </div>
        ) : shopsQuery.isError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 flex items-center justify-between gap-3 text-sm text-red-700">
            <span>{t('common.error')}</span>
            <button
              type="button"
              onClick={() => void shopsQuery.refetch()}
              className="font-semibold underline"
            >
              {t('common.retry')}
            </button>
          </div>
        ) : shops.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-500">
            {t('home.noShops')}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {shops.map((shop) => (
              <div
                key={shop.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Store className="h-4 w-4 text-amber-600" />
                      <h3 className="text-base sm:text-lg font-bold text-stone-900">{shop.name}</h3>
                    </div>
                    {(shop.address || shop.locationUrl) && (
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                        {shop.address && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-amber-600" />
                            <span>{shop.address}</span>
                          </span>
                        )}
                        {getShopMapHref(shop.address, shop.locationUrl) && (
                          <a
                            href={getShopMapHref(shop.address, shop.locationUrl)!}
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

                  <Link
                    to={`/shop/${shop.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-800 transition"
                  >
                    <span>{t('home.viewShop')}</span>
                    <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                  </Link>
                </div>

                {shop.barbers.length > 0 && (
                  <div className="flex flex-wrap gap-2 border-t border-stone-100 pt-3">
                    {shop.barbers.map((barber) => (
                      <Link
                        key={barber.id}
                        to={`/shop/${shop.slug}?barber=${barber.slug}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-800 hover:border-amber-600 hover:bg-amber-50 transition"
                      >
                        <User className="h-3.5 w-3.5 text-amber-600" />
                        <span>{barber.name}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
