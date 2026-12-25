import type { Lang } from '../app/catalog';

/** Service times are Phu Quoc times, wherever the traveller's device is. */
const timeZone = 'Asia/Ho_Chi_Minh';

export const formatVnd = (amount: number) => `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;
export const islandDate = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(iso));
export const formatTime = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
export const formatDay = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-GB', { timeZone, weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));
