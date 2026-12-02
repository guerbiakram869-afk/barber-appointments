import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Scissors, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { apiFetch } from '../../api/client';
import type { Service } from '../../types/api';

export function ServicesSection() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [price, setPrice] = useState(600);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDuration, setEditDuration] = useState(30);
  const [editPrice, setEditPrice] = useState(600);
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['barber', 'services'],
    queryFn: () => apiFetch<{ services: Service[] }>('/api/barber/services'),
  });

  function invalidateAll() {
    void queryClient.invalidateQueries({ queryKey: ['barber', 'services'] });
    void queryClient.invalidateQueries({ queryKey: ['public'] });
  }

  const createMutation = useMutation({
    mutationFn: (payload: { name: string; durationMinutes: number; price: number }) =>
      apiFetch<{ service: Service }>('/api/barber/services', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setName('');
      setDurationMinutes(30);
      setPrice(600);
      setError(null);
      invalidateAll();
    },
    onError: (err) => setError(err instanceof Error ? err.message : t('common.error')),
  });

  const patchMutation = useMutation({
    mutationFn: ({
      id,
      ...payload
    }: {
      id: string;
      name?: string;
      durationMinutes?: number;
      price?: number;
      isActive?: boolean;
    }) =>
      apiFetch<{ service: Service }>(`/api/barber/services/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setEditingId(null);
      setError(null);
      invalidateAll();
    },
    onError: (err) => setError(err instanceof Error ? err.message : t('common.error')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ ok: boolean }>(`/api/barber/services/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setError(null);
      invalidateAll();
    },
    onError: (err) => setError(err instanceof Error ? err.message : t('common.error')),
  });

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return;
    createMutation.mutate({
      name: name.trim(),
      durationMinutes,
      price,
    });
  }

  function startEdit(svc: Service) {
    setEditingId(svc.id);
    setEditName(svc.name);
    setEditDuration(svc.durationMinutes);
    setEditPrice(svc.price);
    setError(null);
  }

  function saveEdit(id: string) {
    if (editName.trim().length < 2) return;
    patchMutation.mutate({
      id,
      name: editName.trim(),
      durationMinutes: editDuration,
      price: editPrice,
    });
  }

  const services = query.data?.services ?? [];

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-4">
      <div className="flex items-center gap-2">
        <Scissors className="h-4 w-4 text-amber-600" />
        <h2 className="text-base font-bold text-stone-900">{t('barber.servicesTitle')}</h2>
      </div>

      {/* Add Service Form */}
      <form
        onSubmit={handleAdd}
        className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end rounded-xl bg-stone-50 border border-stone-200 p-3"
      >
        <div className="sm:col-span-5">
          <label htmlFor="svcName" className="block text-xs font-medium text-stone-600 mb-1">
            {t('barber.serviceName')}
          </label>
          <input
            id="svcName"
            name="name"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('barber.serviceName')}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-3">
          <label htmlFor="svcDuration" className="block text-xs font-medium text-stone-600 mb-1">
            {t('barber.duration')}
          </label>
          <input
            id="svcDuration"
            name="durationMinutes"
            type="number"
            dir="ltr"
            required
            min={5}
            max={240}
            step={5}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="svcPrice" className="block text-xs font-medium text-stone-600 mb-1">
            {t('barber.price')}
          </label>
          <input
            id="svcPrice"
            name="price"
            type="number"
            dir="ltr"
            required
            min={0}
            step={50}
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="sm:col-span-2 h-[38px] inline-flex items-center justify-center gap-1 rounded-lg bg-amber-600 px-3 py-2 text-xs sm:text-sm font-bold text-white hover:bg-amber-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          <span>{t('common.add')}</span>
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {query.isLoading ? (
        <div className="h-24 animate-pulse rounded-xl bg-stone-100" />
      ) : services.length === 0 ? (
        <p className="text-sm text-stone-500 text-center py-4">{t('barber.noServicesYet')}</p>
      ) : (
        <div className="space-y-2">
          {services.map((svc) => {
            const isEditing = editingId === svc.id;
            const isActive = svc.isActive !== false;

            if (isEditing) {
              return (
                <div
                  key={svc.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-xl border border-amber-300 bg-amber-50/40 p-3"
                >
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="sm:col-span-5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                  <input
                    type="number"
                    dir="ltr"
                    min={5}
                    max={240}
                    value={editDuration}
                    onChange={(e) => setEditDuration(Number(e.target.value))}
                    className="sm:col-span-2 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                  <input
                    type="number"
                    dir="ltr"
                    min={0}
                    value={editPrice}
                    onChange={(e) => setEditPrice(Number(e.target.value))}
                    className="sm:col-span-2 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                  <div className="sm:col-span-3 flex gap-1.5 justify-end">
                    <button
                      type="button"
                      onClick={() => saveEdit(svc.id)}
                      className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      {t('common.save')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700"
                    >
                      {t('common.cancel')}
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={svc.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 px-3.5 py-2.5"
              >
                <div>
                  <div
                    className={`font-semibold text-sm ${isActive ? 'text-stone-900' : 'text-stone-400 line-through'}`}
                  >
                    {svc.name}
                  </div>
                  <div className="text-xs text-stone-500">
                    {svc.durationMinutes} {t('common.minutes')} • {svc.price} {t('common.currency')}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => patchMutation.mutate({ id: svc.id, isActive: !isActive })}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold border ${
                      isActive
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-stone-200 bg-stone-100 text-stone-500'
                    }`}
                  >
                    {isActive ? t('barber.active') : t('barber.inactive')}
                  </button>

                  <button
                    type="button"
                    onClick={() => startEdit(svc)}
                    className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                    aria-label={t('common.edit')}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(svc.id)}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                    aria-label={t('common.delete')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
