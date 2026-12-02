import { Store } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useOwnerAuth } from '../../context/OwnerAuthContext';

export function OwnerLoginPage() {
  const { t } = useTranslation();
  const { barber } = useAuth();
  const { owner, login } = useOwnerAuth();
  const navigate = useNavigate();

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
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate('/owner/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-4 sm:py-8">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-900 text-white">
            <Store className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-stone-900">{t('owner.loginTitle')}</h1>
            <p className="text-xs text-stone-500">{t('owner.loginSubtitle')}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="ownerEmail" className="block text-sm font-medium text-stone-700">
              {t('auth.email')}
            </label>
            <input
              id="ownerEmail"
              name="email"
              type="email"
              autoComplete="email"
              dir="ltr"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-stone-900 focus:outline-hidden"
            />
          </div>

          <div>
            <label htmlFor="ownerPassword" className="block text-sm font-medium text-stone-700">
              {t('auth.password')}
            </label>
            <input
              id="ownerPassword"
              name="password"
              type="password"
              autoComplete="current-password"
              dir="ltr"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-stone-900 focus:outline-hidden"
            />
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
            {submitting ? t('common.loading') : t('auth.signIn')}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-stone-600">
          {t('owner.noOwnerAccount')}{' '}
          <Link to="/owner/register" className="font-semibold text-amber-700 hover:underline">
            {t('owner.createShopBtn')}
          </Link>
        </p>
      </div>
    </div>
  );
}
