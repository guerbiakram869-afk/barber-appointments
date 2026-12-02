import { CalendarDays, LayoutDashboard, LogOut, Scissors, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useAuth } from '../context/AuthContext';

export function BarberLayout() {
  const { t } = useTranslation();
  const { barber, logout } = useAuth();
  const navigate = useNavigate();

  const approvedCount = (barber?.memberships ?? []).filter((m) => m.status === 'APPROVED').length;

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition ${
      isActive
        ? 'bg-stone-900 text-white'
        : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
    }`;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3">
          <Link
            to="/dashboard"
            className="flex items-center gap-2 font-bold text-stone-900 min-w-0"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-600 text-white">
              <Scissors className="h-4 w-4" />
            </span>
            <div className="truncate">
              <div className="text-sm font-bold leading-tight truncate">
                {barber?.name ?? t('appName')}
              </div>
              <div className="text-[11px] font-normal text-stone-500 truncate">
                {approvedCount > 0 ? barber?.shopName : t('barber.awaitingApprovalTitle')}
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

        {approvedCount > 0 && (
          <nav className="mx-auto flex max-w-5xl items-center gap-1.5 border-t border-stone-100 px-4 py-2 overflow-x-auto">
            <NavLink to="/dashboard" className={navLinkClass}>
              <LayoutDashboard className="h-4 w-4" />
              <span>{t('nav.dashboard')}</span>
            </NavLink>
            <NavLink to="/calendar" className={navLinkClass}>
              <CalendarDays className="h-4 w-4" />
              <span>{t('nav.calendar')}</span>
            </NavLink>
            <NavLink to="/settings" className={navLinkClass}>
              <Settings className="h-4 w-4" />
              <span>{t('nav.settings')}</span>
            </NavLink>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5">
        <Outlet />
      </main>
    </div>
  );
}
