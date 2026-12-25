'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import HeaderSection from '../components/landing/HeaderSection';
import FooterSection from '../components/landing/FooterSection';
import ServicesCatalogView, { type CatalogFilter } from '../components/landing/ServicesCatalogView';
import ListingDialog from '../components/booking/ListingDialog';
import MyBookings from '../components/booking/MyBookings';
import ServiceDetailPanel from '../components/booking/ServiceDetailPanel';
import HomeLanding from './home-landing';
import { detailFor, priceUnitLabel, services, type Lang, type Service, type ServiceCategory } from './catalog';
import AssistantWorkspace, { type Trip } from './assistant-workspace';
import type { ListingCategory } from '../lib/api';
import { formatVnd } from '../lib/format';
import { bookingCopy } from '../lib/i18n';
import type { AssistantReply, ChatMessage, TripPreferences } from './api/assistant/logic';

type View = 'home' | 'services' | 'itinerary' | 'requests';

/** Restaurants are shown for inspiration only; Supply does not sell them in the MVP. */
const LISTING_CATEGORY: Partial<Record<ServiceCategory, ListingCategory>> = { tour: 'TOUR', transport: 'TRANSPORT', wellness: 'SPA', stay: 'STAY', laundry: 'LAUNDRY' };

const name = (s: Service, lang: Lang) => lang === 'vi' ? s.vi : s.en;
const description = (s: Service, lang: Lang) => lang === 'vi' ? s.descriptionVi : s.descriptionEn;

export default function Demo() {
  const [lang, setLang] = useState<Lang>('vi');
  const [view, setView] = useState<View>('home');
  const [selected, setSelected] = useState<Service | null>(null);
  const [listingId, setListingId] = useState<string | null>(null);
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>({});
  const [assistantSeed, setAssistantSeed] = useState('');
  const [conversation, setConversation] = useState<ChatMessage[]>([]);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [planDays, setPlanDays] = useState(3);
  const [planGuests, setPlanGuests] = useState(4);
  const [planInterest, setPlanInterest] = useState('mixed');
  const [planBudget, setPlanBudget] = useState(12000000);
  const [tripMessage, setTripMessage] = useState('');
  const [weather, setWeather] = useState<{ temp: number | null; wind: number | null; wave: number | null; time: string } | null>(null);
  const [weatherState, setWeatherState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const initialView = params.get('view');
    if (initialView && ['home', 'services', 'itinerary', 'requests'].includes(initialView)) {
      setView(initialView as View);
    }
    if (params.get('lang') === 'en') setLang('en');

    const onPop = () => {
      const p = new URLSearchParams(location.search);
      setView((['home', 'services', 'itinerary', 'requests'].includes(p.get('view') || '') ? p.get('view') : 'home') as View);
      setLang(p.get('lang') === 'en' ? 'en' : 'vi');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const weatherUrl =
          'https://api.open-meteo.com/v1/forecast?latitude=10.22&longitude=103.96&current=temperature_2m,wind_speed_10m&timezone=Asia%2FBangkok';
        const marineUrl =
          'https://marine-api.open-meteo.com/v1/marine?latitude=10.03&longitude=104.02&current=wave_height&timezone=Asia%2FBangkok';
        const [a, b] = await Promise.all([fetch(weatherUrl), fetch(marineUrl)]);
        if (!a.ok || !b.ok) throw new Error('forecast unavailable');
        const [w, m] = await Promise.all([a.json(), b.json()]);
        if (!cancelled) {
          setWeather({
            temp: typeof w.current?.temperature_2m === 'number' ? w.current.temperature_2m : null,
            wind: typeof w.current?.wind_speed_10m === 'number' ? w.current.wind_speed_10m : null,
            wave: typeof m.current?.wave_height === 'number' ? m.current.wave_height : null,
            time: w.current?.time || '',
          });
          setWeatherState('ready');
        }
      } catch {
        if (!cancelled) setWeatherState('error');
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const go = (next: View, nextLang = lang) => {
    setView(next);
    setLang(nextLang);
    setSelected(null);
    setListingId(null);
    const p = new URLSearchParams(location.search);
    p.set('view', next);
    p.set('lang', nextLang);
    history.pushState({}, '', '?' + p.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** Sellable services open their live listing; restaurants open an information card. */
  const openService = (service: Service) => {
    if (LISTING_CATEGORY[service.category]) setListingId(service.id);
    else setSelected(service);
  };

  const explore = (category?: ServiceCategory, query?: string) => {
    setCatalogFilter({ category: category && LISTING_CATEGORY[category], query });
    go('services');
  };

  const applyPlan = (reply: Extract<AssistantReply, { kind: 'itinerary' }>) => {
    const activities = reply.plan.days.flatMap((day) => day.activities);
    setTrip({
      days: reply.plan.days.length,
      guests: reply.preferences.guests || planGuests,
      budget: reply.preferences.budgetVnd || planBudget,
      interest: reply.preferences.interest || planInterest,
      ids: activities.map((item) => item.serviceId),
      slots: activities.map((item) => item.time),
      planTitle: reply.plan.title,
      planDays: reply.plan.days,
    });
    setPlanDays(reply.plan.days.length);
    if (reply.preferences.guests) setPlanGuests(reply.preferences.guests);
    if (reply.preferences.budgetVnd) setPlanBudget(reply.preferences.budgetVnd);
    if (reply.preferences.interest) setPlanInterest(reply.preferences.interest);
    setTripMessage('');
  };

  const generateSamplePlan = (preferences?: TripPreferences) => {
    const days = preferences?.days || planDays;
    const guests = preferences?.guests || planGuests;
    const budget = preferences?.budgetVnd || planBudget;
    const choices = services.filter((service) => service.category === 'tour' || service.category === 'restaurant' || service.category === 'stay');
    setTrip({ days, guests, budget, interest: preferences?.interest || planInterest, ids: Array.from({ length: days * 2 }, (_, index) => choices[index % choices.length].id), planTitle: lang === 'vi' ? 'Lịch trình mẫu Phú Quốc' : 'Sample Phu Quoc itinerary' });
    setPlanDays(days);
    setPlanGuests(guests);
    setPlanBudget(budget);
    setTripMessage(lang === 'vi' ? 'Đã tạo lịch trình mẫu từ danh mục minh họa.' : 'Sample plan created from the demo catalog.');
  };

  const selectedDetail = selected ? detailFor(selected.id) : undefined;

  return (
    <div className="site min-h-screen bg-white flex flex-col">
      {/* 1. Header with full navigation matching Image 1 & 4 */}
      <HeaderSection
        currentTab={view}
        onSelectTab={(tabId) => {
          if (tabId === 'price-table') {
            if (view !== 'home') go('home');
            window.setTimeout(() => {
              document.getElementById('price-table')?.scrollIntoView({ behavior: 'smooth' });
            }, 100);
          } else {
            if (tabId === 'services') setCatalogFilter({});
            go(tabId as View);
          }
        }}
        lang={lang}
        onToggleLang={(nextL) => go(view, nextL)}
      />

      {/* 2. Main Views */}
      <div className="flex-1">
        {/* VIEW 1: HOME LANDING */}
        {view === 'home' && (
          <HomeLanding
            lang={lang}
            weather={weather}
            weatherState={weatherState}
            onExplore={explore}
            onSelectService={openService}
            onOpenAssistant={(prompt) => {
              if (prompt) setAssistantSeed(prompt);
              go('itinerary');
            }}
            onPlanCreated={(reply, messages) => {
              setConversation(messages);
              setAssistantSeed('');
              applyPlan(reply);
              go('itinerary');
            }}
          />
        )}

        {/* VIEW 2: SERVICES & REVIEWS CATALOG (MATCHING IMAGE 4 & 5) */}
        {view === 'services' && (
          <ServicesCatalogView
            lang={lang}
            initial={catalogFilter}
            onAskAi={(title) => {
              setAssistantSeed(lang === 'vi' ? `Thêm dịch vụ "${title}" vào lịch trình` : `Add "${title}" to my itinerary`);
              go('itinerary');
            }}
            onSelect={setListingId}
          />
        )}

        {/* VIEW 3: GOPU AI SMART ITINERARY WORKSPACE (MATCHING IMAGE 1, 2, 3) */}
        {view === 'itinerary' && (
          <main className="w-full max-w-7xl mx-auto px-4 py-8">
          <AssistantWorkspace
            initialPrompt={assistantSeed}
            initialMessages={conversation}
            onMessagesChange={setConversation}
            onInitialPromptConsumed={() => setAssistantSeed('')}
            onPlan={applyPlan}
            onUseTemplate={(_text, preferences) => generateSamplePlan(preferences)}
            trip={trip}
            days={planDays}
            guests={planGuests}
            interest={planInterest}
            budget={planBudget}
            onDaysChange={setPlanDays}
            onGuestsChange={setPlanGuests}
            onInterestChange={setPlanInterest}
            onBudgetChange={setPlanBudget}
            onGenerate={() => generateSamplePlan()}
            onUpdateTrip={setTrip}
            onSave={() => { if (trip) { localStorage.setItem('gopu-demo-trip', JSON.stringify(trip)); setTripMessage(lang === 'vi' ? 'Đã lưu trên trình duyệt này.' : 'Saved in this browser.'); } }}
            onShare={() => { void navigator.clipboard.writeText(location.href).then(() => setTripMessage(lang === 'vi' ? 'Đã sao chép liên kết trang.' : 'Page link copied.')); }}
            tripMessage={tripMessage}
            lang={lang}
          />
          </main>
        )}

        {/* VIEW 4: MY BOOKINGS */}
        {view === 'requests' && <MyBookings lang={lang} onExplore={() => explore()} />}
      </div>

      {/* 3. Footer */}
      <FooterSection lang={lang} />

      {listingId && <ListingDialog key={listingId} listingId={listingId} lang={lang} onClose={() => setListingId(null)} onViewBookings={() => go('requests')} />}

      {/* Restaurant information. Not bookable in the MVP. */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onMouseDown={(e) => e.target === e.currentTarget && setSelected(null)}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="restaurant-title" className="bg-white rounded-3xl max-w-lg w-full shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setSelected(null)}
              aria-label={bookingCopy[lang].close}
              className="absolute top-3 right-3 z-10 w-11 h-11 rounded-full bg-white/95 text-gray-700 font-bold shadow-md"
            >
              ✕
            </button>
            <div className="relative h-44 bg-gray-100">
              <Image src={selected.image} alt="" fill sizes="512px" className="object-cover" />
            </div>
            <div className="p-6">
              <h2 id="restaurant-title" className="text-xl font-extrabold text-gray-900">{name(selected, lang)}</h2>
              <p className="mt-2 mb-4 text-sm leading-relaxed text-gray-700">{description(selected, lang)}</p>
              {selectedDetail && <ServiceDetailPanel detail={selectedDetail} category={selected.category} lang={lang} />}
              <p className="mt-4 text-sm text-gray-700">
                {bookingCopy[lang].from} <strong className="text-[#087f78]">{formatVnd(selected.price)}</strong> {priceUnitLabel(selected.priceUnit, lang)} · {bookingCopy[lang].sample}
              </p>
              <a
                className="mt-4 flex min-h-11 items-center justify-center rounded-xl bg-[#087f78] hover:bg-[#066862] text-white text-sm font-bold"
                target="_blank"
                rel="noopener noreferrer"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selected.vi} Phú Quốc`)}`}
              >
                {bookingCopy[lang].catalog.directions}
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
