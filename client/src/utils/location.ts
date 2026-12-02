export function getShopMapHref(
  address?: string | null,
  locationUrl?: string | null,
): string | null {
  if (locationUrl && locationUrl.trim().length > 0) {
    return locationUrl.trim();
  }
  if (address && address.trim().length > 0) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
  }
  return null;
}
