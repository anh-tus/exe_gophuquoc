'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Lang } from '../../app/catalog';
import { ApiError, fetchListings, hasPriceRange, lowestPrice, type Listing, type ListingCategory } from '../../lib/api';
import { formatVnd, islandDate } from '../../lib/format';
import { bookingCopy, serviceErrorText, siteCopy } from '../../lib/i18n';
import { AREAS, inArea } from '../../lib/island';
import IslandMap from '../island/IslandMap';
import Icon, { CATEGORY_ICON } from '../ui/Icon';
import ListingLink from '../ui/ListingLink';
import Thumb from '../ui/Thumb';

type Props = { lang: Lang; initialQuery: string; onAskAi?: (title: string) => void; onSelect: (id: string) => void };

const PRICES = { any: {}, under: { maxPriceVnd: '499999' }, middle: { minPriceVnd: '500000', maxPriceVnd: '1000000' }, above: { minPriceVnd: '1000001' } };
type Price = keyof typeof PRICES;
type Sort = 'newest' | 'cheap' | 'expensive';
const label = 'mb-1 block text-sm font-semibold';

export default function Catalog({ lang, initialQuery, onAskAi, onSelect }: Props) {
  const t = bookingCopy[lang];
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<ListingCategory | ''>('');
  const [area, setArea] = useState('');
  const [price, setPrice] = useState<Price>('any');
  const [date, setDate] = useState('');
  const [guests, setGuests] = useState('');
  const [sort, setSort] = useState<Sort>('newest');
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [error, setError] = useState<number | null>(null);
  const [reload, setReload] = useState(0);

  // The area is applied here rather than on the server, so the map can keep showing counts everywhere.
  useEffect(() => {
    const controller = new AbortController();
    // Wait for a pause in typing before asking the server.
    const timer = window.setTimeout(() => {
      fetchListings({ query: query.trim(), category: category || undefined, date, guests, ...PRICES[price] }, controller.signal)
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
  }, [query, category, price, date, guests, reload]);

  const counts = useMemo(
    () => listings ? Object.fromEntries(AREAS.map(({ name }) => [name, listings.filter((item) => inArea(item.area, name)).length])) : undefined,
    [listings],
  );
  const shown = useMemo(() => {
    const matches = (listings ?? []).filter((item) => inArea(item.area, area));
    if (sort === 'newest') return matches;
    return matches.sort((a, b) => (sort === 'cheap' ? lowestPrice(a) - lowestPrice(b) : lowestPrice(b) - lowestPrice(a)));
  }, [listings, area, sort]);

  const reset = () => {
    setQuery('');
    setCategory('');
    setArea('');
    setPrice('any');
    setDate('');
    setGuests('');
  };

  return (
    <main id="main" className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="heading text-4xl sm:text-5xl">{t.catalog.title}</h1>
      <p className="mt-3 max-w-[60ch] text-muted">{t.catalog.intro}</p>

      <div className="mt-6">
        <label className="sr-only" htmlFor="catalog-query">{t.catalog.search}</label>
        <input id="catalog-query" type="search" maxLength={120} className="field min-h-13" placeholder={t.catalog.search} value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <fieldset className="-mx-4 mt-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <legend className="sr-only">{t.catalog.category}</legend>
        <div className="flex w-max gap-2 p-1 sm:w-auto sm:flex-wrap">
          {(['', ...Object.keys(t.categories)] as Array<ListingCategory | ''>).map((key) => (
            <label key={key} className="relative flex min-h-11 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border-[1.5px] border-[#8fa9bc] px-4 font-semibold hover:bg-mist has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-deep">
              <input type="radio" name="category" className="sr-only" checked={category === key} onChange={() => setCategory(key)} />
              {key && <Icon name={CATEGORY_ICON[key]} size={20} aria-hidden="true" />}
              {key ? t.categories[key] : t.catalog.allCategories}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <section aria-busy={!listings && error === null}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="lg:hidden">
              <label className={label} htmlFor="catalog-area">{t.catalog.area}</label>
              <select id="catalog-area" className="field" value={area} onChange={(event) => setArea(event.target.value)}>
                <option value="">{t.catalog.allAreas}</option>
                {AREAS.map((item) => <option key={item.name}>{item.name}</option>)}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="catalog-price">{t.catalog.price}</label>
              <select id="catalog-price" className="field" value={price} onChange={(event) => setPrice(event.target.value as Price)}>
                <option value="any">{t.catalog.anyPrice}</option>
                <option value="under">{t.catalog.under}</option>
                <option value="middle">{t.catalog.middle}</option>
                <option value="above">{t.catalog.above}</option>
              </select>
            </div>
            <div>
              <label className={label} htmlFor="catalog-date">{t.catalog.date}</label>
              <input id="catalog-date" type="date" className="field" min={islandDate(new Date().toISOString())} value={date} onChange={(event) => setDate(event.target.value)} />
            </div>
            <div>
              <label className={label} htmlFor="catalog-guests">{t.catalog.guests}</label>
              <input id="catalog-guests" type="number" inputMode="numeric" min={1} max={100} className="field" value={guests} onChange={(event) => setGuests(event.target.value.replace(/\D/g, ''))} />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink pb-3">
            <p role="status" className="font-bold">{listings ? t.catalog.found(shown.length) : error === null ? t.loading : ''}</p>
            <div className="flex items-center gap-2">
              <button type="button" className="min-h-11 px-2 font-semibold text-deep underline underline-offset-4" onClick={reset}>{t.catalog.reset}</button>
              <label className="sr-only" htmlFor="catalog-sort">{t.catalog.sort}</label>
              <select id="catalog-sort" className="field w-auto" value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
                <option value="newest">{t.catalog.newest}</option>
                <option value="cheap">{t.catalog.cheap}</option>
                <option value="expensive">{t.catalog.expensive}</option>
              </select>
            </div>
          </div>

          {shown.some((item) => item.partnerRef === 'DEMO') && <p className="mt-3 text-sm text-muted">{siteCopy[lang].home.sampleNote}</p>}
          {error !== null && (
            <div role="alert" className="mt-6 flex flex-wrap items-center gap-4 rounded-xl bg-sand p-5">
              <p className="flex-1">{serviceErrorText(error, t)}</p>
              <button type="button" className="btn btn-quiet" onClick={() => { setError(null); setReload((value) => value + 1); }}>{t.retry}</button>
            </div>
          )}
          {listings && !shown.length && <p className="py-10 text-lg">{t.catalog.empty}</p>}

          <ul key={area} className={`divide-y divide-line ${area ? 'swap-in' : ''}`}>
            {shown.map((item) => {
              const title = lang === 'vi' ? item.titleVi : item.titleEn;
              return (
                <li key={item.id} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-4 gap-y-3 py-5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-x-6">
                  <Thumb src={item.imageUrl} icon={CATEGORY_ICON[item.category]} sizes="(max-width: 640px) 96px, 208px" className="h-24 rounded-xl sm:row-span-2 sm:h-40" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-sm text-muted">
                      <Icon name={CATEGORY_ICON[item.category]} size={18} aria-hidden="true" className="shrink-0" />
                      {item.area}
                    </p>
                    <h2 className="mt-0.5 text-lg font-bold leading-snug"><ListingLink id={item.id} lang={lang} view="services" onOpen={onSelect} className="hover:text-deep">{title}</ListingLink></h2>
                    <p className="mt-1 hidden text-muted sm:line-clamp-2">{lang === 'vi' ? item.descriptionVi : item.descriptionEn}</p>
                  </div>
                  <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 sm:col-span-1 sm:col-start-2 sm:self-end">
                    <p>{hasPriceRange(item) && <span className="text-sm text-muted">{t.from} </span>}<strong className="text-lg tabular-nums">{formatVnd(lowestPrice(item))}</strong> <span className="text-sm text-muted">{t.units[item.category]}</span></p>
                    <div className="flex gap-2">
                      {onAskAi && <button type="button" className="btn btn-quiet px-4" onClick={() => onAskAi(title)}>{t.catalog.ask}</button>}
                      <ListingLink id={item.id} lang={lang} view="services" onOpen={onSelect} className="btn btn-primary px-4">{t.catalog.view}</ListingLink>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="sticky top-6 hidden overflow-hidden rounded-2xl bg-sea p-4 lg:block">
          <IslandMap lang={lang} selected={area} onSelect={setArea} counts={counts} />
          <p className="mt-2 text-sm">{siteCopy[lang].map.illustrative}</p>
        </aside>
      </div>
    </main>
  );
}
