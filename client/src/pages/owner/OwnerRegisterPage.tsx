import { Store } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useOwnerAuth } from '../../context/OwnerAuthContext';
import { isValidAlgerianPhoneInput } from '../../utils/phone';

export function OwnerRegisterPage() {
  const { t } = useTranslation();
  const { barber } = useAuth();
  const { owner, register } = useOwnerAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopSlug, setShopSlug] = useState('');
  const [address, setAddress] = useState('');
  const [locationUrl, setLocationUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (barber) {
    return <Navigate to="/dashboard" replace />;
  }

  if (owner) {
    return <Navigate to="/owner/dashboard" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError(t('booking.nameRequired'));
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
        shopName: shopName.trim(),
        ...(shopSlug.trim() ? { shopSlug: shopSlug.trim().toLowerCase() } : {}),
        ...(address.trim() ? { address: address.trim() } : {}),
        ...(locationUrl.trim() ? { locationUrl: locationUrl.trim() } : {}),
      });
      navigate('/owner/dashboard');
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
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-900 text-white">
            <Store className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-stone-900">{t('owner.registerTitle')}</h1>
            <p className="text-xs text-stone-500">{t('owner.registerSubtitle')}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label htmlFor="ownerRegName" className="block text-sm font-medium text-stone-700">
              {t('auth.name')}
            </label>
            <input
              id="ownerRegName"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ownerShopName" className="block text-sm font-medium text-stone-700">
              {t('auth.shopName')}
            </label>
            <input
              id="ownerShopName"
              name="shopName"
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ownerShopSlug" className="block text-sm font-medium text-stone-700">
              {t('auth.slug')}
            </label>
            <input
              id="ownerShopSlug"
              name="shopSlug"
              type="text"
              dir="ltr"
              value={shopSlug}
              onChange={(e) => setShopSlug(e.target.value)}
              placeholder="e.g. salon-atlas"
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
            <p className="mt-1 text-xs text-stone-500">{t('auth.slugOptionalHint')}</p>
          </div>

          <div>
            <label htmlFor="ownerShopAddress" className="block text-sm font-medium text-stone-700">
              {t('auth.shopAddress')}
            </label>
            <input
              id="ownerShopAddress"
              name="address"
              type="text"
              maxLength={200}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t('auth.shopAddressPlaceholder')}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ownerShopUrl" className="block text-sm font-medium text-stone-700">
              {t('auth.shopLocationUrl')}
            </label>
            <input
              id="ownerShopUrl"
              name="locationUrl"
              type="url"
              dir="ltr"
              maxLength={500}
              value={locationUrl}
              onChange={(e) => setLocationUrl(e.target.value)}
              placeholder={t('auth.shopLocationUrlPlaceholder')}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ownerRegPhone" className="block text-sm font-medium text-stone-700">
              {t('auth.phone')}
            </label>
            <input
              id="ownerRegPhone"
              name="phone"
              type="tel"
              autoComplete="tel"
              dir="ltr"
              required
              placeholder="0550123456"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ownerRegEmail" className="block text-sm font-medium text-stone-700">
              {t('auth.email')}
            </label>
            <input
              id="ownerRegEmail"
              name="email"
              type="email"
              autoComplete="email"
              dir="ltr"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ownerRegPassword" className="block text-sm font-medium text-stone-700">
              {t('auth.password')}
            </label>
            <input
              id="ownerRegPassword"
              name="password"
              type="password"
              autoComplete="new-password"
              dir="ltr"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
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
            disabled={submitting}
            className="w-full rounded-xl bg-stone-900 px-4 py-3 text-sm font-bold text-white hover:bg-stone-800 disabled:opacity-50 transition"
          >
            {submitting ? t('common.loading') : t('owner.createShopBtn')}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-stone-600">
          {t('owner.haveOwnerAccount')}{' '}
          <Link to="/owner/login" className="font-semibold text-amber-700 hover:underline">
            {t('auth.signIn')}
          </Link>
        </p>
      </div>
    </div>
  );
}
