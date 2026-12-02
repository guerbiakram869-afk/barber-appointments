import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useOwnerAuth } from '../context/OwnerAuthContext';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { barber, isLoading: barberLoading } = useAuth();
  const { owner, isLoading: ownerLoading } = useOwnerAuth();
  const { t } = useTranslation();

  if (barberLoading || ownerLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-stone-500">
        {t('common.loading')}
      </div>
    );
  }

  if (owner) {
    return <Navigate to="/owner/dashboard" replace />;
  }

  if (!barber) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
