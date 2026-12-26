/** Typed access to the GOPU services. URLs are public; every secret stays on the servers. */
import { islandDate } from './format';

const IDENTITY_URL = process.env.NEXT_PUBLIC_IDENTITY_API_URL || 'http://localhost:3101';
const SUPPLY_URL = process.env.NEXT_PUBLIC_SUPPLY_API_URL || 'http://localhost:3102';
const BOOKING_URL = process.env.NEXT_PUBLIC_BOOKING_API_URL || 'http://localhost:3103';

export type ListingCategory = 'STAY' | 'TOUR' | 'TRANSPORT' | 'SPA' | 'LAUNDRY';
export type Slot = { id: string; dateTime: string; capacity: number; remaining: number };
export type Offering = { id: string; titleVi: string; titleEn: string; unitPriceVnd: number; minGuests: number; maxGuests: number; durationMinutes: number | null; cancellation: 'FLEXIBLE' | 'NON_REFUNDABLE'; includesVi: string[]; includesEn: string[] };
export type Listing = {
  id: string; category: ListingCategory; titleVi: string; titleEn: string; descriptionVi: string; descriptionEn: string;
  area: string; latitude: number | null; longitude: number | null; imageUrl: string | null; partnerRef: string | null; offerings: Offering[];
  /** Null, like an empty `includes` list, means not known yet: say so, never guess. */
  meetingPointVi: string | null; meetingPointEn: string | null; minAge: number | null;
};
export type ListingDetail = Omit<Listing, 'offerings'> & { offerings: Array<Offering & { slots: Slot[] }> };
export type BookingStatus = 'AWAITING_DEPOSIT' | 'PAYMENT_SUBMITTED' | 'CONFIRMED' | 'EXPIRED' | 'PENDING_PARTNER' | 'ESCALATED' | 'CANCELLED' | 'SERVICE_DELIVERED' | 'COMPLETED';
export type Review = { rating: number; comment: string };
export type Booking = {
  id: string; status: BookingStatus; category: ListingCategory | null; titleVi: string | null; titleEn: string | null; startsAt: string | null;
  /** Null on concierge requests and on bookings made before the package name was recorded. */
  offeringTitleVi: string | null; offeringTitleEn: string | null;
  quantity: number; totalPriceVnd: number | null; holdExpiresAt: string | null; cancelReason: string | null; cancelledBy: 'CUSTOMER' | 'ADMIN' | null; createdAt: string; review: Review | null;
};
export type Profile = { customerId: string; displayName: string | null; preferredLocale: string; role: 'CUSTOMER' | 'ADMIN' };
export type Session = { accessToken: string; expiresIn: number; customer: Profile };
export type ListingQuery = { category?: ListingCategory; query?: string; area?: string; date?: string; guests?: string; minPriceVnd?: string; maxPriceVnd?: string };

export const lowestPrice = (listing: Listing) => Math.min(...listing.offerings.map((offering) => offering.unitPriceVnd));

/** True when packages differ in price, so one figure is only the starting price. */
export const hasPriceRange = (listing: Listing) => new Set(listing.offerings.map((offering) => offering.unitPriceVnd)).size > 1;

/** `status` 0 means the service could not be reached at all. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'unreachable');
  }
  const body = (await response.json().catch(() => null)) as { message?: unknown } | null;
  if (!response.ok) throw new ApiError(response.status, typeof body?.message === 'string' ? body.message : 'Request failed');
  return body as T;
}

const authorized = (token: string, init: RequestInit = {}): RequestInit => ({
  ...init,
  headers: { 'content-type': 'application/json', ...init.headers, authorization: `Bearer ${token}` },
});

export function fetchListings(query: ListingQuery, signal?: AbortSignal): Promise<Listing[]> {
  const params = new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1])));
  return call(`${SUPPLY_URL}/v1/listings?${params}`, { signal });
}

export const fetchListing = (id: string, signal?: AbortSignal): Promise<ListingDetail> =>
  call(`${SUPPLY_URL}/v1/listings/${encodeURIComponent(id)}`, { signal });

export const createSession = (idToken: string): Promise<Session> =>
  call(`${IDENTITY_URL}/v1/auth/session`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken }) });

export type BookingRequest = { offeringId: string; startsAt: string; quantity: number; contactName: string; contactPhone: string; contactEmail: string; contactLocale: 'vi' | 'en'; note: string };

export const requestBooking = (token: string, idempotencyKey: string, body: BookingRequest): Promise<Booking> =>
  call(`${BOOKING_URL}/v1/bookings/requests`, authorized(token, { method: 'POST', headers: { 'idempotency-key': idempotencyKey }, body: JSON.stringify(body) }));

export const fetchBookings = (token: string): Promise<Booking[]> => call(`${BOOKING_URL}/v1/bookings`, authorized(token));

export const cancelBooking = (token: string, id: string): Promise<{ booking: Booking }> =>
  call(`${BOOKING_URL}/v1/bookings/${encodeURIComponent(id)}/cancel`, authorized(token, { method: 'POST' }));

export const sendReview = (token: string, id: string, review: Review): Promise<Review> =>
  call(`${BOOKING_URL}/v1/bookings/${encodeURIComponent(id)}/reviews`, authorized(token, { method: 'POST', body: JSON.stringify(review) }));

/** Counts one view per listing, tab and day. Sends nothing about the visitor, and never gets in their way. */
export function recordView(id: string): void {
  const key = `gopu-viewed:${id}:${islandDate(new Date().toISOString())}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch { /* storage is blocked: count anyway */ }
  void fetch(`${SUPPLY_URL}/v1/listings/${encodeURIComponent(id)}/views`, { method: 'POST', keepalive: true, credentials: 'omit' }).catch(() => undefined);
}
