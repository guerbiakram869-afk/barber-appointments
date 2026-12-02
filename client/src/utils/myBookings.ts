const STORAGE_KEY = 'barberbook_my_bookings';
const MAX_SAVED_BOOKINGS = 10;

export interface SavedBookingAccess {
  id: string;
  token: string;
}

export function getSavedBookings(): SavedBookingAccess[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedBookingAccess =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        item.id.length > 0 &&
        typeof item.token === 'string' &&
        /^[a-f0-9]{64}$/.test(item.token),
    );
  } catch {
    return [];
  }
}

export function saveBookingAccess(id: string, token: string): void {
  if (!id || !/^[a-f0-9]{64}$/.test(token)) return;
  try {
    const existing = getSavedBookings().filter((item) => item.id !== id);
    const next = [{ id, token }, ...existing].slice(0, MAX_SAVED_BOOKINGS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function removeSavedBooking(id: string): void {
  try {
    const next = getSavedBookings().filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}
