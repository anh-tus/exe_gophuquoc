'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import type { Lang } from '../../app/catalog';
import { ApiError, fetchListings, type Listing, type ListingCategory } from '../../lib/api';
import { formatVnd, islandDate } from '../../lib/format';
import { bookingCopy, serviceErrorText } from '../../lib/i18n';

export type CatalogFilter = { category?: ListingCategory; query?: string };
type Props = { lang: Lang; initial: CatalogFilter; onAskAi: (title: string) => void; onSelect: (id: string) => void };

const AREAS = ['Dương Đông', 'Bãi Trường', 'Bãi Sao', 'An Thới', 'Mũi Ông Đội'];
const PRICES = { any: {}, under: { maxPriceVnd: '499999' }, middle: { minPriceVnd: '500000', maxPriceVnd: '1000000' }, above: { minPriceVnd: '1000001' } };
type Price = keyof typeof PRICES;
type Sort = 'newest' | 'cheap' | 'expensive';

const field = 'w-full min-h-11 px-3 py-2 rounded-xl border border-gray-300 bg-white text-base sm:text-sm focus:outline-none focus:border-[#087f78] focus:ring-1 focus:ring-[#087f78]';
const label = 'block text-xs font-semibold text-gray-600 mb-1';
const lowest = (listing: Listing) => Math.min(...listing.offerings.map((offering) => offering.unitPriceVnd));

export default function ServicesCatalogView({ lang, initial, onAskAi, onSelect }: Props) {
  const t = bookingCopy[lang];
  const [query, setQuery] = useState(initial.query ?? '');
  const [category, setCategory] = useState<ListingCategory | ''>(initial.category ?? '');
  const [area, setArea] = useState('');
  const [price, setPrice] = useState<Price>('any');
  const [date, setDate] = useState('');
  const [guests, setGuests] = useState('');
  const [sort, setSort] = useState<Sort>('newest');
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [error, setError] = useState<number | null>(null);
  const [reload, setReload] = useState(0);
  const [mapped, setMapped] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    // Wait for a pause in typing before asking the server.
    const timer = window.setTimeout(() => {
      fetchListings({ query: query.trim(), category: category || undefined, area, date, guests, ...PRICES[price] }, controller.signal)
        .then((value) => {
          setListings(value);
          setError(null);
        })
        .catch((reason) => {
          if (controller.signal.aborted) return;
          setListings(null);
          setError(reason instanceof ApiError ? reason.status : -1);
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, category, area, price, date, guests, reload]);

  const shown = useMemo(() => {
    if (!listings || sort === 'newest') return listings ?? [];
    return [...listings].sort((a, b) => (sort === 'cheap' ? lowest(a) - lowest(b) : lowest(b) - lowest(a)));
  }, [listings, sort]);
  const located = shown.filter((item) => item.latitude !== null && item.longitude !== null);
  const onMap = located.find((item) => item.id === mapped) ?? located[0];
  const lat = onMap?.latitude ?? 0;
  const lon = onMap?.longitude ?? 0;

  const reset = () => {
    setQuery('');
    setCategory('');
    setArea('');
    setPrice('any');
    setDate('');
    setGuests('');
  };

  return (
    <main className="bg-[#f8fbfb] min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">{t.catalog.title}</h1>
        <p className="text-base text-gray-600 mt-2 mb-6 max-w-2xl">{t.catalog.intro}</p>

        <form className="bg-white rounded-2xl p-4 border border-gray-200 mb-8 grid grid-cols-2 lg:grid-cols-12 gap-3 items-end" onSubmit={(event) => event.preventDefault()}>
          <div className="col-span-2 lg:col-span-3">
            <label className={label} htmlFor="catalog-query">{t.catalog.search}</label>
            <input id="catalog-query" type="search" maxLength={120} className={field} value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <div className="lg:col-span-2">
            <label className={label} htmlFor="catalog-category">{t.catalog.category}</label>
            <select id="catalog-category" className={field} value={category} onChange={(event) => setCategory(event.target.value as ListingCategory | '')}>
              <option value="">{t.catalog.allCategories}</option>
              {(Object.keys(t.categories) as ListingCategory[]).map((key) => <option key={key} value={key}>{t.categories[key]}</option>)}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className={label} htmlFor="catalog-area">{t.catalog.area}</label>
            <select id="catalog-area" className={field} value={area} onChange={(event) => setArea(event.target.value)}>
              <option value="">{t.catalog.allAreas}</option>
              {AREAS.map((item) => <option key={item}>{item}</option>)}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className={label} htmlFor="catalog-price">{t.catalog.price}</label>
            <select id="catalog-price" className={field} value={price} onChange={(event) => setPrice(event.target.value as Price)}>
              <option value="any">{t.catalog.anyPrice}</option>
              <option value="under">{t.catalog.under}</option>
              <option value="middle">{t.catalog.middle}</option>
              <option value="above">{t.catalog.above}</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className={label} htmlFor="catalog-date">{t.catalog.date}</label>
            <input id="catalog-date" type="date" className={field} min={islandDate(new Date().toISOString())} value={date} onChange={(event) => setDate(event.target.value)} />
          </div>
          <div className="lg:col-span-1">
            <label className={label} htmlFor="catalog-guests">{t.catalog.guests}</label>
            <input id="catalog-guests" type="number" inputMode="numeric" min={1} max={100} className={field} value={guests} onChange={(event) => setGuests(event.target.value.replace(/\D/g, ''))} />
          </div>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <section className="lg:col-span-7" aria-busy={!listings && error === null}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <p role="status" className="text-sm font-bold text-gray-800">{listings ? t.catalog.found(shown.length) : error === null ? t.loading : ''}</p>
              <div className="flex items-center gap-2">
                <button type="button" className="min-h-11 px-3 text-sm font-semibold text-[#087f78] hover:underline" onClick={reset}>{t.catalog.reset}</button>
                <label className="sr-only" htmlFor="catalog-sort">{t.catalog.sort}</label>
                <select
                  id="catalog-sort"
                  className="min-h-11 px-3 rounded-xl border border-gray-300 bg-white text-base sm:text-sm"
                  value={sort}
                  onChange={(event) => setSort(event.target.value as Sort)}
                >
                  <option value="newest">{t.catalog.newest}</option>
                  <option value="cheap">{t.catalog.cheap}</option>
                  <option value="expensive">{t.catalog.expensive}</option>
                </select>
              </div>
            </div>

            {error !== null && (
              <div role="alert" className="rounded-2xl border border-gray-200 bg-white p-8 text-center space-y-4">
                <p className="text-gray-700">{serviceErrorText(error, t)}</p>
                <button
                  type="button"
                  className="min-h-11 px-5 rounded-xl bg-[#087f78] text-white text-sm font-bold"
                  onClick={() => {
                    setError(null);
                    setReload((value) => value + 1);
                  }}
                >
                  {t.retry}
                </button>
              </div>
            )}
            {listings && !shown.length && <p className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-gray-700">{t.catalog.empty}</p>}

            <ul className="space-y-5">
              {shown.map((item) => {
                const title = lang === 'vi' ? item.titleVi : item.titleEn;
                return (
                  <li key={item.id} className="bg-white rounded-2xl border border-gray-200 overflow-hidden flex flex-col sm:flex-row">
                    <div className="relative h-44 sm:h-auto sm:w-52 shrink-0 bg-gray-100">
                      {item.imageUrl && (
                        <Image src={item.imageUrl} alt="" fill sizes="(max-width: 640px) 100vw, 208px" unoptimized={!item.imageUrl.startsWith('/')} className="object-cover" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 p-5 flex flex-col">
                      <p className="text-xs text-gray-600">
                        {t.categories[item.category]} · {item.area}
                        {item.partnerRef === 'DEMO' && <span className="ml-2 inline-block rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-900">{t.sample}</span>}
                      </p>
                      <h2 className="mt-1 text-base font-bold text-gray-900 leading-snug">{title}</h2>
                      <p className="mt-1 text-sm text-gray-600 line-clamp-2">{lang === 'vi' ? item.descriptionVi : item.descriptionEn}</p>
                      {item.latitude !== null && (
                        <button type="button" className="self-start min-h-11 text-sm font-semibold text-[#087f78] hover:underline" onClick={() => setMapped(item.id)}>
                          {t.catalog.showOnMap}
                        </button>
                      )}
                      <div className="mt-auto pt-3 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-gray-600">
                          {t.from} <strong className="text-lg text-[#087f78] tabular-nums">{formatVnd(lowest(item))}</strong> {t.units[item.category]}
                        </p>
                        <div className="flex gap-2">
                          <button type="button" className="min-h-11 px-3 rounded-xl border border-[#087f78]/35 text-sm font-semibold text-[#087f78] hover:bg-emerald-50" onClick={() => onAskAi(title)}>
                            {t.catalog.ask}
                          </button>
                          <button type="button" className="min-h-11 px-4 rounded-xl bg-[#087f78] hover:bg-[#066862] text-white text-sm font-bold" onClick={() => onSelect(item.id)}>
                            {t.catalog.view}
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {onMap && (
            <aside className="lg:col-span-5 lg:sticky lg:top-36 bg-white rounded-2xl p-4 border border-gray-200">
              <h2 className="text-sm font-bold text-gray-900">{t.catalog.map}: {lang === 'vi' ? onMap.titleVi : onMap.titleEn}</h2>
              <iframe
                title={t.catalog.map}
                loading="lazy"
                className="mt-3 h-80 w-full rounded-xl border border-gray-200"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${lon - 0.04}%2C${lat - 0.03}%2C${lon + 0.04}%2C${lat + 0.03}&layer=mapnik&marker=${lat}%2C${lon}`}
              />
              <a
                className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[#087f78] hover:underline"
                target="_blank"
                rel="noopener noreferrer"
                href={`https://www.google.com/maps/search/?api=1&query=${lat}%2C${lon}`}
              >
                {t.catalog.directions}
              </a>
            </aside>
          )}
        </div>
      </div>
    </main>
  );
}
