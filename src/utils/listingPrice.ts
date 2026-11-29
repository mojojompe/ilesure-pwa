import { getListingShortletTiers, formatShortletTier } from './shortlet';

export function isShortletListing(listing: any): boolean {
  return listing?.propertyType?.toLowerCase() === 'shortlet';
}

/**
 * One short price for a compact listing tile or row. Shortlets have no yearly rent, so reading
 * only rentAnnual left them blank; they show their cheapest rate instead ("from ₦45,000/day").
 */
export function compactListingPrice(listing: any): string {
  if (isShortletListing(listing)) {
    const tiers = getListingShortletTiers(listing);
    if (!tiers.length) return '';
    const cheapest = tiers.reduce((a, b) => (b.price < a.price ? b : a));
    return `${tiers.length > 1 ? 'from ' : ''}${formatShortletTier(cheapest)}`;
  }
  const annual = Number(listing?.rentAnnual || listing?.price) || 0;
  return annual > 0 ? `₦${annual.toLocaleString()}/yr` : '';
}
