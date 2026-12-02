import { Scissors } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet } from 'react-router-dom';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useAuth } from '../context/AuthContext';
import { useOwnerAuth } from '../context/OwnerAuthContext';

export function PublicLayout() {
  const { t } = useTranslation();
  const { barber } = useAuth();
  const { owner } = useOwnerAuth();

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-bold text-stone-900 shrink-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-600 text-white">
              <Scissors className="h-4 w-4" />
            </span>
            <span className="text-base tracking-tight">{t('appName')}</span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
            <LanguageSwitcher />
            {barber ? (
              <Link
                to="/dashboard"
                className="whitespace-nowrap shrink-0 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                {t('nav.dashboard')}
              </Link>
            ) : owner ? (
              <Link
                to="/owner/dashboard"
                className="whitespace-nowrap shrink-0 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
              >
                {t('nav.ownerDashboard')}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="whitespace-nowrap shrink-0 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to="/owner/login"
                  className="whitespace-nowrap shrink-0 rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                >
                  {t('nav.ownerLogin')}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
