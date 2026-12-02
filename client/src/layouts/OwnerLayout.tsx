import { LogOut, Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useOwnerAuth } from '../context/OwnerAuthContext';

export function OwnerLayout() {
  const { t } = useTranslation();
  const { owner, shop, logout } = useOwnerAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/owner/login');
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3">
          <Link
            to="/owner/dashboard"
            className="flex items-center gap-2 font-bold text-stone-900 min-w-0"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-stone-900 text-white">
              <Store className="h-4 w-4" />
            </span>
            <div className="truncate">
              <div className="text-sm font-bold leading-tight truncate">
                {shop?.name ?? t('owner.portalTitle')}
              </div>
              <div className="text-[11px] font-normal text-stone-500 truncate">
                {t('owner.portalTitle')} • {owner?.name}
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              title={t('nav.logout')}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('nav.logout')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
