'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import ListingPage from '../components/booking/ListingPage';
import MyBookings from '../components/booking/MyBookings';
import RestaurantDialog from '../components/booking/RestaurantDialog';
import Catalog from '../components/catalog/Catalog';
import Home from '../components/home/Home';
import Planner from '../components/planner/Planner';
import AuthDialog from '../components/site/AuthDialog';
import { BottomNav, SiteFooter, SiteHeader } from '../components/site/SiteChrome';
import { useToast } from '../components/ui/Toast';
import { siteCopy } from '../lib/i18n';
import { placeHref, readPlace, type Place, type View } from '../lib/location';
import { loadTrip, saveTrip, type Trip } from '../lib/trip';
import type { ChatMessage } from './api/assistant/logic';
import type { Lang, Service } from './catalog';

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Without the assistant, everything built on the sample catalog is hidden: the planner and the restaurants. */
export default function Site({ initial, assistant }: { initial: Place; assistant: boolean }) {
  const toast = useToast();
  const [lang, setLang] = useState<Lang>(initial.lang);
  const [view, setView] = useState<View>(initial.view);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [listingId, setListingId] = useState<string | null>(initial.listingId);
  // Where the list was scrolled to, so closing a service returns to the same row.
  const listScroll = useRef(0);
  const shownListing = useRef(listingId);
  // Only a page opened from a list here has somewhere to go back to.
  const openedHere = useRef(false);
  const [restaurant, setRestaurant] = useState<Service | null>(null);
  const [seed, setSeed] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => {
      const next = readPlace(new URLSearchParams(location.search), assistant);
      setView(next.view);
      setLang(next.lang);
      setListingId(next.listingId);
      setRestaurant(null);
      openedHere.current = false;
    };
    setTrip(loadTrip());
    setReady(true);
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [assistant]);

  useBrowserLayoutEffect(() => {
    if (shownListing.current === listingId) return;
    shownListing.current = listingId;
    window.scrollTo({ top: listingId ? 0 : listScroll.current, behavior: 'instant' });
  }, [listingId]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const push = (place: Place) => history.pushState({}, '', placeHref(place, location.search));
  const go = (next: View) => {
    listScroll.current = 0;
    setView(next);
    setListingId(null);
    setRestaurant(null);
    push({ view: next, lang, listingId: null });
    window.scrollTo({ top: 0 });
  };
  const changeLang = (next: Lang) => {
    setLang(next);
    push({ view, lang: next, listingId });
    openedHere.current = false;
  };
  const openListing = (id: string) => {
    if (!listingId) {
      listScroll.current = window.scrollY;
      openedHere.current = true;
    } else {
      openedHere.current = false;
    }
    setListingId(id);
    push({ view, lang, listingId: id });
  };
  const closeListing = () => {
    if (openedHere.current) {
      history.back();
      return;
    }
    setListingId(null);
    push({ view, lang, listingId: null });
  };
  const search = (query = '') => {
    setCatalogQuery(query);
    go('services');
  };
  const plan = (prompt = '') => {
    setSeed(prompt);
    go('itinerary');
  };
  const askAi = assistant ? (title: string) => plan(siteCopy[lang].planner.ask(title)) : undefined;
  const openService = (service: Service) => {
    if (service.category === 'restaurant') setRestaurant(service);
    else openListing(service.id);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader lang={lang} assistant={assistant} view={listingId && view === 'home' ? 'services' : view} onLang={changeLang} onNavigate={(next) => (next === 'services' ? search() : go(next))} />
      {listingId && (
        <ListingPage
          key={listingId}
          listingId={listingId}
          lang={lang}
          view={view}
          onBack={closeListing}
          onOpenListing={openListing}
          onAskAi={askAi}
          onViewBookings={() => go('requests')}
        />
      )}
      {/* The list stays mounted under a service, so its filters survive going back. */}
      <div hidden={Boolean(listingId)} className={listingId ? undefined : 'contents'}>
        {view === 'home' && <Home lang={lang} onSearch={search} onOpenListing={openListing} onOpenRestaurant={setRestaurant} onPlan={plan} assistant={assistant} />}
        {view === 'services' && <Catalog key={catalogQuery} lang={lang} initialQuery={catalogQuery} onSelect={openListing} onAskAi={askAi} />}
        {view === 'itinerary' && (
          <Planner
            // Remounts once the saved trip has been read, so its settings fill the form.
            key={String(ready)}
            lang={lang}
            seed={seed}
            onSeedConsumed={() => setSeed('')}
            messages={messages}
            onMessagesChange={setMessages}
            trip={trip}
            onTripChange={setTrip}
            onSave={(value) => {
              saveTrip(value);
              toast(siteCopy[lang].planner.saved);
            }}
            onOpenService={openService}
          />
        )}
        {view === 'requests' && <MyBookings lang={lang} onExplore={() => search()} />}
      </div>
      <SiteFooter lang={lang} />
      {!listingId && <BottomNav lang={lang} assistant={assistant} view={view} onNavigate={(next) => (next === 'services' ? search() : go(next))} />}

      <AuthDialog lang={lang} />
      {restaurant && <RestaurantDialog service={restaurant} lang={lang} onClose={() => setRestaurant(null)} />}
    </div>
  );
}
