'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import type { Lang, Service } from '../../app/catalog';
import { ApiError, fetchListings, type Listing, type ListingCategory } from '../../lib/api';
import { bookingCopy, serviceErrorText, siteCopy } from '../../lib/i18n';
import { AREAS, inArea } from '../../lib/island';
import IslandMap from '../island/IslandMap';
import Icon, { CATEGORY_ICON } from '../ui/Icon';
import ListingRow from '../ui/ListingRow';
import FoodMenu from './FoodMenu';
import SeaReport from './SeaReport';

type Props = {
  lang: Lang;
  onSearch: (query?: string) => void;
  onOpenListing: (id: string) => void;
  onOpenRestaurant: (service: Service) => void;
  onPlan: (prompt?: string) => void;
  assistant: boolean;
};

let introPlayed = false;
const CATEGORIES: ListingCategory[] = ['TOUR', 'TRANSPORT', 'STAY', 'SPA', 'LAUNDRY'];

export default function Home({ lang, onSearch, onOpenListing, onOpenRestaurant, onPlan, assistant }: Props) {
  const t = siteCopy[lang].home;
  const booking = bookingCopy[lang];
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [error, setError] = useState<number | null>(null);
  const [reload, setReload] = useState(0);
  const [area, setArea] = useState('');
  const [query, setQuery] = useState('');
  const [prompt, setPrompt] = useState('');
  // Coming back to the home page should not replay the opening.
  const [intro] = useState(() => !introPlayed);
  const board = useRef<HTMLElement>(null);

  useEffect(() => {
    introPlayed = true;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let timer = 0;
    fetchListings({}, controller.signal)
      .then((value) => {
        setListings(value);
        setError(null);
      })
      .catch((reason) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof ApiError ? reason.status : -1);
        // The section fills itself in once the service is back.
        timer = window.setTimeout(() => setReload((value) => value + 1), 10_000);
      });
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [reload]);

  const counts = useMemo(
    () => listings ? Object.fromEntries(AREAS.map(({ name }) => [name, listings.filter((item) => inArea(item.area, name)).length])) : undefined,
    [listings],
  );
  const shown = listings?.filter((item) => inArea(item.area, area));
  const groups = CATEGORIES.map((category) => ({ category, items: shown?.filter((item) => item.category === category) ?? [] })).filter((group) => group.items.length);

  const selectArea = (next: string) => {
    setArea(next);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (next) board.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  };
  const search = (event: FormEvent) => {
    event.preventDefault();
    onSearch(query.trim() || undefined);
  };
  const plan = (event: FormEvent) => {
    event.preventDefault();
    onPlan(prompt.trim() || undefined);
  };

  return (
    <main id="main">
      <section className="overflow-hidden bg-sea">
        <div className="mx-auto grid max-w-7xl gap-x-8 px-4 pt-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:pt-4">
          <div className="lg:self-center lg:pb-16">
            <h1 className="heading max-w-[11ch] text-[clamp(2.75rem,8vw,5.5rem)]">{t.title}</h1>
            <p className="mt-4 max-w-[46ch] text-lg">{t.intro}</p>
            <form onSubmit={search} role="search" className="mt-6 flex max-w-xl gap-2">
              <label className="sr-only" htmlFor="home-search">{t.search}</label>
              <input id="home-search" type="search" maxLength={120} className="field min-h-13 border-ink" placeholder={t.search} value={query} onChange={(event) => setQuery(event.target.value)} />
              <button type="submit" className="btn btn-primary min-h-13 px-6">{t.submit}</button>
            </form>
            <SeaReport lang={lang} />
          </div>
          <div className="pb-6 pt-8 lg:pt-0">
            <IslandMap lang={lang} selected={area} onSelect={selectArea} counts={counts} intro={intro} className="mx-auto w-full max-w-md lg:max-w-none" />
          </div>
        </div>
      </section>

      <section ref={board} aria-labelledby="board-title" className="mx-auto max-w-7xl scroll-mt-4 px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 id="board-title" className="heading text-4xl sm:text-5xl" aria-live="polite">{area ? t.boardIn(area) : t.board}</h2>
          {area && <button type="button" className="btn btn-quiet" onClick={() => setArea('')}>{t.clear}</button>}
        </div>
        {listings?.some((item) => item.partnerRef === 'DEMO') && <p className="mt-3 text-muted">{t.sampleNote}</p>}
        {error !== null && (
          <div role="alert" className="mt-6 flex flex-wrap items-center gap-4 rounded-xl bg-sand p-5">
            <p className="flex-1">{serviceErrorText(error, booking)}</p>
            <button type="button" className="btn btn-quiet" onClick={() => { setError(null); setReload((value) => value + 1); }}>{booking.retry}</button>
          </div>
        )}
        {!listings && error === null && <p role="status" className="mt-6 text-muted">{booking.loading}</p>}
        {listings && !groups.length && <p className="mt-6">{t.emptyArea}</p>}

        <div key={area} className={area ? 'swap-in' : undefined}>
          {groups.map((group) => (
            <section key={group.category} aria-labelledby={`board-${group.category}`} className="mt-8 grid gap-x-8 gap-y-2 border-t-2 border-ink pt-5 lg:grid-cols-[14rem_minmax(0,1fr)]">
              <h3 id={`board-${group.category}`} className="flex items-center gap-3 self-start text-lg font-bold">
                <Icon name={CATEGORY_ICON[group.category]} size={28} aria-hidden="true" className="text-deep" />
                {booking.categories[group.category]}
              </h3>
              <ul className="grid gap-x-8 xl:grid-cols-2">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <ListingRow item={item} lang={lang} view="home" showArea={!area} onOpen={onOpenListing} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {listings && <button type="button" className="btn btn-quiet mt-8" onClick={() => onSearch()}>{t.all}</button>}
      </section>

      {assistant && (
        <>
          <section aria-labelledby="plan-title" className="relative isolate overflow-clip bg-ink">
            {/* `clip`, not `hidden`: a hidden box would become the scroller the drift is measured against. */}
            <div className="drift absolute inset-x-0 -inset-y-[12%] -z-10">
              <Image src="/island-boat.png" alt="" fill sizes="100vw" className="object-cover object-[50%_60%]" />
            </div>
            <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-28">
              <div className="max-w-xl rounded-2xl bg-white p-6 sm:p-8">
                <h2 id="plan-title" className="heading text-3xl sm:text-4xl">{t.planTitle}</h2>
                <p className="mt-3">{t.planBody}</p>
                <form onSubmit={plan} className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <label className="sr-only" htmlFor="home-plan">{t.planPlaceholder}</label>
                  <input id="home-plan" className="field" maxLength={500} placeholder={t.planPlaceholder} value={prompt} onChange={(event) => setPrompt(event.target.value)} />
                  <button type="submit" className="btn btn-primary whitespace-nowrap">{t.planSubmit}</button>
                </form>
                <ul className="mt-3">
                  {t.planIdeas.map((idea) => (
                    <li key={idea}><button type="button" className="min-h-11 text-left font-semibold text-deep underline underline-offset-4" onClick={() => setPrompt(idea)}>{idea}</button></li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <FoodMenu lang={lang} onOpen={onOpenRestaurant} />
        </>
      )}

      <section aria-labelledby="how-title" className="bg-lagoon">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <h2 id="how-title" className="heading text-4xl sm:text-5xl">{t.how}</h2>
          <ol className="steps mt-8 grid md:grid-cols-3">
            {t.steps.map((step, index) => (
              <li key={step.title} className="relative flex gap-4 pb-8 last:pb-0 md:block md:pb-0 md:pr-8">
                {index < t.steps.length - 1 && <span aria-hidden="true" className="step-line absolute bg-ink max-md:bottom-0 max-md:left-[1.3rem] max-md:top-11 max-md:w-0.5 md:left-11 md:right-0 md:top-[1.3rem] md:h-0.5" />}
                <span aria-hidden="true" className="heading grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sun text-xl">{index + 1}</span>
                <div className="md:mt-4">
                  <h3 className="text-lg font-bold">{step.title}</h3>
                  <p className="mt-1">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <button type="button" className="btn btn-primary mt-10 min-h-13 px-6" onClick={() => onSearch()}>{t.all}</button>
        </div>
      </section>
    </main>
  );
}
