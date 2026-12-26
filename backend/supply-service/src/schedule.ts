import { BadRequestException } from '@nestjs/common';

const DAY = 86_400_000;
const PHU_QUOC = 7 * 3_600_000;
const MAX_DAYS = 92;
const MAX_SLOTS = 500;

/** Midnight UTC of a calendar date, or null when that date does not exist. */
function calendarDay(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const day = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(day.getTime()) && day.toISOString().startsWith(value) ? day.getTime() : null;
}

/** Start times for a repeating schedule, given in Phu Quoc time. Times already past are left out. */
export function slotTimes(input: unknown, now = new Date()): Date[] {
  const { from, to, weekdays, times } = (input ?? {}) as Record<string, unknown>;
  const first = calendarDay(from);
  const last = calendarDay(to);
  if (first === null || last === null || last < first) throw new BadRequestException('Invalid date range');
  if ((last - first) / DAY >= MAX_DAYS) throw new BadRequestException(`Choose at most ${MAX_DAYS} days at a time`);
  if (!Array.isArray(weekdays) || !weekdays.length || weekdays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) throw new BadRequestException('Choose at least one weekday');
  if (!Array.isArray(times) || !times.length || times.some((time) => typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) throw new BadRequestException('Choose at least one start time');
  const minutes = [...new Set(times as string[])].map((time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))).sort((a, b) => a - b);
  const result: Date[] = [];
  for (let day = first; day <= last; day += DAY) {
    if (!weekdays.includes(new Date(day).getUTCDay())) continue;
    for (const minute of minutes) {
      const start = new Date(day + minute * 60_000 - PHU_QUOC);
      if (start > now) result.push(start);
    }
  }
  if (!result.length) throw new BadRequestException('No future times in this schedule');
  if (result.length > MAX_SLOTS) throw new BadRequestException(`Create at most ${MAX_SLOTS} times at once`);
  return result;
}
