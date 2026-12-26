import type { ListingStats, ListingViews } from './funnel';
import type { Position, Schedule } from './input';

/** Browser code: only public URLs here. Admin rights come from the signed-in account, never from a key. */
const IDENTITY_URL = import.meta.env.VITE_IDENTITY_API_URL || 'http://localhost:3101';
const SUPPLY_URL = import.meta.env.VITE_SUPPLY_API_URL || 'http://localhost:3102';
const BOOKING_URL = import.meta.env.VITE_BOOKING_API_URL || 'http://localhost:3103';

export const STATUS_LABELS = {
  PENDING_PARTNER: 'Chờ xác nhận',
  ESCALATED: 'Quá 60 phút',
  CONFIRMED: 'Đã xác nhận',
  SERVICE_DELIVERED: 'Đã phục vụ',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
  EXPIRED: 'Hết hạn',
  AWAITING_DEPOSIT: 'Chờ đặt cọc',
  PAYMENT_SUBMITTED: 'Kiểm tra thanh toán',
} as const;
export type BookingStatus = keyof typeof STATUS_LABELS;

export const CATEGORY_LABELS = { TOUR: 'Tour', STAY: 'Lưu trú', TRANSPORT: 'Di chuyển', SPA: 'Spa', LAUNDRY: 'Giặt là' } as const;
export type Category = keyof typeof CATEGORY_LABELS;

export type Booking = {
  id: string; status: BookingStatus; category: Category | null; titleVi: string | null; offeringTitleVi: string | null; startsAt: string | null; quantity: number;
  totalPriceVnd: number | null; contactName: string | null; contactPhone: string | null; contactEmail: string | null; note: string | null; message: string | null;
  holdId: string | null; holdExpiresAt: string | null; cancelReason: string | null; createdAt: string; review: { rating: number; comment: string } | null;
  audits: Array<{ id: string; action: string; fromStatus: string | null; toStatus: string | null; createdAt: string }>;
};
export type Slot = { id: string; dateTime: string; capacity: number; blocked: boolean };
export type Cancellation = 'FLEXIBLE' | 'NON_REFUNDABLE';
export type OfferingTerms = { durationMinutes: number | null; cancellation: Cancellation; includesVi: string[]; includesEn: string[] };
/** Null means nobody has told GOPU yet, and the website says so. */
export type VisitDetails = { meetingPointVi: string | null; meetingPointEn: string | null; minAge: number | null };
export type Offering = OfferingTerms & { id: string; titleVi: string; unitPriceVnd: number; capacity: number; minGuests: number; maxGuests: number; active: boolean; slots: Slot[] };
export type ListingStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type ListingInfo = VisitDetails & Position & { titleVi: string; titleEn: string; descriptionVi: string; descriptionEn: string; area: string; imageUrl: string | null };
export type Listing = ListingInfo & { id: string; category: Category; status: ListingStatus; partnerRef: string | null; offerings: Offering[] };
export type Session = { accessToken: string; expiresIn: number; customer: { displayName: string | null; role: 'CUSTOMER' | 'ADMIN' } };
export type NewListing = ListingInfo & { category: Category; partnerRef: string };
export type NewSchedule = Schedule & { capacity: number };
export type NewOffering = OfferingTerms & { titleVi: string; titleEn: string; unitPriceVnd: number; capacity: number; minGuests: number; maxGuests: number };

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function errorText(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Có lỗi xảy ra, hãy thử lại.';
  if (error.status === 0) return 'Không kết nối được máy chủ. Kiểm tra các service rồi thử lại.';
  if (error.status === 401) return 'Phiên đăng nhập đã hết, hãy đăng nhập lại.';
  if (error.status === 403) return 'Tài khoản này không có quyền quản trị.';
  if (error.status === 409) return `Không thực hiện được: ${error.message}`;
  return error.message;
}

async function call<T>(url: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError(0, 'unreachable');
  }
  const body = (await response.json().catch(() => null)) as { message?: unknown } | null;
  if (!response.ok) throw new ApiError(response.status, typeof body?.message === 'string' ? body.message : 'Yêu cầu thất bại');
  return body as T;
}

const send = <T>(method: string, url: string, token: string, body?: unknown) =>
  call<T>(url, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export const createSession = (idToken: string) =>
  call<Session>(`${IDENTITY_URL}/v1/auth/session`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken }) });

const bookings = `${BOOKING_URL}/v1/admin/bookings`;
export const listBookings = (token: string, status?: BookingStatus) => send<Booking[]>('GET', status ? `${bookings}?status=${status}` : bookings, token);
export const confirmBooking = (token: string, id: string) => send<Booking>('POST', `${bookings}/${id}/confirm`, token);
export const cancelBooking = (token: string, id: string, reason: string) => send<unknown>('POST', `${bookings}/${id}/cancel`, token, { reason });
export const deliverBooking = (token: string, id: string) => send<Booking>('POST', `${bookings}/${id}/deliver`, token);
export const bookingStats = (token: string, days: number) => send<ListingStats[]>('GET', `${bookings}/stats?days=${days}`, token);

const admin = `${SUPPLY_URL}/v1/admin`;
export const listingViews = (token: string, days: number) => send<ListingViews[]>('GET', `${admin}/views?days=${days}`, token);
export const listListings = (token: string) => send<Listing[]>('GET', `${admin}/listings`, token);
export const createListing = (token: string, body: NewListing) => send<{ id: string }>('POST', `${admin}/listings`, token, body);
export const uploadPhoto = (token: string, photo: Blob) =>
  call<{ url: string }>(`${admin}/photos`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': photo.type }, body: photo });
export const updateListing = (token: string, id: string, body: { status: ListingStatus } | (ListingInfo & { partnerRef: string })) => send<unknown>('PATCH', `${admin}/listings/${id}`, token, body);
export const createOffering = (token: string, listingId: string, body: NewOffering) => send<unknown>('POST', `${admin}/listings/${listingId}/offerings`, token, body);
export const updateOffering = (token: string, id: string, body: { unitPriceVnd?: number; active?: boolean } | OfferingTerms) => send<unknown>('PATCH', `${admin}/offerings/${id}`, token, body);
export const saveSlot = (token: string, offeringId: string, body: { dateTime: string; capacity: number; blocked: boolean }) =>
  send<unknown>('POST', `${admin}/offerings/${offeringId}/slots`, token, body);
export const createSchedule = (token: string, offeringId: string, body: NewSchedule) =>
  send<{ created: number; existing: number }>('POST', `${admin}/offerings/${offeringId}/schedule`, token, body);

const timeZone = 'Asia/Ho_Chi_Minh';
export const formatVnd = (amount: number) => `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;
export const formatTime = (iso: string) => new Intl.DateTimeFormat('vi-VN', { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
export const formatDay = (iso: string) => new Intl.DateTimeFormat('vi-VN', { timeZone, weekday: 'long', day: 'numeric', month: 'numeric' }).format(new Date(iso));
export const formatDateTime = (iso: string) => new Intl.DateTimeFormat('vi-VN', { timeZone, dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
