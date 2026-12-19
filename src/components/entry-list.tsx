import type { Member, Settlement } from "@/db/schema";
import { categoryById } from "@/lib/categories";
import { dayLabel, type ISODate } from "@/lib/cycle";
import type { ExpenseRow } from "@/lib/data";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Money, nameOf } from "./ui";

type Entry =
  | { kind: "expense"; date: ISODate; at: Date; expense: ExpenseRow }
  | { kind: "settlement"; date: ISODate; at: Date; settlement: Settlement };

function splitText(e: ExpenseRow, members: Member[], meId: number): string {
  const ids = e.shares.map((s) => s.memberId);
  if (ids.length === members.length) return `split ${ids.length} ways`;
  // mid-sentence, so "you" not "You"
  const names = ids.map((id) => (id === meId ? "you" : nameOf(members, id)));
  if (ids.length === 1) return `for ${names[0]}`;
  return `split ${names.join(" & ")}`;
}

export function EntryList({
  members,
  meId,
  expenses,
  settlements,
  today,
  returnTo,
  empty,
}: {
  members: Member[];
  meId: number;
  expenses: ExpenseRow[];
  settlements: Settlement[];
  today: ISODate;
  returnTo: string;
  empty: React.ReactNode;
}) {
  const entries: Entry[] = [
    ...expenses.map((e) => ({ kind: "expense" as const, date: e.spentOn, at: e.createdAt, expense: e })),
    ...settlements.map((s) => ({ kind: "settlement" as const, date: s.settledOn, at: s.createdAt, settlement: s })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.at.getTime() - a.at.getTime());

  if (entries.length === 0) {
    return <div className="surface px-6 py-10 text-center text-[15px] leading-relaxed text-muted">{empty}</div>;
  }

  const days = new Map<ISODate, Entry[]>();
  for (const e of entries) days.set(e.date, [...(days.get(e.date) ?? []), e]);
  const back = encodeURIComponent(returnTo);

  return (
    <div className="space-y-4">
      {[...days].map(([date, list], i) => (
        // Day groups come in one after another; past the fifth they're already off screen.
        <section key={date} className="rise" style={{ animationDelay: `${120 + Math.min(i, 5) * 50}ms` }}>
          <h3 className="mb-1.5 px-1 text-[12px] font-medium text-muted">{dayLabel(date, today)}</h3>
          <ul className="surface overflow-hidden p-1.5">
            {list.map((entry) => {
              if (entry.kind === "expense") {
                const e = entry.expense;
                const cat = categoryById(e.category);
                const myShare = e.shares.find((s) => s.memberId === meId)?.sharePaise;
                return (
                  <li key={`e${e.id}`}>
                    <Link
                      href={`/expense/${e.id}?returnTo=${back}`}
                      className="flex items-center gap-3 rounded-[22px] px-2.5 py-2.5 transition hover:bg-card-2 active:bg-card-2"
                    >
                      <span
                        aria-hidden
                        className="grid size-11 shrink-0 place-items-center rounded-full text-[19px]"
                        style={{ background: `color-mix(in srgb, ${cat.tint} 16%, transparent)` }}
                      >
                        {cat.emoji}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium">{e.item}</span>
                        <span className="block truncate text-[12px] text-muted">
                          {nameOf(members, e.paidBy, meId)} paid · {splitText(e, members, meId)}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <Money paise={e.amountPaise} className="block text-[15px] font-semibold" />
                        {myShare !== undefined && e.shares.length > 1 && (
                          <span className="block text-[11px] text-muted">
                            yours <Money paise={myShare} />
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              }
              const s = entry.settlement;
              return (
                <li key={`s${s.id}`}>
                  <Link
                    href={`/settle/${s.id}?returnTo=${back}`}
                    className="flex items-center gap-3 rounded-[22px] px-2.5 py-2.5 transition hover:bg-card-2"
                  >
                    <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-[19px]">
                      💸
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 truncate text-[15px] font-medium">
                        {nameOf(members, s.fromMember, meId)}
                        <ArrowRight className="size-3.5 text-muted" />
                        {nameOf(members, s.toMember, meId)}
                      </span>
                      <span className="block text-[12px] text-muted">paid back</span>
                    </span>
                    <Money paise={s.amountPaise} className="shrink-0 text-[15px] font-semibold text-get" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
