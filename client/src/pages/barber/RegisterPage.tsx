import { useQuery } from '@tanstack/react-query';
import { Scissors, Store } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useOwnerAuth } from '../../context/OwnerAuthContext';
import type { PublicShopSummary } from '../../types/api';
import { isValidAlgerianPhoneInput } from '../../utils/phone';

export function RegisterPage() {
  const { t } = useTranslation();
  const { barber, register } = useAuth();
  const { owner } = useOwnerAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const invitedShopSlug = searchParams.get('shop')?.trim().toLowerCase() ?? '';

  const [name, setName] = useState('');
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(() =>
    invitedShopSlug ? [invitedShopSlug] : [],
  );
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [slotMinutes, setSlotMinutes] = useState(30);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const shopsQuery = useQuery({
    queryKey: ['public', 'shops'],
    queryFn: () => apiFetch<{ shops: PublicShopSummary[] }>('/api/public/shops'),
  });
  const shops = shopsQuery.data?.shops ?? [];

  if (owner) {
    return <Navigate to="/owner/dashboard" replace />;
  }

  if (barber) {
    return <Navigate to="/dashboard" replace />;
  }

  function toggleShop(slug: string) {
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError(t('booking.nameRequired'));
      return;
    }
    if (selectedSlugs.length === 0) {
      setError(t('auth.chooseAtLeastOneShop'));
      return;
    }
    if (!isValidAlgerianPhoneInput(phone)) {
      setError(t('booking.phoneInvalid'));
      return;
    }
    if (password.length < 8) {
      setError(t('auth.passwordHint'));
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        joinShopSlugs: selectedSlugs,
        slotMinutes,
      });
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-4 sm:py-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 text-white">
            <Scissors className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-stone-900">{t('auth.registerTitle')}</h1>
            <p className="text-xs text-stone-500">{t('auth.registerSubtitle')}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="regName" className="block text-sm font-medium text-stone-700">
              {t('auth.name')}
            </label>
            <input
              id="regName"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-600 focus:outline-hidden"
            />
          </div>

          {/* Choose barbershop(s) where the barber works */}
          <div>
            <span className="block text-sm font-medium text-stone-700">
              {t('auth.chooseShopsLabel')}
            </span>
            {shopsQuery.isLoading ? (
              <div className="mt-1.5 h-16 animate-pulse rounded-xl bg-stone-100" />
            ) : shops.length === 0 ? (
              <p className="mt-1.5 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                {t('auth.noShopsToJoin')}{' '}
                <Link to="/owner/register" className="font-bold underline">
                  {t('nav.ownerRegister')}
                </Link>
              </p>
            ) : (
              <div className="mt-1.5 space-y-2 max-h-48 overflow-y-auto">
                {shops.map((shop) => {
                  const checked = selectedSlugs.includes(shop.slug);
                  return (
                    <label
                      key={shop.id}
                      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 cursor-pointer transition ${
                        checked
                          ? 'border-amber-600 bg-amber-50/70'
                          : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleShop(shop.slug)}
                        className="h-4 w-4 rounded accent-amber-600"
                      />
                      <Store className="h-4 w-4 text-amber-600 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-stone-900 truncate">
                          {shop.name}
                        </div>
                        {shop.address && (
                          <div className="text-xs text-stone-500 truncate">{shop.address}</div>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="regPhone" className="block text-sm font-medium text-stone-700">
                {t('auth.phone')}
              </label>
              <input
                id="regPhone"
                name="phone"
                type="tel"
                autoComplete="tel"
                dir="ltr"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0550123456"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-600 focus:outline-hidden"
              />
            </div>

            <div>
              <label htmlFor="regSlotMinutes" className="block text-sm font-medium text-stone-700">
                {t('auth.slotMinutes')}
              </label>
              <select
                id="regSlotMinutes"
                name="slotMinutes"
                value={slotMinutes}
                onChange={(e) => setSlotMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-amber-600 focus:outline-hidden"
              >
                {[15, 20, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>
                    {m} {t('common.minutes')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="regEmail" className="block text-sm font-medium text-stone-700">
              {t('auth.email')}
            </label>
            <input
              id="regEmail"
              name="email"
              type="email"
              autoComplete="email"
              dir="ltr"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-600 focus:outline-hidden"
            />
          </div>

          <div>
            <label htmlFor="regPassword" className="block text-sm font-medium text-stone-700">
              {t('auth.password')}
            </label>
            <input
              id="regPassword"
              name="password"
              type="password"
              autoComplete="new-password"
              dir="ltr"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-amber-600 focus:outline-hidden"
            />
            <p className="mt-1 text-xs text-stone-500">{t('auth.passwordHint')}</p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || shops.length === 0}
            className="w-full rounded-xl bg-amber-600 px-4 py-3 text-sm font-bold text-white hover:bg-amber-700 disabled:opacity-50 transition"
          >
            {submitting ? t('common.loading') : t('auth.createAccount')}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-stone-600">
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className="font-semibold text-amber-700 hover:underline">
            {t('auth.signIn')}
          </Link>
        </p>
      </div>
    </div>
  );
}
