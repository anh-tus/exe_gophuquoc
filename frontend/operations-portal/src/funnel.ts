/** Views come from Supply and bookings from Booking; neither knows the other's numbers. */
export type ListingViews = { listingId: string; views: number };
export type ListingStats = { listingId: string; titleVi: string | null; requested: number; confirmed: number; completed: number; reviews: number; rating: number | null };
export type Totals = Omit<ListingStats, 'listingId' | 'titleVi'> & { views: number };
export type FunnelRow = Totals & { listingId: string; title: string };

const sum = (rows: Totals[]): Totals => {
  const add = (key: 'views' | 'requested' | 'confirmed' | 'completed' | 'reviews') => rows.reduce((total, row) => total + row[key], 0);
  const reviews = add('reviews');
  const stars = rows.reduce((total, row) => total + (row.rating ?? 0) * row.reviews, 0);
  return { views: add('views'), requested: add('requested'), confirmed: add('confirmed'), completed: add('completed'), reviews, rating: reviews ? stars / reviews : null };
};

export function joinFunnel(names: Map<string, string>, views: ListingViews[], bookings: ListingStats[]): { rows: FunnelRow[]; total: Totals } {
  const viewed = new Map(views.map((item) => [item.listingId, item.views]));
  const booked = new Map(bookings.map((item) => [item.listingId, item]));
  const rows = [...new Set([...viewed.keys(), ...booked.keys()])].map((listingId): FunnelRow => {
    const stats = booked.get(listingId);
    return {
      listingId, title: names.get(listingId) ?? stats?.titleVi ?? 'Dịch vụ đã gỡ', views: viewed.get(listingId) ?? 0,
      requested: stats?.requested ?? 0, confirmed: stats?.confirmed ?? 0, completed: stats?.completed ?? 0, reviews: stats?.reviews ?? 0, rating: stats?.rating ?? null,
    };
  }).sort((a, b) => b.views - a.views || b.requested - a.requested);
  return { rows, total: sum(rows) };
}

/** "33%", or nothing when the earlier step was not counted, as for orders older than the first view. */
export const share = (part: number, whole: number) => (whole && part <= whole ? `${Math.round((part / whole) * 100)}%` : '');
