import { Check, Copy, Link as LinkIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { BlockedSlotsSection } from './BlockedSlotsSection';
import { ServicesSection } from './ServicesSection';
import { WorkingHoursSection } from './WorkingHoursSection';

export function SettingsPage() {
  const { t } = useTranslation();
  const { barber } = useAuth();
  const [copiedTarget, setCopiedTarget] = useState<'barber' | 'shop' | null>(null);

  const personalUrl = barber ? `${window.location.origin}/book/${barber.slug}` : '';
  const shopUrl = barber?.shop ? `${window.location.origin}/shop/${barber.shop.slug}` : '';

  async function copyLink(url: string, target: 'barber' | 'shop') {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopiedTarget(target);
    setTimeout(() => setCopiedTarget(null), 2000);
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Booking Links Card */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <LinkIcon className="h-4 w-4 text-amber-600" />
          <h1 className="text-base font-bold text-stone-900">{t('barber.bookingLinksTitle')}</h1>
        </div>

        <div className="space-y-3">
          <div>
            <p className="text-xs font-medium text-stone-500">{t('barber.personalLinkLabel')}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <code
                dir="ltr"
                className="flex-1 truncate rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-700"
              >
                {personalUrl}
              </code>
              <button
                type="button"
                onClick={() => void copyLink(personalUrl, 'barber')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-amber-700"
              >
                {copiedTarget === 'barber' ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                <span>
                  {copiedTarget === 'barber' ? t('common.copied') : t('common.copyBookingLink')}
                </span>
              </button>
            </div>
          </div>

          {shopUrl && (
            <div>
              <p className="text-xs font-medium text-stone-500">{t('barber.shopLinkLabel')}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <code
                  dir="ltr"
                  className="flex-1 truncate rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-700"
                >
                  {shopUrl}
                </code>
                <button
                  type="button"
                  onClick={() => void copyLink(shopUrl, 'shop')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-stone-800 hover:bg-stone-50"
                >
                  {copiedTarget === 'shop' ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4 text-stone-600" />
                  )}
                  <span>
                    {copiedTarget === 'shop' ? t('common.copied') : t('barber.copyShopLink')}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <WorkingHoursSection />
      <ServicesSection />
      <BlockedSlotsSection />
    </div>
  );
}
