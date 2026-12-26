/** Reading what an admin types. Errors are shown as they are, so they are written for people. */

const BOUNDS = { south: 9.75, north: 10.5, west: 103.7, east: 104.2 };
const onIsland = (lat: number, lon: number) => lat >= BOUNDS.south && lat <= BOUNDS.north && lon >= BOUNDS.west && lon <= BOUNDS.east;

export type Position = { latitude: number | null; longitude: number | null };

/** "10.2140, 103.9610", as Google Maps copies it. */
export function parsePosition(text?: string): Position {
  if (!text?.trim()) return { latitude: null, longitude: null };
  const match = /^\(?\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*\)?$/.exec(text.trim());
  if (!match) throw new Error('Dán đúng dạng 10.2140, 103.9610');
  const [latitude, longitude] = [Number(match[1]), Number(match[2])];
  if (onIsland(latitude, longitude)) return { latitude, longitude };
  if (onIsland(longitude, latitude)) throw new Error('Hai số đang bị đảo: vĩ độ (10.…) đứng trước, kinh độ (103.…) đứng sau');
  throw new Error('Vị trí này nằm ngoài Phú Quốc');
}

/** "8:00", "8h", "8h30" or "8" as "08:00"; null when it is not a time. */
export function parseTime(text: string): string | null {
  const match = /^(\d{1,2})(?:[:h](\d{2})?)?$/i.exec(text.trim());
  if (!match) return null;
  const [hour, minute] = [Number(match[1]), Number(match[2] ?? 0)];
  return hour < 24 && minute < 60 ? `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` : null;
}

/** Weekdays count from Sunday = 0. */
export type Schedule = { from: string; to: string; weekdays: number[]; times: string[] };
const DAY = 86_400_000;

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;

export function countTimes({ from, to, weekdays, times }: Schedule): number {
  const last = Date.parse(to);
  // A half-typed year such as 0002 must not loop for centuries.
  if (!(daysBetween(from, to) <= 400)) return 0;
  let days = 0;
  // Date-only strings are read as UTC, so the weekday does not depend on this computer's zone.
  for (let day = Date.parse(from); day <= last; day += DAY) if (weekdays.includes(new Date(day).getUTCDay())) days += 1;
  return days * times.length;
}

/** Lower case without accents, the way the website searches. */
export const plainText = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g, 'd');

type Publishable = { titleVi: string; titleEn: string; descriptionVi: string; descriptionEn: string; offerings: Array<{ active: boolean }> };

/** Supply enforces the same rule; this says it in Vietnamese before asking. */
export function missingToPublish(listing: Publishable): string[] {
  const missing = ([['titleVi', 'tên tiếng Việt'], ['titleEn', 'tên tiếng Anh'], ['descriptionVi', 'mô tả tiếng Việt'], ['descriptionEn', 'mô tả tiếng Anh']] as const)
    .filter(([field]) => !listing[field].trim())
    .map(([, label]) => label as string);
  return listing.offerings.some((offering) => offering.active) ? missing : [...missing, 'một gói đang mở bán'];
}

export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
