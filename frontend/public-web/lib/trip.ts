import { services, type ServiceCategory } from '../app/catalog';
import type { AssistantPlan } from '../app/api/assistant/logic';

export type Preferences = { days: number; guests: number; budget: number; interest: string };
export type Trip = Omit<Preferences, 'days'> & { title: string; days: AssistantPlan['days'] };

const STORAGE_KEY = 'gopu-trip';
const MORNING: Record<string, ServiceCategory[]> = { beach: ['tour'], calm: ['wellness', 'tour'], mixed: ['tour', 'wellness'] };
const SLOTS = [
  { time: '09:00', endTime: '12:00', durationMinutes: 180 },
  { time: '12:30', endTime: '13:30', durationMinutes: 60 },
  { time: '16:30', endTime: '18:00', durationMinutes: 90 },
];

/** A starting point to edit: a morning outing, lunch and an afternoon outing for each day. */
export function sampleDays({ days, interest }: Preferences): AssistantPlan['days'] {
  const outings = (MORNING[interest] ?? MORNING.mixed).flatMap((category) => services.filter((service) => service.category === category));
  const meals = services.filter((service) => service.category === 'restaurant');
  return Array.from({ length: days }, (_, day) => ({
    day: day + 1,
    activities: [outings[(day * 2) % outings.length], meals[day % meals.length], outings[(day * 2 + 1) % outings.length]].map((service, index) => ({
      ...SLOTS[index],
      serviceId: service.id,
      note: '',
      logistics: '',
      tips: '',
    })),
  }));
}

export function saveTrip(trip: Trip) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trip));
}

export function loadTrip(): Trip | null {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Trip | null;
    const valid = value && typeof value.title === 'string' && Number.isFinite(value.guests) && Number.isFinite(value.budget)
      && Array.isArray(value.days) && value.days.every((day) => Array.isArray(day?.activities) && day.activities.every((item) => typeof item?.serviceId === 'string' && typeof item.time === 'string'));
    return valid ? value : null;
  } catch {
    return null;
  }
}
