import type { Lang } from '../app/catalog';

/** Service times are Phu Quoc times, wherever the traveller's device is. */
const timeZone = 'Asia/Ho_Chi_Minh';

export const formatVnd = (amount: number) => `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;
export const islandDate = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(iso));
export const formatTime = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
export function formatDayParts(iso: string, lang: Lang): { weekday: string; date: string } {
  const locale = lang === 'vi' ? 'vi-VN' : 'en-GB';
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone, ...options }).format(new Date(iso));
  return { weekday: part({ weekday: 'short' }), date: part({ day: 'numeric', month: 'numeric' }) };
}
