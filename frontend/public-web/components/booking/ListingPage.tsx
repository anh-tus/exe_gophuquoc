'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import type { Lang } from '../../app/catalog';
import { ApiError, fetchListing, fetchListings, hasPriceRange, lowestPrice, recordView, type Listing, type ListingDetail } from '../../lib/api';
import { formatDuration, formatVnd } from '../../lib/format';
import { bookingCopy, serviceErrorText } from '../../lib/i18n';
import { placeHref, type View } from '../../lib/location';
import LocationMap from '../island/LocationMap';
import Icon, { CATEGORY_ICON } from '../ui/Icon';
import ListingRow from '../ui/ListingRow';
import { hasOwnPhoto } from '../ui/Thumb';
import { useToast } from '../ui/Toast';
import BookingForm from './BookingForm';

type Props = {
  listingId: string;
  lang: Lang;
  view: View;
  onBack: () => void;
  onOpenListing: (id: string) => void;
  onAskAi?: (title: string) => void;
  onViewBookings: () => void;
};

export default function ListingPage({ listingId, lang, view, onBack, onOpenListing, onAskAi, onViewBookings }: Props) {
  const t = bookingCopy[lang];
  const toast = useToast();
  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [loadError, setLoadError] = useState<number | null>(null);
  const [reload, setReload] = useState(0);
  const [offeringId, setOfferingId] = useState('');
  const [similar, setSimilar] = useState<Listing[]>([]);
  const [formVisible, setFormVisible] = useState(false);
  const booking = useRef<HTMLElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError(null);
    fetchListing(listingId, controller.signal)
      .then((value) => {
        setListing(value);
        recordView(value.id);
        const open = value.offerings.find((item) => item.slots.some((slot) => slot.remaining >= item.minGuests)) ?? value.offerings[0];
        setOfferingId((current) => current || open?.id || '');
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setLoadError(reason instanceof ApiError ? reason.status : -1);
      });
    return () => controller.abort();
  }, [listingId, reload]);

  const category = listing?.category;
  useEffect(() => {
    if (!category) return;
    const controller = new AbortController();
    // Only a suggestion: the page is complete without it.
    fetchListings({ category }, controller.signal)
      .then((items) => setSimilar(items.filter((item) => item.id !== listingId).slice(0, 4)))
      .catch(() => {});
    return () => controller.abort();
  }, [category, listingId]);

  const title = listing ? (lang === 'vi' ? listing.titleVi : listing.titleEn) : '';
  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = `${title} · GOPU`;
    return () => {
      document.title = previous.startsWith(title) ? 'GOPU — Go Phu Quoc, Go Paradise!' : previous;
    };
  }, [title]);

  // The phone bar steps aside once the form it leads to is on screen.
  useEffect(() => {
    if (!listing || !booking.current) return;
    const observer = new IntersectionObserver(([entry]) => setFormVisible(entry.isIntersecting));
    observer.observe(booking.current);
    return () => observer.disconnect();
  }, [listing]);

  const share = async () => {
    const url = new URL(placeHref({ view: 'services', lang, listingId }), location.origin).href;
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      // Closing the share sheet rejects too, and needs no message.
      await navigator.share({ title, url }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(url).then(() => toast(t.detail.copied), () => toast(t.detail.copyFailed));
  };

  const back = <button type="button" onClick={onBack} className="min-h-11 font-semibold text-deep underline underline-offset-4">{t.detail.back}</button>;

  if (!listing) {
    return (
      <main id="main" className="mx-auto w-full max-w-7xl px-4 py-4 pb-24 sm:px-6">
        {back}
        {loadError === null ? <p role="status" className="mt-6 text-muted">{t.loading}</p> : (
          <div role="alert" className="mt-6 flex flex-wrap items-center gap-4 rounded-xl bg-sand p-5">
            <p className="flex-1">{loadError === 404 ? t.dialog.notFound : serviceErrorText(loadError, t)}</p>
            {loadError !== 404 && <button type="button" className="btn btn-quiet" onClick={() => setReload((value) => value + 1)}>{t.retry}</button>}
          </div>
        )}
      </main>
    );
  }

  const offering = listing.offerings.find((item) => item.id === offeringId) ?? listing.offerings[0];
  const sample = listing.partnerRef === 'DEMO';
  const located = listing.latitude !== null && listing.longitude !== null;
  const meetingPoint = lang === 'vi' ? listing.meetingPointVi : listing.meetingPointEn;
  const includes = (offering && (lang === 'vi' ? offering.includesVi : offering.includesEn)) ?? [];
  const unknown = [
    ...(meetingPoint ? [] : [t.detail.unknown.meetingPoint]),
    ...(listing.minAge === null ? [t.detail.unknown.age] : []),
    ...(includes.length ? [] : [t.detail.unknown.includes]),
  ];
  const facts: Array<[string, string]> = offering ? [
    ...(offering.durationMinutes ? [[t.detail.duration, formatDuration(offering.durationMinutes, lang)] as [string, string]] : []),
    [`${t.quantities[listing.category]}, ${t.detail.perBooking}`, t.detail.range(offering.minGuests, offering.maxGuests)],
    ...(listing.minAge === null ? [] : [[t.detail.age, t.detail.minAge(listing.minAge)] as [string, string]]),
    [t.detail.cancelTitle, t.detail[offering.cancellation]],
    [t.detail.payment, t.detail.payDirect],
  ] : [];
  const refunds = t.detail.refunds[listing.category === 'STAY' || listing.category === 'LAUNDRY' ? listing.category : 'other'];

  return (
    <main id="main" className="mx-auto w-full max-w-7xl px-4 py-4 pb-12 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">{back}</div>
        {onAskAi && <button type="button" onClick={() => onAskAi(title)} className="btn btn-quiet px-4">{t.catalog.ask}</button>}
        <button type="button" onClick={share} className="btn btn-quiet px-4">{t.detail.share}</button>
      </div>

      <h1 className="heading mt-3 max-w-[24ch] text-[clamp(2rem,5vw,3.5rem)]">{title}</h1>
      <p className="mt-2 flex items-center gap-2 text-muted">
        <Icon name={CATEGORY_ICON[listing.category]} size={20} aria-hidden="true" className="shrink-0" />
        {t.categories[listing.category]}, {listing.area}
      </p>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="min-w-0">
          {hasOwnPhoto(listing.imageUrl) && (
            <figure>
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-lagoon sm:aspect-[16/9]">
                <Image src={listing.imageUrl} alt="" fill priority sizes="(min-width: 1280px) 780px, (min-width: 1024px) 60vw, 100vw" unoptimized={!listing.imageUrl.startsWith('/')} className="object-cover" />
              </div>
              {sample && <figcaption className="mt-2 text-sm text-muted">{t.detail.illustration}</figcaption>}
            </figure>
          )}
          <p className="mt-6 max-w-[65ch] text-lg first:mt-0">{lang === 'vi' ? listing.descriptionVi : listing.descriptionEn}</p>
          {sample && <p className="mt-4 rounded-xl bg-sand px-4 py-3">{t.sampleNote}</p>}

          {facts.length > 0 && (
            <section aria-labelledby="facts-title" className="mt-10">
              <h2 id="facts-title" className="heading text-3xl">{t.detail.facts}</h2>
              <dl className="mt-4 divide-y divide-line border-y-2 border-ink">
                {facts.map(([name, value]) => (
                  <div key={name} className="flex justify-between gap-6 py-3">
                    <dt className="text-muted">{name}</dt>
                    <dd className="text-right font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {includes.length > 0 && (
            <section aria-labelledby="includes-title" className="mt-10">
              <h2 id="includes-title" className="heading text-3xl">{t.detail.includes}</h2>
              {listing.offerings.length > 1 && <p className="mt-2 text-muted">{lang === 'vi' ? offering.titleVi : offering.titleEn}</p>}
              <ul className="mt-3 grid list-disc gap-x-8 gap-y-1.5 pl-5 text-lg sm:grid-cols-2">
                {includes.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </section>
          )}

          {offering && (
            <section aria-labelledby="cancel-title" className="mt-10">
              <h2 id="cancel-title" className="heading text-3xl">{t.detail.cancelTitle}</h2>
              <p className="mt-3 max-w-[65ch]">{t.detail.cancelAny} {offering.cancellation === 'FLEXIBLE' ? t.detail.noDeposit : t.detail.nonRefundable}</p>
              {offering.cancellation === 'FLEXIBLE' && (
                <dl className="mt-4 divide-y divide-line border-y border-line">
                  {refunds.map(([when, result]) => (
                    <div key={when} className="flex justify-between gap-6 py-3">
                      <dt>{when}</dt>
                      <dd className="text-right font-bold">{result}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
          )}

          {(located || meetingPoint) && (
            <section aria-labelledby="place-title" className="mt-10">
              <h2 id="place-title" className="heading text-3xl">{t.detail.place}</h2>
              <div className={`mt-4 grid overflow-hidden rounded-2xl bg-sea ${located ? 'sm:grid-cols-2' : 'pt-5 sm:pt-0'}`}>
                {located && <div className="h-72 p-3 sm:h-80"><LocationMap lang={lang} area={listing.area} latitude={listing.latitude as number} longitude={listing.longitude as number} /></div>}
                <div className="self-center p-5 pt-0 sm:p-6">
                  <p className="text-lg font-bold">{listing.area}</p>
                  {meetingPoint && <p className="mt-2"><span className="block text-sm">{t.detail.meetingPoint}</span><strong>{meetingPoint}</strong></p>}
                  {located && <p className="mt-2 text-sm">{t.detail.mapNote}</p>}
                  {located && <a className="btn btn-quiet mt-4" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${listing.latitude}%2C${listing.longitude}`}>{t.catalog.directions}</a>}
                </div>
              </div>
            </section>
          )}

          {unknown.length > 0 && (
            <section aria-labelledby="ask-title" className="mt-10">
              <h2 id="ask-title" className="heading text-3xl">{t.detail.askTitle}</h2>
              <p className="mt-3 max-w-[65ch]">{t.detail.askBody(new Intl.ListFormat(lang).format(unknown))}</p>
            </section>
          )}
        </div>

        {/* Below the details on phones, where the bottom bar leads to it; beside them on larger screens. */}
        <section ref={booking} id="booking" aria-label={t.detail.book} className="scroll-mt-4 rounded-2xl border-[1.5px] border-ink bg-white lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto">
          {offering
            ? <BookingForm listing={listing} offeringId={offering.id} onOffering={setOfferingId} lang={lang} onConflict={() => setReload((value) => value + 1)} onViewBookings={onViewBookings} />
            : <p className="p-5 font-semibold">{t.dialog.noSlots}</p>}
        </section>
      </div>

      {similar.length > 0 && (
        <section aria-labelledby="similar-title" className="mt-14 border-t-2 border-ink pt-6">
          <h2 id="similar-title" className="heading text-3xl">{t.detail.similar}</h2>
          <ul className="mt-3 grid gap-x-8 md:grid-cols-2">
            {similar.map((item) => <li key={item.id}><ListingRow item={item} lang={lang} view={view} onOpen={onOpenListing} /></li>)}
          </ul>
        </section>
      )}

      {offering && !formVisible && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-line bg-white px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
          <p className="leading-tight"><strong className="block text-lg tabular-nums">{hasPriceRange(listing) && `${t.from} `}{formatVnd(lowestPrice(listing))}</strong><span className="text-sm text-muted">{t.units[listing.category]}</span></p>
          <button type="button" className="btn btn-primary" onClick={() => booking.current?.scrollIntoView({ block: 'start' })}>{t.detail.choose}</button>
        </div>
      )}
    </main>
  );
}
