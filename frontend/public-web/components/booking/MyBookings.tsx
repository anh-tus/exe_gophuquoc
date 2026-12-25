'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Lang } from '../../app/catalog';
import { ApiError, cancelBooking, fetchBookings, type Booking, type BookingStatus } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatDay, formatTime, formatVnd } from '../../lib/format';
import { bookingCopy, serviceErrorText } from '../../lib/i18n';
import { useToast } from '../ui/Toast';

const DONE: BookingStatus[] = ['CONFIRMED', 'SERVICE_DELIVERED', 'COMPLETED'];
const CLOSED: BookingStatus[] = ['CANCELLED', 'EXPIRED'];
const CANCELLABLE: BookingStatus[] = ['PENDING_PARTNER', 'ESCALATED', 'AWAITING_DEPOSIT', 'CONFIRMED'];

const tone = (status: BookingStatus) =>
  DONE.includes(status) ? 'bg-emerald-50 text-emerald-800' : CLOSED.includes(status) ? 'bg-gray-100 text-gray-700' : 'bg-amber-50 text-amber-900';
const canCancel = (booking: Booking) => CANCELLABLE.includes(booking.status) && (!booking.startsAt || new Date(booking.startsAt) > new Date());

const primary = 'min-h-11 px-5 rounded-xl bg-[#087f78] hover:bg-[#066862] text-white text-sm font-bold disabled:opacity-60';
const secondary = 'min-h-11 px-4 rounded-xl border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60';

export default function MyBookings({ lang, onExplore }: { lang: Lang; onExplore: () => void }) {
  const t = bookingCopy[lang];
  const toast = useToast();
  const { status, signIn, withToken } = useAuth();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setBookings(await withToken(fetchBookings));
      setError('');
    } catch (reason) {
      setError(serviceErrorText(reason instanceof ApiError ? reason.status : undefined, t));
    }
  }, [withToken, t]);

  useEffect(() => {
    if (status !== 'signedIn') {
      setBookings(null);
      return;
    }
    void load();
    // An admin may answer at any moment; refresh quietly while the page is visible.
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [status, load]);

  const cancel = async (id: string) => {
    setBusy(true);
    try {
      await withToken((token) => cancelBooking(token, id));
      toast(t.bookings.cancelled);
    } catch (reason) {
      setError(serviceErrorText(reason instanceof ApiError ? reason.status : undefined, t));
    }
    setAsking(null);
    setBusy(false);
    setBookings(await withToken(fetchBookings).catch(() => bookings));
  };

  const notice =
    status === 'unconfigured' ? t.account.unconfigured : status === 'loading' ? t.account.loading : status === 'unavailable' ? t.unreachable : t.bookings.signedOut;

  return (
    <main className="w-full max-w-3xl mx-auto px-4 py-10">
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900">{t.bookings.title}</h1>
          <p className="text-sm text-gray-600 mt-1">{t.bookings.intro}</p>
        </div>
        {status === 'signedIn' && <button type="button" className={secondary} onClick={() => void load()}>{t.bookings.refresh}</button>}
      </div>

      {error && <p role="alert" className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}

      {status !== 'signedIn' && (
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center space-y-4">
          <p className="text-gray-700">{notice}</p>
          {(status === 'signedOut' || status === 'unavailable') && (
            <button type="button" className={primary} onClick={() => signIn().catch(() => toast(t.account.failed))}>
              {status === 'unavailable' ? t.retry : t.account.signIn}
            </button>
          )}
        </div>
      )}

      {status === 'signedIn' && !bookings && !error && <p role="status" className="text-gray-600">{t.loading}</p>}

      {bookings?.length === 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center space-y-4">
          <p className="text-gray-700">{t.bookings.empty}</p>
          <button type="button" className={primary} onClick={onExplore}>{t.bookings.explore}</button>
        </div>
      )}

      {bookings && bookings.length > 0 && (
        <ul className="space-y-4">
          {bookings.map((booking) => (
            <li key={booking.id} className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="text-base font-bold text-gray-900">{(lang === 'vi' ? booking.titleVi : booking.titleEn) ?? t.bookings.concierge}</h2>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${tone(booking.status)}`}>{t.statuses[booking.status]}</span>
              </div>
              {booking.startsAt && booking.category && (
                <p className="mt-1 text-sm text-gray-700">
                  {formatDay(booking.startsAt, lang)}, {formatTime(booking.startsAt)} · {t.quantities[booking.category]}: {booking.quantity}
                </p>
              )}
              <p className="mt-1 text-sm text-gray-600">{t.bookings.code}: {booking.id.slice(0, 8).toUpperCase()}</p>
              {booking.cancelReason && <p className="mt-1 text-sm text-gray-700">{t.bookings.reason}: {booking.cancelReason}</p>}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <strong className="text-[#087f78] tabular-nums">{booking.totalPriceVnd !== null && formatVnd(booking.totalPriceVnd)}</strong>
                {canCancel(booking) && asking !== booking.id && (
                  <button type="button" className={secondary} onClick={() => setAsking(booking.id)}>{t.bookings.cancel}</button>
                )}
                {canCancel(booking) && asking === booking.id && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-gray-700">{t.bookings.cancelAsk}</span>
                    <button type="button" className="min-h-11 px-4 rounded-xl bg-red-700 text-white text-sm font-bold disabled:opacity-60" disabled={busy} onClick={() => void cancel(booking.id)}>
                      {t.bookings.cancelYes}
                    </button>
                    <button type="button" className={secondary} disabled={busy} onClick={() => setAsking(null)}>{t.bookings.cancelNo}</button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
