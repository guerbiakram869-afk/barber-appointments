import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useOwnerAuth } from '../context/OwnerAuthContext';

export function OwnerProtectedRoute({ children }: { children: ReactNode }) {
  const { owner, isLoading: ownerLoading } = useOwnerAuth();
  const { barber, isLoading: barberLoading } = useAuth();
  const { t } = useTranslation();

  if (ownerLoading || barberLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-stone-500">
        {t('common.loading')}
      </div>
    );
  }

  if (barber) {
    return <Navigate to="/dashboard" replace />;
  }

  if (!owner) {
    return <Navigate to="/owner/login" replace />;
  }

  return <>{children}</>;
}
