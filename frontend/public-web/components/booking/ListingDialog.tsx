'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import type { Lang } from '../../app/catalog';
import { ApiError, fetchListing, requestBooking, type Booking, type ListingDetail } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatDayParts, formatTime, formatVnd, islandDate } from '../../lib/format';
import { bookingCopy, serviceErrorText } from '../../lib/i18n';
import Dialog from '../ui/Dialog';
import Icon from '../ui/Icon';

type Props = { listingId: string; lang: Lang; onClose: () => void; onViewBookings: () => void };

const label = 'mb-1.5 block font-bold';
const choice = 'relative cursor-pointer rounded-xl border-[1.5px] border-[#8fa9bc] text-center hover:bg-mist has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-deep';

export default function ListingDialog({ listingId, lang, onClose, onViewBookings }: Props) {
  const t = bookingCopy[lang];
  const auth = useAuth();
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
  // Changing the time can lower the limit; what is shown is always what is sent.
  const amount = Math.min(Math.max(quantity, min), max);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!offering || !slot || sending) return;
    const body = { offeringId: offering.id, startsAt: slot.dateTime, quantity: amount, contactName: name.trim(), contactPhone: phone.trim(), note: note.trim() };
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

  const title = listing ? (lang === 'vi' ? listing.titleVi : listing.titleEn) : loadError === null ? t.loading : t.errors.other;

  if (created) {
    return (
      <Dialog labelledBy="listing-dialog-title" closeLabel={t.close} onClose={onClose}>
        <div className="bg-lagoon p-5 pt-10 sm:p-8 sm:pt-12" role="status">
          <h2 id="listing-dialog-title" className="heading text-4xl">{t.dialog.doneTitle}</h2>
          <p className="mt-3">{t.dialog.doneBody}</p>
          <p className="mt-4">{t.bookings.code} <strong className="tabular-nums">{created.id.slice(0, 8).toUpperCase()}</strong></p>
          <button type="button" className="btn btn-primary mt-6 w-full" onClick={onViewBookings}>{t.dialog.viewBookings}</button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog labelledBy="listing-dialog-title" closeLabel={t.close} onClose={onClose}>
      {listing?.imageUrl && (
        <div className="relative h-36 bg-lagoon sm:h-52">
          <Image src={listing.imageUrl} alt="" fill sizes="576px" unoptimized={!listing.imageUrl.startsWith('/')} className="object-cover" />
        </div>
      )}
      <div className="p-5 pb-0 sm:p-7 sm:pb-0">
        <h2 id="listing-dialog-title" className={`heading text-3xl ${listing?.imageUrl ? '' : 'pr-12'}`}>{title}</h2>

        {loadError !== null && !listing && (
          <div role="alert" className="mt-4 space-y-4 pb-7">
            <p>{loadError === 404 ? t.dialog.notFound : serviceErrorText(loadError, t)}</p>
            {loadError !== 404 && <button type="button" className="btn btn-primary w-full" onClick={() => setReload((value) => value + 1)}>{t.retry}</button>}
          </div>
        )}

        {listing && (
          <>
            <p className="mt-1 text-muted">{listing.area}</p>
            <p className="mt-3">{lang === 'vi' ? listing.descriptionVi : listing.descriptionEn}</p>
            {listing.latitude !== null && listing.longitude !== null && (
              <a className="inline-flex min-h-11 items-center font-semibold text-deep underline underline-offset-4" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${listing.latitude}%2C${listing.longitude}`}>
                {t.catalog.directions}
              </a>
            )}
            {listing.partnerRef === 'DEMO' && <p className="mt-2 rounded-xl bg-sand px-4 py-3 text-sm">{t.sampleNote}</p>}

            {listing.offerings.length > 1 && (
              <div className="mt-5">
                <label className={label} htmlFor="booking-offering">{t.dialog.offering}</label>
                <select id="booking-offering" className="field" value={offeringId} onChange={(event) => setOfferingId(event.target.value)}>
                  {listing.offerings.map((item) => <option key={item.id} value={item.id}>{lang === 'vi' ? item.titleVi : item.titleEn}, {formatVnd(item.unitPriceVnd)}</option>)}
                </select>
              </div>
            )}

            {!offering || !slot ? (
              <p className="mt-5 pb-7 font-semibold">{t.dialog.noSlots}</p>
            ) : (
              <form onSubmit={submit} className="mt-6 space-y-6">
                <fieldset>
                  <legend className={label}>{t.dialog.date}</legend>
                  <div className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 sm:-mx-7 sm:px-7">
                    {days.map(([value, iso]) => {
                      const parts = formatDayParts(iso, lang);
                      return (
                        <label key={value} className={`${choice} min-w-16 shrink-0 px-2 py-2`}>
                          <input type="radio" name="day" className="sr-only" checked={value === activeDay} onChange={() => setDay(value)} />
                          <span className="block text-sm">{parts.weekday}</span>
                          <span className="block text-lg font-bold tabular-nums leading-tight">{parts.date}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className={label}>{t.dialog.time}</legend>
                  <div className="flex flex-wrap gap-2">
                    {times.map((item) => (
                      <label key={item.id} className={`${choice} min-w-24 px-4 py-2`}>
                        <input type="radio" name="time" className="sr-only" checked={item.dateTime === slot.dateTime} onChange={() => setStartsAt(item.dateTime)} />
                        <span className="block text-lg font-bold tabular-nums leading-tight">{formatTime(item.dateTime)}</span>
                        <span className="block text-sm">{t.dialog.remaining(item.remaining)}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <span id="booking-quantity" className="font-bold">{t.quantities[listing.category]}</span>
                    <span className="block text-sm text-muted">{t.dialog.limit(min, max)}</span>
                  </div>
                  <div role="group" aria-labelledby="booking-quantity" className="flex items-center gap-1">
                    <button type="button" aria-label={t.dialog.less} disabled={amount <= min} onClick={() => setQuantity(amount - 1)} className="btn btn-quiet h-11 w-11 p-0"><Icon name="minus" weight="bold" aria-hidden="true" /></button>
                    <output aria-live="polite" className="min-w-12 text-center text-xl font-bold tabular-nums">{amount}</output>
                    <button type="button" aria-label={t.dialog.more} disabled={amount >= max} onClick={() => setQuantity(amount + 1)} className="btn btn-quiet h-11 w-11 p-0"><Icon name="plus" weight="bold" aria-hidden="true" /></button>
                  </div>
                </div>
                {auth.status === 'signedIn' && (
                  <div className="space-y-4 border-t border-line pt-5">
                    <div>
                      <label className={label} htmlFor="booking-name">{t.dialog.name}</label>
                      <input id="booking-name" className="field" required maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
                    </div>
                    <div>
                      <label className={label} htmlFor="booking-phone">{t.dialog.phone}</label>
                      <input id="booking-phone" className="field" type="tel" required maxLength={24} autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
                      <p className="mt-1 text-sm text-muted">{t.dialog.privacy}</p>
                    </div>
                    <div>
                      <label className={label} htmlFor="booking-note">{t.dialog.note}</label>
                      <textarea id="booking-note" className="field" rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
                    </div>
                  </div>
                )}
                <p className="text-sm text-muted">{t.dialog.pay} {t.dialog.cancellation}</p>
                <div className="sticky bottom-0 -mx-5 border-t border-line bg-white px-5 py-4 sm:-mx-7 sm:px-7">
                  {error && <p role="alert" className="mb-3 font-semibold text-alert">{error}</p>}
                  <div className="flex items-center justify-between gap-4">
                    <p className="leading-tight"><span className="block text-sm text-muted">{t.dialog.total}</span><strong className="text-xl tabular-nums">{formatVnd(offering.unitPriceVnd * amount)}</strong></p>
                    {auth.status === 'signedIn' ? (
                      <button type="submit" className="btn btn-primary" disabled={sending}>{sending ? t.dialog.submitting : t.dialog.submit}</button>
                    ) : auth.status === 'unconfigured' ? (
                      <p className="max-w-[24ch] text-right text-sm font-semibold">{t.account.unconfigured}</p>
                    ) : (
                      <button type="button" className="btn btn-primary" disabled={auth.status === 'loading'} onClick={signIn}>{auth.status === 'loading' ? t.account.loading : t.dialog.signIn}</button>
                    )}
                  </div>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
