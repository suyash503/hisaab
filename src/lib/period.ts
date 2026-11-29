import type { Period } from "@/db/schema";
import { daysBetween, hisaabDueDate, shortDate, todayIST, type ISODate } from "./cycle";

/** The India date a hisaab started (and ended, once cleared). */
export function periodDates(period: Pick<Period, "startedAt" | "closedAt">) {
  return {
    start: todayIST(period.startedAt),
    end: period.closedAt ? todayIST(period.closedAt) : null,
  };
}

/** "Since 28 Nov" while open, "28 Nov – 2 Dec" once cleared. */
export function periodLabel(period: Pick<Period, "startedAt" | "closedAt">, today: ISODate = todayIST()): string {
  const { start, end } = periodDates(period);
  return end ? `${shortDate(start, today)} – ${shortDate(end, today)}` : `Since ${shortDate(start, today)}`;
}

/** How the open hisaab stands against its due date (the next 28th). */
export function dueStatus(period: Pick<Period, "startedAt">, today: ISODate = todayIST()) {
  const due = hisaabDueDate(todayIST(period.startedAt));
  const days = daysBetween(today, due);
  const text =
    days > 1
      ? `Due ${shortDate(due, today)} · ${days} days`
      : days === 1
        ? "Hisaab due tomorrow"
        : days === 0
          ? "Hisaab day today"
          : `Overdue by ${-days} day${days === -1 ? "" : "s"}`;
  return { due, days, overdue: days < 0, text };
}
