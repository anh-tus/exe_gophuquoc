'use client';

import { useState } from 'react';
import { estimateServiceCost, priceUnitLabel, services, type Lang, type Service } from '../../app/catalog';
import { getDayPeriod, type AssistantActivity, type AssistantReply, type ChatMessage } from '../../app/api/assistant/logic';
import { formatVnd } from '../../lib/format';
import { siteCopy } from '../../lib/i18n';
import { sampleDays, type Preferences, type Trip } from '../../lib/trip';
import { useToast } from '../ui/Toast';
import { SERVICE_ICON } from '../ui/Icon';
import Thumb from '../ui/Thumb';
import AssistantChat from './AssistantChat';

type Props = {
  lang: Lang;
  seed: string;
  onSeedConsumed: () => void;
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  trip: Trip | null;
  onTripChange: (trip: Trip) => void;
  onSave: (trip: Trip) => void;
  onOpenService: (service: Service) => void;
};

const DAYS = [1, 2, 3, 4, 5];
const GUESTS = [1, 2, 3, 4, 5, 6, 8, 10];
const BUDGETS = [1_000_000, 3_000_000, 5_000_000, 10_000_000, 12_000_000, 20_000_000, 30_000_000];
const withCurrent = (options: number[], value: number) => (options.includes(value) ? options : [...options, value].sort((a, b) => a - b));
const find = (id: string) => services.find((service) => service.id === id);

export default function Planner({ lang, seed, onSeedConsumed, messages, onMessagesChange, trip, onTripChange, onSave, onOpenService }: Props) {
  const t = siteCopy[lang].planner;
  const toast = useToast();
  const [preferences, setPreferences] = useState<Preferences>({ days: trip?.days.length || 3, guests: trip?.guests ?? 4, budget: trip?.budget ?? 12_000_000, interest: trip?.interest ?? 'mixed' });
  const [search, setSearch] = useState<Extract<AssistantReply, { kind: 'service_search' }> | null>(null);
  const title = (service: Service) => (lang === 'vi' ? service.vi : service.en);

  const applyPlan = (reply: Extract<AssistantReply, { kind: 'itinerary' }>) => {
    const next = {
      days: reply.plan.days.length,
      guests: reply.preferences.guests || preferences.guests,
      budget: reply.preferences.budgetVnd || preferences.budget,
      interest: reply.preferences.interest || preferences.interest,
    };
    setPreferences(next);
    setSearch(null);
    onTripChange({ ...next, title: reply.plan.title, days: reply.plan.days });
  };
  const generate = () => {
    setSearch(null);
    onTripChange({ ...preferences, title: t.sampleTitle, days: sampleDays(preferences) });
    toast(t.sampleMade);
  };

  const editDay = (dayIndex: number, change: (activities: AssistantActivity[]) => AssistantActivity[]) => {
    if (trip) onTripChange({ ...trip, days: trip.days.map((day, index) => (index === dayIndex ? { ...day, activities: change(day.activities) } : day)) });
  };
  const swap = (dayIndex: number, position: number, service: Service) => {
    const peers = services.filter((item) => item.category === service.category);
    const next = peers[(peers.findIndex((item) => item.id === service.id) + 1) % peers.length];
    // The note, route and tips were written for the previous place.
    editDay(dayIndex, (activities) => activities.map((item, index) => (index === position ? { ...item, serviceId: next.id, note: '', logistics: '', tips: '' } : item)));
  };

  const nightsCounted = new Set<string>();
  const total = trip?.days.flatMap((day) => day.activities).reduce((sum, activity) => {
    const service = find(activity.serviceId);
    if (!service) return sum;
    if (service.priceUnit === 'per-night') {
      if (nightsCounted.has(service.id)) return sum;
      nightsCounted.add(service.id);
    }
    return sum + estimateServiceCost(service, trip.guests, trip.days.length);
  }, 0) ?? 0;

  const copyPlan = () => {
    if (!trip) return;
    const lines = trip.days.flatMap((day, index) => [t.day(index + 1), ...day.activities.map((activity) => {
      const service = find(activity.serviceId);
      return `  ${activity.time} ${service ? title(service) : ''}`;
    })]);
    navigator.clipboard.writeText([trip.title, ...lines].join('\n')).then(() => toast(t.copied), () => toast(t.copyFailed));
  };

  const number = (key: 'days' | 'guests' | 'budget', label: string, options: number[], format: (value: number) => string = String) => (
    <div>
      <label className="mb-1 block text-sm font-semibold" htmlFor={`plan-${key}`}>{label}</label>
      <select id={`plan-${key}`} className="field" value={preferences[key]} onChange={(event) => setPreferences({ ...preferences, [key]: Number(event.target.value) })}>
        {withCurrent(options, preferences[key]).map((value) => <option key={value} value={value}>{format(value)}</option>)}
      </select>
    </div>
  );

  return (
    <main id="main" className="mx-auto grid w-full max-w-7xl items-start gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[23rem_minmax(0,1fr)]">
      <AssistantChat
        lang={lang}
        initialPrompt={seed}
        onInitialPromptConsumed={onSeedConsumed}
        messages={messages}
        onMessagesChange={onMessagesChange}
        currentPlan={trip ? { title: trip.title, days: trip.days } : null}
        onPlan={applyPlan}
        onSearch={setSearch}
        onUseTemplate={generate}
      />

      <section aria-labelledby="plan-heading" className="min-w-0">
        <h1 id="plan-heading" className="heading text-4xl sm:text-5xl">{search ? search.title || t.results : trip?.title || t.title}</h1>

        {search ? (
          <>
            <p className="mt-3">{search.message}</p>
            <ul className="mt-5 divide-y divide-line border-y-2 border-ink">
              {search.recommendations.flatMap((item) => {
                const service = find(item.serviceId);
                return service ? [(
                  <li key={service.id} className="flex gap-4 py-4">
                    <Thumb src={service.image} icon={SERVICE_ICON[service.category]} sizes="128px" className="h-24 w-32 rounded-xl max-[480px]:hidden" />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-lg font-bold leading-snug">{title(service)}</h2>
                      <p className="text-muted">{service.area}, {formatVnd(service.price)} {priceUnitLabel(service.priceUnit, lang)}</p>
                      <p className="mt-1">{item.reason}</p>
                      <button type="button" className="btn btn-quiet mt-2" onClick={() => onOpenService(service)}>{service.category === 'restaurant' ? t.info : t.book}</button>
                    </div>
                  </li>
                )] : [];
              })}
              {!search.recommendations.some((item) => find(item.serviceId)) && <li className="py-6">{t.noResults}</li>}
            </ul>
            <button type="button" className="btn btn-quiet mt-5" onClick={() => setSearch(null)}>{t.backToPlan}</button>
          </>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-2 items-end gap-3 xl:grid-cols-[6rem_6rem_1fr_1fr_auto]">
              {number('days', t.days, DAYS)}
              {number('guests', t.guests, GUESTS)}
              <div>
                <label className="mb-1 block text-sm font-semibold" htmlFor="plan-interest">{t.interest}</label>
                <select id="plan-interest" className="field" value={preferences.interest in t.interests ? preferences.interest : 'mixed'} onChange={(event) => setPreferences({ ...preferences, interest: event.target.value })}>
                  {Object.entries(t.interests).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                </select>
              </div>
              {number('budget', t.budget, BUDGETS, formatVnd)}
              <button type="button" className="btn btn-quiet col-span-2 whitespace-nowrap xl:col-span-1" onClick={generate}>{t.generate}</button>
            </div>

            {!trip && (
              <div className="mt-8 rounded-2xl border-2 border-dashed border-[#8fa9bc] p-8 sm:p-12">
                <h2 className="text-xl font-bold">{t.empty}</h2>
                <p className="mt-2 max-w-[55ch] text-muted">{t.emptyBody}</p>
              </div>
            )}

            {trip && (
              <>
                <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-4">
                  <p>
                    <span className="block text-sm text-muted">{t.total}</span>
                    <strong className="text-2xl tabular-nums">{formatVnd(total)}</strong>
                    {total > trip.budget && <span className="ml-3 font-bold text-alert">{t.overBudget}</span>}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn btn-quiet" onClick={copyPlan}>{t.copy}</button>
                    <button type="button" className="btn btn-primary" onClick={() => onSave(trip)}>{t.save}</button>
                  </div>
                </div>
                <p className="mt-3 text-sm text-muted">{t.note}</p>
                {trip.days.map((day, dayIndex) => (
                  <section key={dayIndex} aria-labelledby={`day-${dayIndex}`} className="mt-8">
                    <h2 id={`day-${dayIndex}`} className="heading text-3xl">{t.day(dayIndex + 1)}</h2>
                    {!day.activities.length && <p className="mt-2 text-muted">{t.noActivity}</p>}
                    <ol className="mt-3">
                      {day.activities.map((activity, position) => {
                        const service = find(activity.serviceId);
                        if (!service) return null;
                        return (
                          <li key={`${position}-${service.id}`} className="grid grid-cols-[3.75rem_minmax(0,1fr)] gap-x-4 sm:grid-cols-[5rem_minmax(0,1fr)]">
                            <div className="pt-1 text-right leading-tight">
                              <strong className="block text-lg tabular-nums">{activity.time}</strong>
                              <span className="text-sm text-muted">{t.periods[getDayPeriod(activity.time)]}</span>
                            </div>
                            <div className="relative border-l-2 border-sea pb-8 pl-5">
                              <span aria-hidden="true" className="absolute -left-[9px] top-2 h-4 w-4 rounded-full border-2 border-ink bg-sun" />
                              <div className="flex gap-4">
                                <div className="min-w-0 flex-1">
                                  <h3 className="text-lg font-bold leading-snug">{title(service)}</h3>
                                  <p className="text-muted">{service.area}, {activity.durationMinutes} {t.minutes}, {formatVnd(service.price)} {priceUnitLabel(service.priceUnit, lang)}</p>
                                  <p className="mt-1">{activity.note || (lang === 'vi' ? service.descriptionVi : service.descriptionEn)}</p>
                                  {activity.logistics && <p className="mt-1"><strong>{t.logistics}:</strong> {activity.logistics}</p>}
                                  {activity.tips && <p className="mt-1"><strong>{t.tips}:</strong> {activity.tips}</p>}
                                </div>
                                <Thumb src={service.image} icon={SERVICE_ICON[service.category]} sizes="128px" className="h-24 w-32 rounded-xl max-[480px]:hidden" />
                              </div>
                              <div className="mt-2 flex flex-wrap items-center gap-x-5">
                                {[
                                  { text: service.category === 'restaurant' ? t.info : t.book, run: () => onOpenService(service) },
                                  { text: t.replace, run: () => swap(dayIndex, position, service) },
                                  { text: t.remove, run: () => editDay(dayIndex, (activities) => activities.filter((_, index) => index !== position)) },
                                ].map((action) => (
                                  <button key={action.text} type="button" aria-label={`${action.text}: ${title(service)}`} className="min-h-11 font-semibold text-deep underline underline-offset-4" onClick={action.run}>{action.text}</button>
                                ))}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                ))}
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}
