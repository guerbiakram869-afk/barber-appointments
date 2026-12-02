import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiFetch } from '../../api/client';
import { BarberCalendarView } from '../../components/BarberCalendarView';
import { WalkInModal } from '../../components/WalkInModal';
import { useAuth } from '../../context/AuthContext';
import type { Appointment, BlockedSlot, WorkingHours } from '../../types/api';
import { getAlgiersDayBoundsIso, getAlgiersTodayStr } from '../../utils/date';

export function CalendarDayPage() {
  const { t } = useTranslation();
  const { barber } = useAuth();
  const queryClient = useQueryClient();

  const [dateStr, setDateStr] = useState<string>(() => getAlgiersTodayStr());
  const [walkInPreset, setWalkInPreset] = useState<{ date: string; time: string } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const bounds = useMemo(() => getAlgiersDayBoundsIso(dateStr), [dateStr]);

  const workingHoursQuery = useQuery({
    queryKey: ['barber', 'working-hours'],
    queryFn: () => apiFetch<{ workingHours: WorkingHours[] }>('/api/barber/working-hours'),
  });

  const appointmentsQuery = useQuery({
    queryKey: ['barber', 'appointments', 'day', dateStr],
    queryFn: () =>
      apiFetch<{ appointments: Appointment[] }>(
        `/api/barber/appointments?from=${encodeURIComponent(bounds.from)}&to=${encodeURIComponent(bounds.to)}`,
      ),
  });

  const blockedQuery = useQuery({
    queryKey: ['barber', 'blocked-slots', 'day', dateStr],
    queryFn: () =>
      apiFetch<{ blockedSlots: BlockedSlot[] }>(
        `/api/barber/blocked-slots?from=${encodeURIComponent(bounds.from)}&to=${encodeURIComponent(bounds.to)}`,
      ),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'CONFIRMED' | 'DECLINED' | 'CANCELLED' }) =>
      apiFetch<{ appointment: Appointment }>(`/api/barber/appointments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['barber', 'appointments'] });
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : t('common.error'));
    },
  });

  return (
    <>
      <BarberCalendarView
        dateStr={dateStr}
        onDateChange={setDateStr}
        slotMinutes={barber?.slotMinutes ?? 30}
        workingHours={workingHoursQuery.data?.workingHours ?? []}
        appointments={appointmentsQuery.data?.appointments ?? []}
        blockedSlots={blockedQuery.data?.blockedSlots ?? []}
        shopName={barber?.shopName ?? ''}
        isLoading={
          workingHoursQuery.isLoading || appointmentsQuery.isLoading || blockedQuery.isLoading
        }
        actionError={actionError}
        isUpdating={statusMutation.isPending}
        onStatusChange={(id, status) => statusMutation.mutate({ id, status })}
        onAddWalkIn={(preset) => setWalkInPreset(preset)}
      />

      <WalkInModal
        key={walkInPreset ? `${walkInPreset.date}-${walkInPreset.time}` : 'closed'}
        open={Boolean(walkInPreset)}
        initialDate={walkInPreset?.date}
        initialTime={walkInPreset?.time}
        onClose={() => setWalkInPreset(null)}
      />
    </>
  );
}
