'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Lang } from '../../app/catalog';
import { ApiError, cancelBooking, fetchBookings, type Booking, type BookingStatus } from '../../lib/api';
import { useAuth, type AuthStatus } from '../../lib/auth';
import { formatDayParts, formatTime, formatVnd } from '../../lib/format';
import { bookingCopy, serviceErrorText } from '../../lib/i18n';
import { useToast } from '../ui/Toast';
import ReviewForm, { ReviewSummary } from './ReviewForm';

const OPEN: BookingStatus[] = ['PENDING_PARTNER', 'ESCALATED', 'AWAITING_DEPOSIT', 'PAYMENT_SUBMITTED'];
const CLOSED: BookingStatus[] = ['CANCELLED', 'EXPIRED'];
const CANCELLABLE: BookingStatus[] = ['PENDING_PARTNER', 'ESCALATED', 'AWAITING_DEPOSIT', 'CONFIRMED'];

const canCancel = (booking: Booking) => CANCELLABLE.includes(booking.status) && (!booking.startsAt || new Date(booking.startsAt) > new Date());
/** How many of the three steps (sent, confirmed, used) are done. */
const progress = (status: BookingStatus) => (OPEN.includes(status) ? 1 : status === 'CONFIRMED' ? 2 : 3);

function Steps({ booking, lang }: { booking: Booking; lang: Lang }) {
  const t = bookingCopy[lang].bookings;
  const done = progress(booking.status);
  return (
    <ol className="mt-5 grid grid-cols-3 gap-1.5 text-sm">
      {t.steps.map((step, index) => (
        <li key={step} aria-current={index === done - 1 ? 'step' : undefined} className={`border-t-4 pt-2 ${index < done ? 'border-leaf font-bold' : 'border-line text-muted'}`}>{step}</li>
      ))}
    </ol>
  );
}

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

  const notices: Partial<Record<AuthStatus, string>> = {
    unconfigured: t.account.unconfigured, loading: t.account.loading, unavailable: t.unreachable, unverified: t.account.unverified,
  };
  const actions: Partial<Record<AuthStatus, string>> = { unavailable: t.retry, unverified: t.account.titles.verify };

  return (
    <main id="main" className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="heading text-4xl sm:text-5xl">{t.bookings.title}</h1>
        {status === 'signedIn' && <button type="button" className="btn btn-quiet" onClick={() => void load()}>{t.bookings.refresh}</button>}
      </div>

      {error && <p role="alert" className="mt-6 rounded-xl bg-sand p-4 font-semibold text-alert">{error}</p>}

      {status !== 'signedIn' && (
        <div className="mt-8 rounded-2xl bg-lagoon p-6 sm:p-10">
          <p className="text-lg">{notices[status] ?? t.bookings.signedOut}</p>
          {status !== 'unconfigured' && status !== 'loading' && (
            <button type="button" className="btn btn-primary mt-5" onClick={() => signIn().catch(() => toast(t.account.failed))}>
              {actions[status] ?? t.account.signIn}
            </button>
          )}
        </div>
      )}

      {status === 'signedIn' && !bookings && !error && <p role="status" className="mt-8 text-muted">{t.loading}</p>}

      {bookings?.length === 0 && (
        <div className="mt-8 rounded-2xl bg-lagoon p-6 sm:p-10">
          <p className="text-lg">{t.bookings.empty}</p>
          <button type="button" className="btn btn-primary mt-5" onClick={onExplore}>{t.bookings.explore}</button>
        </div>
      )}

      {bookings && bookings.length > 0 && (
        <ul className="mt-8 space-y-5">
          {bookings.map((booking) => {
            const offeringTitle = lang === 'vi' ? booking.offeringTitleVi : booking.offeringTitleEn;
            const closed = CLOSED.includes(booking.status);
            const parts = booking.startsAt ? formatDayParts(booking.startsAt, lang) : null;
            return (
              <li key={booking.id} className={`grid overflow-hidden rounded-2xl border-[1.5px] sm:grid-cols-[8.5rem_minmax(0,1fr)] ${closed ? 'border-line bg-mist' : 'border-ink'}`}>
                {/* The stub of the ticket: when to be there. */}
                <div className={`flex items-baseline gap-3 px-5 py-3 sm:flex-col sm:items-start sm:justify-center sm:gap-0 ${closed ? 'text-muted' : 'bg-sun'}`}>
                  {parts && booking.startsAt ? (
                    <>
                      <span className="font-semibold">{parts.weekday}</span>
                      <span className="heading text-3xl tabular-nums">{parts.date}</span>
                      <span className="text-lg font-bold tabular-nums">{formatTime(booking.startsAt)}</span>
                    </>
                  ) : <span className="font-semibold">{t.bookings.concierge}</span>}
                </div>
                <div className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-x-4">
                    <h2 className="text-lg font-bold leading-snug">{(lang === 'vi' ? booking.titleVi : booking.titleEn) ?? t.bookings.concierge}</h2>
                    <strong className="tabular-nums">{booking.totalPriceVnd !== null && formatVnd(booking.totalPriceVnd)}</strong>
                  </div>
                  {offeringTitle && <p className="font-semibold">{offeringTitle}</p>}
                  <p className="text-muted">
                    {booking.category && `${t.quantities[booking.category]}: ${booking.quantity}. `}{t.bookings.code}: {booking.id.slice(0, 8).toUpperCase()}
                  </p>
                  <p className="mt-3 font-bold">{t.statuses[booking.status]}</p>
                  {OPEN.includes(booking.status) && booking.holdExpiresAt && <p>{t.bookings.heldUntil(formatTime(booking.holdExpiresAt))}</p>}
                  {booking.cancelReason && <p>{t.bookings.reason}: {booking.cancelReason}</p>}
                  {!closed && <Steps booking={booking} lang={lang} />}
                  {booking.status === 'SERVICE_DELIVERED' && <p className="mt-4">{t.review.later}</p>}
                  {booking.review ? <ReviewSummary review={booking.review} lang={lang} /> : booking.status === 'COMPLETED' && <ReviewForm bookingId={booking.id} lang={lang} onDone={load} />}
                  {canCancel(booking) && (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {asking === booking.id ? (
                        <>
                          <span className="mr-2 font-semibold">{t.bookings.cancelAsk}</span>
                          <button type="button" className="btn bg-alert text-white" disabled={busy} onClick={() => void cancel(booking.id)}>{t.bookings.cancelYes}</button>
                          <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setAsking(null)}>{t.bookings.cancelNo}</button>
                        </>
                      ) : (
                        <button type="button" className="min-h-11 font-semibold text-alert underline underline-offset-4" onClick={() => setAsking(booking.id)}>{t.bookings.cancel}</button>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
