/**
 * "3 units available" for a listing that covers several identical apartments in one building.
 * Mirrors the server's rules (IleSure_Backend/src/utils/listingUnits.ts) for display.
 */
export interface ListingUnits {
  /** Apartments the listing covers. At least 1. */
  total: number;
  /** Apartments still free. Between 0 and total. */
  available: number;
}

type UnitFields = { totalUnits?: unknown; availableUnits?: unknown; propertyType?: unknown } | null | undefined;

const whole = (value: unknown): number | null => {
  if (value === undefined || value === null || value === '') return null;
  const n = Math.floor(Number(value));
  return Number.isFinite(n) ? n : null;
};

/** Counts for a listing as the API returned it. Listings from before units existed are 1 of 1. */
export function unitsOf(listing: UnitFields): ListingUnits {
  if (!listing || String(listing.propertyType ?? '').toLowerCase() === 'shortlet') return { total: 1, available: 1 };
  const total = Math.max(whole(listing.totalUnits) ?? 1, 1);
  const rawAvailable = whole(listing.availableUnits);
  const available = rawAvailable === null ? total : Math.min(Math.max(rawAvailable, 0), total);
  return { total, available };
}

/**
 * The label renters see, or null when there is nothing worth saying: an ordinary single
 * apartment, or a multi-unit listing with none left (which shows as booked instead).
 */
export function unitsLabel(listing: UnitFields): string | null {
  const { total, available } = unitsOf(listing);
  if (total <= 1 || available < 1) return null;
  if (available === 1) return 'Only 1 unit left';
  return `${available} units available`;
}
