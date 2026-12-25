'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import type { Lang } from '../../app/catalog';
import { ApiError, fetchListing, requestBooking, type Booking, type ListingDetail } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatDay, formatTime, formatVnd, islandDate } from '../../lib/format';
import { bookingCopy, serviceErrorText } from '../../lib/i18n';

type Props = { listingId: string; lang: Lang; onClose: () => void; onViewBookings: () => void };

const field = 'w-full min-h-11 px-3 py-2 rounded-xl border border-gray-300 bg-white text-base sm:text-sm focus:outline-none focus:border-[#087f78] focus:ring-1 focus:ring-[#087f78]';
const label = 'block text-sm font-semibold text-gray-700 mb-1';
const primary = 'w-full min-h-11 px-5 rounded-xl bg-[#087f78] hover:bg-[#066862] text-white text-sm font-bold transition-colors disabled:opacity-60';

export default function ListingDialog({ listingId, lang, onClose, onViewBookings }: Props) {
  const t = bookingCopy[lang];
  const auth = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [loadError, setLoadError] = useState<number | null>(null);
  const [reload, setReload] = useState(0);
  const [offeringId, setOfferingId] = useState('');
  const [day, setDay] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<Booking | null>(null);
  // Same details → same key, so a retry after a lost response cannot book twice.
  const attempt = useRef({ body: '', key: '' });

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError(null);
    fetchListing(listingId, controller.signal)
      .then((value) => {
        setListing(value);
        const open = value.offerings.find((item) => item.slots.some((slot) => slot.remaining >= item.minGuests)) ?? value.offerings[0];
        setOfferingId((current) => current || open?.id || '');
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setLoadError(reason instanceof ApiError ? reason.status : -1);
      });
    return () => controller.abort();
  }, [listingId, reload]);

  useEffect(() => {
    const known = auth.profile?.displayName;
    if (known) setName((current) => current || known);
  }, [auth.profile]);

  const offering = listing?.offerings.find((item) => item.id === offeringId);
  const slots = useMemo(() => offering?.slots.filter((slot) => slot.remaining >= offering.minGuests) ?? [], [offering]);
  const days = useMemo(() => [...new Map(slots.map((slot) => [islandDate(slot.dateTime), slot.dateTime])).entries()], [slots]);
  const activeDay = days.some(([value]) => value === day) ? day : (days[0]?.[0] ?? '');
  const times = slots.filter((slot) => islandDate(slot.dateTime) === activeDay);
  const slot = times.find((item) => item.dateTime === startsAt) ?? times[0];
  const min = offering?.minGuests ?? 1;
  const max = Math.min(offering?.maxGuests ?? 1, slot?.remaining ?? 1);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!offering || !slot || sending) return;
    const body = { offeringId: offering.id, startsAt: slot.dateTime, quantity, contactName: name.trim(), contactPhone: phone.trim(), note: note.trim() };
    const serialized = JSON.stringify(body);
    if (attempt.current.body !== serialized) attempt.current = { body: serialized, key: crypto.randomUUID() };
    setSending(true);
    setError('');
    try {
      setCreated(await auth.withToken((token) => requestBooking(token, attempt.current.key, body)));
    } catch (reason) {
      const status = reason instanceof ApiError ? reason.status : undefined;
      setError(serviceErrorText(status, t));
      if (status === 409) setReload((value) => value + 1);
    } finally {
      setSending(false);
    }
  };

  const signIn = () => {
    setError('');
    auth.signIn().catch(() => setError(t.account.failed));
  };

  const title = listing ? (lang === 'vi' ? listing.titleVi : listing.titleEn) : t.loading;

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onMouseDown={(event) => event.target === event.currentTarget && dialog.current?.close()}
      aria-labelledby="listing-dialog-title"
      className="m-auto w-[calc(100%-2rem)] max-w-lg max-h-[90dvh] rounded-3xl bg-white p-0 shadow-2xl backdrop:bg-black/60"
    >
      <button type="button" onClick={() => dialog.current?.close()} aria-label={t.close} className="absolute top-3 right-3 z-10 w-11 h-11 rounded-full bg-white/95 text-gray-700 font-bold shadow-md">
        ✕
      </button>
      {listing?.imageUrl && !created && (
        <div className="relative h-44 bg-gray-100">
          <Image src={listing.imageUrl} alt="" fill sizes="512px" unoptimized={!listing.imageUrl.startsWith('/')} className="object-cover" />
        </div>
      )}
      <div className="p-6">
        <h2 id="listing-dialog-title" className="text-xl font-extrabold text-gray-900 pr-10">
          {created ? t.dialog.doneTitle : loadError === null || listing ? title : t.errors.other}
        </h2>

        {loadError !== null && !listing && (
          <div role="alert" className="mt-4 space-y-3">
            <p className="text-sm text-gray-700">{loadError === 404 ? t.dialog.notFound : serviceErrorText(loadError, t)}</p>
            {loadError !== 404 && (
              <button type="button" className={primary} onClick={() => setReload((value) => value + 1)}>{t.retry}</button>
            )}
          </div>
        )}

        {created && (
          <div className="mt-3 space-y-4" role="status">
            <p className="text-sm leading-relaxed text-gray-700">{t.dialog.doneBody}</p>
            <p className="text-sm text-gray-700">{t.bookings.code}: <strong>{created.id.slice(0, 8).toUpperCase()}</strong></p>
            <button type="button" className={primary} onClick={onViewBookings}>{t.dialog.viewBookings}</button>
          </div>
        )}

        {listing && !created && (
          <>
            <p className="mt-1 text-sm text-gray-600">{t.categories[listing.category]} · {listing.area}</p>
            <p className="mt-3 text-sm leading-relaxed text-gray-700">{lang === 'vi' ? listing.descriptionVi : listing.descriptionEn}</p>
            {listing.partnerRef === 'DEMO' && (
              <p className="mt-3 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-900">{t.sampleNote}</p>
            )}

            {listing.offerings.length > 1 && (
              <div className="mt-5">
                <label className={label} htmlFor="booking-offering">{t.dialog.offering}</label>
                <select id="booking-offering" className={field} value={offeringId} onChange={(event) => setOfferingId(event.target.value)}>
                  {listing.offerings.map((item) => (
                    <option key={item.id} value={item.id}>{lang === 'vi' ? item.titleVi : item.titleEn} · {formatVnd(item.unitPriceVnd)}</option>
                  ))}
                </select>
              </div>
            )}

            {!offering || !slot ? (
              <p className="mt-5 text-sm font-semibold text-gray-700">{t.dialog.noSlots}</p>
            ) : (
              <form onSubmit={submit} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={label} htmlFor="booking-day">{t.dialog.date}</label>
                    <select id="booking-day" className={field} value={activeDay} onChange={(event) => setDay(event.target.value)}>
                      {days.map(([value, iso]) => <option key={value} value={value}>{formatDay(iso, lang)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={label} htmlFor="booking-time">{t.dialog.time}</label>
                    <select id="booking-time" className={field} value={slot.dateTime} onChange={(event) => setStartsAt(event.target.value)}>
                      {times.map((item) => <option key={item.id} value={item.dateTime}>{formatTime(item.dateTime)} · {t.dialog.remaining(item.remaining)}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className={label} htmlFor="booking-quantity">
                    {t.quantities[listing.category]} <span className="font-normal text-gray-500">({t.dialog.limit(min, max)})</span>
                  </label>
                  <input id="booking-quantity" className={field} type="number" inputMode="numeric" required min={min} max={max} value={quantity || ''} onChange={(event) => setQuantity(Number(event.target.value))} />
                </div>
                {auth.status === 'signedIn' && (
                  <>
                    <div>
                      <label className={label} htmlFor="booking-name">{t.dialog.name}</label>
                      <input id="booking-name" className={field} required maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
                    </div>
                    <div>
                      <label className={label} htmlFor="booking-phone">{t.dialog.phone}</label>
                      <input id="booking-phone" className={field} type="tel" required maxLength={24} autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
                    </div>
                    <div>
                      <label className={label} htmlFor="booking-note">{t.dialog.note}</label>
                      <textarea id="booking-note" className={field} rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
                    </div>
                  </>
                )}
                <div className="border-t border-gray-200 pt-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-semibold text-gray-700">{t.dialog.total}</span>
                    <strong className="text-xl text-[#087f78] tabular-nums">{formatVnd(offering.unitPriceVnd * Math.max(quantity, 0))}</strong>
                  </div>
                  <p className="mt-1 text-sm text-gray-600">{t.dialog.pay} {t.dialog.cancellation}</p>
                </div>
                {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
                {auth.status === 'signedIn' ? (
                  <>
                    <button type="submit" className={primary} disabled={sending}>{sending ? t.dialog.submitting : t.dialog.submit}</button>
                    <p className="text-xs text-gray-600">{t.dialog.privacy}</p>
                  </>
                ) : auth.status === 'unconfigured' ? (
                  <p className="text-sm font-semibold text-gray-700">{t.account.unconfigured}</p>
                ) : (
                  <button type="button" className={primary} disabled={auth.status === 'loading'} onClick={signIn}>
                    {auth.status === 'loading' ? t.account.loading : t.dialog.signIn}
                  </button>
                )}
              </form>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
