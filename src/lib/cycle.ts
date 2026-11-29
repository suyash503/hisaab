// The flat closes its hisaab on the 28th. A "month" (cycle) runs from the 28th
// up to and including the 27th of the next calendar month.
// 28 is safe in every month, February included, so no cycle ever skips a start day.

export const CYCLE_START_DAY = 28;
export const TIME_ZONE = "Asia/Kolkata";

/** A calendar date as "YYYY-MM-DD", with no time or time zone attached. */
export type ISODate = string;

export interface Cycle {
  /** First day of the cycle (always the 28th). Doubles as the cycle's id. */
  start: ISODate;
  /** Last day of the cycle (the 27th of the following month). */
  end: ISODate;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function toISODate(year: number, month: number, day: number): ISODate {
  // month is 1-12; Date.UTC normalises overflow (month 13 → January next year)
  const d = new Date(Date.UTC(year, month - 1, day));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function parseISODate(date: ISODate): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error(`Not a YYYY-MM-DD date: ${date}`);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (toISODate(year, month, day) !== date) throw new Error(`Not a real date: ${date}`);
  return { year, month, day };
}

export function isISODate(value: string): boolean {
  try {
    parseISODate(value);
    return true;
  } catch {
    return false;
  }
}

/** Today's date in India, whatever time zone the server runs in (Vercel runs in UTC). */
export function todayIST(now: Date = new Date()): ISODate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts; // en-CA formats as YYYY-MM-DD
}

/** The cycle a given date belongs to. */
export function cycleFor(date: ISODate): Cycle {
  const { year, month, day } = parseISODate(date);
  const startMonth = day >= CYCLE_START_DAY ? month : month - 1;
  return cycleStartingAt(toISODate(year, startMonth, CYCLE_START_DAY));
}

function cycleStartingAt(start: ISODate): Cycle {
  const { year, month } = parseISODate(start);
  return { start, end: toISODate(year, month + 1, CYCLE_START_DAY - 1) };
}

export function shiftCycle(cycle: Cycle, by: number): Cycle {
  const { year, month } = parseISODate(cycle.start);
  return cycleStartingAt(toISODate(year, month + by, CYCLE_START_DAY));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "28 Nov – 27 Dec", with years added only when they differ from the current one. */
export function cycleLabel(cycle: Cycle, today: ISODate = todayIST()): string {
  const s = parseISODate(cycle.start);
  const e = parseISODate(cycle.end);
  const thisYear = parseISODate(today).year;
  const showYear = s.year !== thisYear || e.year !== thisYear;
  const fmt = (d: { year: number; month: number; day: number }) =>
    `${d.day} ${MONTHS[d.month - 1]}${showYear ? ` ${d.year}` : ""}`;
  return `${fmt(s)} – ${fmt(e)}`;
}

/** "Mon, 28 Nov" style label for a single day heading. */
export function dayLabel(date: ISODate, today: ISODate = todayIST()): string {
  if (date === today) return "Today";
  const { year, month, day } = parseISODate(date);
  const t = parseISODate(today);
  if (toISODate(t.year, t.month, t.day - 1) === date) return "Yesterday";
  const weekday = new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-IN", {
    weekday: "short",
    timeZone: "UTC",
  });
  return `${weekday}, ${day} ${MONTHS[month - 1]}${year !== t.year ? ` ${year}` : ""}`;
}

export function addDays(date: ISODate, days: number): ISODate {
  const { year, month, day } = parseISODate(date);
  return toISODate(year, month, day + days);
}

/** Whole days from a to b (positive when b is later). */
export function daysBetween(a: ISODate, b: ISODate): number {
  const ms = (d: ISODate) => {
    const { year, month, day } = parseISODate(d);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((ms(b) - ms(a)) / 86_400_000);
}

/**
 * When a hisaab that started on `start` is due: the first 28th at least a week later.
 * Cleared on time (28 Nov), a day early (27 Nov) or late (2 Dec), the next one is due 28 Dec.
 * The hisaab doesn't close by itself on that day: it stays open until someone clears it.
 */
export function hisaabDueDate(start: ISODate): ISODate {
  return addDays(cycleFor(addDays(start, 7)).end, 1);
}

/** "28 Nov", with the year only when it isn't the current one. */
export function shortDate(date: ISODate, today: ISODate = todayIST()): string {
  const { year, month, day } = parseISODate(date);
  return `${day} ${MONTHS[month - 1]}${year !== parseISODate(today).year ? ` ${year}` : ""}`;
}

/** Whole days left in the cycle, counting today. */
export function daysLeft(cycle: Cycle, today: ISODate): number {
  const ms = (d: ISODate) => {
    const { year, month, day } = parseISODate(d);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((ms(cycle.end) - ms(today)) / 86_400_000) + 1;
}
