'use client';

import { useEffect, useState } from 'react';
import ListingDialog from '../components/booking/ListingDialog';
import MyBookings from '../components/booking/MyBookings';
import RestaurantDialog from '../components/booking/RestaurantDialog';
import Catalog from '../components/catalog/Catalog';
import Home from '../components/home/Home';
import Planner from '../components/planner/Planner';
import { BottomNav, SiteFooter, SiteHeader, type View } from '../components/site/SiteChrome';
import { useToast } from '../components/ui/Toast';
import { siteCopy } from '../lib/i18n';
import { loadTrip, saveTrip, type Trip } from '../lib/trip';
import type { ChatMessage } from './api/assistant/logic';
import type { Lang, Service } from './catalog';

const VIEWS: View[] = ['home', 'services', 'itinerary', 'requests'];

function readLocation(): { view: View; lang: Lang } {
  const params = new URLSearchParams(location.search);
  const view = params.get('view') as View;
  return { view: VIEWS.includes(view) ? view : 'home', lang: params.get('lang') === 'en' ? 'en' : 'vi' };
}

export default function Site() {
  const toast = useToast();
  const [lang, setLang] = useState<Lang>('vi');
  const [view, setView] = useState<View>('home');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [listingId, setListingId] = useState<string | null>(null);
  const [restaurant, setRestaurant] = useState<Service | null>(null);
  const [seed, setSeed] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => {
      const next = readLocation();
      setView(next.view);
      setLang(next.lang);
      setListingId(null);
      setRestaurant(null);
    };
    sync();
    setTrip(loadTrip());
    setReady(true);
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const pushLocation = (nextView: View, nextLang: Lang) => {
    const params = new URLSearchParams(location.search);
    params.set('view', nextView);
    params.set('lang', nextLang);
    history.pushState({}, '', `?${params}`);
  };
  const go = (next: View) => {
    setView(next);
    setListingId(null);
    setRestaurant(null);
    pushLocation(next, lang);
    window.scrollTo({ top: 0 });
  };
  const changeLang = (next: Lang) => {
    setLang(next);
    pushLocation(view, next);
  };
  const search = (query = '') => {
    setCatalogQuery(query);
    go('services');
  };
  const plan = (prompt = '') => {
    setSeed(prompt);
    go('itinerary');
  };
  const openService = (service: Service) => {
    if (service.category === 'restaurant') setRestaurant(service);
    else setListingId(service.id);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader lang={lang} view={view} onLang={changeLang} onNavigate={(next) => (next === 'services' ? search() : go(next))} />
      {view === 'home' && <Home lang={lang} onSearch={search} onOpenListing={setListingId} onOpenRestaurant={setRestaurant} onPlan={plan} />}
      {view === 'services' && <Catalog key={catalogQuery} lang={lang} initialQuery={catalogQuery} onSelect={setListingId} onAskAi={(title) => plan(siteCopy[lang].planner.ask(title))} />}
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
      <SiteFooter lang={lang} />
      <BottomNav lang={lang} view={view} onNavigate={(next) => (next === 'services' ? search() : go(next))} />

      {listingId && <ListingDialog key={listingId} listingId={listingId} lang={lang} onClose={() => setListingId(null)} onViewBookings={() => go('requests')} />}
      {restaurant && <RestaurantDialog service={restaurant} lang={lang} onClose={() => setRestaurant(null)} />}
    </div>
  );
}
