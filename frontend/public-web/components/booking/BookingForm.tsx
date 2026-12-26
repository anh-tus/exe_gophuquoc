'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Lang } from '../../app/catalog';
import { ApiError, requestBooking, type Booking, type ListingDetail } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatDayParts, formatTime, formatVnd, islandDate } from '../../lib/format';
import { bookingCopy, serviceErrorText } from '../../lib/i18n';
import Icon from '../ui/Icon';

type Props = {
  listing: ListingDetail;
  offeringId: string;
  onOffering: (id: string) => void;
  lang: Lang;
  /** The chosen places were taken; the open times need reloading. */
  onConflict: () => void;
  onViewBookings: () => void;
};

const label = 'mb-1.5 block font-bold';
const choice = 'relative cursor-pointer rounded-xl border-[1.5px] border-[#8fa9bc] hover:bg-mist has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-deep';

export default function BookingForm({ listing, offeringId, onOffering, lang, onConflict, onViewBookings }: Props) {
  const t = bookingCopy[lang];
  const auth = useAuth();
  const [day, setDay] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<Booking | null>(null);
  const done = useRef<HTMLHeadingElement>(null);
  // Same details → same key, so a retry after a lost response cannot book twice.
  const attempt = useRef({ body: '', key: '' });

  // Another account must not inherit the last one's details, or its answer would go to them.
  useEffect(() => {
    setEmail(auth.email);
    setName('');
    setPhone('');
    setNote('');
  }, [auth.email]);

  useEffect(() => {
    const known = auth.profile?.displayName;
    if (known) setName((current) => current || known);
  }, [auth.profile]);

  useEffect(() => {
    // The form is replaced by a much shorter message; bring it into view and announce it.
    if (created) done.current?.focus();
  }, [created]);

  const offering = listing.offerings.find((item) => item.id === offeringId) ?? listing.offerings[0];
  const slots = useMemo(() => offering.slots.filter((slot) => slot.remaining >= offering.minGuests), [offering]);
  const days = useMemo(() => [...new Map(slots.map((slot) => [islandDate(slot.dateTime), slot.dateTime])).entries()], [slots]);
  const activeDay = days.some(([value]) => value === day) ? day : (days[0]?.[0] ?? '');
  const times = slots.filter((slot) => islandDate(slot.dateTime) === activeDay);
  const slot = times.find((item) => item.dateTime === startsAt) ?? times[0];
  const min = offering.minGuests;
  const max = Math.min(offering.maxGuests, slot?.remaining ?? 1);
  // Changing the time can lower the limit; what is shown is always what is sent.
  const amount = Math.min(Math.max(quantity, min), max);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!slot || sending) return;
    const body = { offeringId: offering.id, startsAt: slot.dateTime, quantity: amount, contactName: name.trim(), contactPhone: phone.trim(), contactEmail: email.trim(), contactLocale: lang, note: note.trim() };
    const serialized = JSON.stringify(body);
    if (attempt.current.body !== serialized) attempt.current = { body: serialized, key: crypto.randomUUID() };
    setSending(true);
    setError('');
    try {
      setCreated(await auth.withToken((token) => requestBooking(token, attempt.current.key, body)));
    } catch (reason) {
      const status = reason instanceof ApiError ? reason.status : undefined;
      setError(serviceErrorText(status, t));
      if (status === 409) onConflict();
    } finally {
      setSending(false);
    }
  };

  const signIn = () => {
    setError('');
    auth.signIn().catch(() => setError(t.account.failed));
  };

  if (created) {
    return (
      <div className="bg-lagoon p-5 sm:p-6">
        <h2 ref={done} tabIndex={-1} className="heading scroll-mt-24 text-3xl outline-none">{t.dialog.doneTitle}</h2>
        <p className="mt-3">{t.dialog.doneBody}</p>
        <p className="mt-4">{t.bookings.code} <strong className="tabular-nums">{created.id.slice(0, 8).toUpperCase()}</strong></p>
        <button type="button" className="btn btn-primary mt-6 w-full" onClick={onViewBookings}>{t.dialog.viewBookings}</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6 px-5 pt-5 sm:px-6 sm:pt-6">
      <h2 className="heading text-3xl">{t.detail.book}</h2>
      {listing.offerings.length > 1 && (
        <fieldset>
          <legend className={label}>{t.dialog.offering}</legend>
          <div className="space-y-2">
            {listing.offerings.map((item) => (
              <label key={item.id} className={`${choice} flex items-center justify-between gap-4 px-4 py-2.5`}>
                <input type="radio" name="offering" className="sr-only" checked={item.id === offering.id} onChange={() => onOffering(item.id)} />
                <span>
                  <span className="block font-bold leading-snug">{lang === 'vi' ? item.titleVi : item.titleEn}</span>
                  <span className="block text-sm">{t.detail[item.cancellation]}</span>
                </span>
                <strong className="shrink-0 tabular-nums">{formatVnd(item.unitPriceVnd)}</strong>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {!slot ? <p className="pb-6 font-semibold">{t.dialog.noSlots}</p> : (
        <>
          <fieldset>
            <legend className={label}>{t.dialog.date}</legend>
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 pt-1 [scrollbar-width:thin] sm:-mx-6 sm:px-6">
              {days.map(([value, iso]) => {
                const parts = formatDayParts(iso, lang);
                return (
                  <label key={value} className={`${choice} min-w-16 shrink-0 px-2 py-2 text-center`}>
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
                <label key={item.id} className={`${choice} min-w-24 px-4 py-2 text-center`}>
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
              </div>
              <div>
                <label className={label} htmlFor="booking-email">{t.dialog.email}</label>
                <input id="booking-email" className="field" type="email" required maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
                <p className="mt-1 text-sm text-muted">{t.dialog.privacy}</p>
              </div>
              <div>
                <label className={label} htmlFor="booking-note">{t.dialog.note}</label>
                <textarea id="booking-note" className="field" rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
              </div>
            </div>
          )}
          <p className="text-sm text-muted">{t.dialog.pay} {t.detail[offering.cancellation]}.</p>
          <div className="sticky bottom-0 -mx-5 rounded-b-[0.9rem] border-t border-line bg-white px-5 py-4 sm:-mx-6 sm:px-6">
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
        </>
      )}
    </form>
  );
}
