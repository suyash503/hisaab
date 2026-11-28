import { EntryList } from "@/components/entry-list";
import { SpendSummary } from "@/components/spend-summary";
import { Card, Money, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { CATEGORIES } from "@/lib/categories";
import { cycleFor, cycleLabel, isISODate, shiftCycle, todayIST } from "@/lib/cycle";
import { getEarliestDate, getExpensesBetween, getSettlementsBetween } from "@/lib/data";
import { spendByMember } from "@/lib/ledger";
import { getViewer } from "@/lib/viewer";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Months" };

export default function HistoryPage(props: PageProps<"/history">) {
  return (
    <>
      <PageHeader title="Months" />
      <Suspense fallback={<PageSkeleton />}>
        <History {...props} />
      </Suspense>
    </>
  );
}

async function History({ searchParams }: PageProps<"/history">) {
  await connection();
  const { me, members } = await getViewer();
  const today = todayIST();
  const current = cycleFor(today);

  const asked = (await searchParams).cycle;
  let cycle = typeof asked === "string" && isISODate(asked) ? cycleFor(asked) : current;
  if (cycle.start > current.start) cycle = current;

  const [expenses, settlements, earliest] = await Promise.all([
    getExpensesBetween(cycle.start, cycle.end),
    getSettlementsBetween(cycle.start, cycle.end),
    getEarliestDate(),
  ]);
  const oldest = earliest ? cycleFor(earliest) : current;
  const prev = cycle.start > oldest.start ? shiftCycle(cycle, -1) : null;
  const next = cycle.start < current.start ? shiftCycle(cycle, 1) : null;
  const isCurrent = cycle.start === current.start;

  const ids = members.map((m) => m.id);
  const spend = spendByMember(ids, expenses);
  const byCategory = CATEGORIES.map((c) => ({
    ...c,
    paise: expenses.filter((e) => e.category === c.id).reduce((t, e) => t + e.amountPaise, 0),
  }))
    .filter((c) => c.paise > 0)
    .sort((a, b) => b.paise - a.paise);
  const top = byCategory[0]?.paise ?? 0;
  const returnTo = isCurrent ? "/history" : `/history?cycle=${cycle.start}`;

  const navBtn =
    "grid size-10 place-items-center rounded-full border border-line bg-card text-ink transition hover:bg-card-2";

  return (
    <div className="space-y-5">
      <nav aria-label="Choose month" className="flex items-center justify-between gap-2">
        {prev ? (
          <Link href={`/history?cycle=${prev.start}`} className={navBtn} aria-label="Previous month">
            <ChevronLeft className="size-5" />
          </Link>
        ) : (
          <span className={`${navBtn} opacity-30`} aria-hidden>
            <ChevronLeft className="size-5" />
          </span>
        )}
        <div className="text-center">
          <p className="text-lg font-semibold">{cycleLabel(cycle, today)}</p>
          <p className="text-xs text-muted">{isCurrent ? "Current month, still running" : "Closed on the 28th"}</p>
        </div>
        {next ? (
          <Link
            href={next.start === current.start ? "/history" : `/history?cycle=${next.start}`}
            className={navBtn}
            aria-label="Next month"
          >
            <ChevronRight className="size-5" />
          </Link>
        ) : (
          <span className={`${navBtn} opacity-30`} aria-hidden>
            <ChevronRight className="size-5" />
          </span>
        )}
      </nav>

      <Card>
        <SpendSummary members={members} meId={me.id} spend={spend} />
      </Card>

      {byCategory.length > 0 && (
        <Card>
          <SectionTitle>By category</SectionTitle>
          <ul className="space-y-3">
            {byCategory.map((c) => (
              <li key={c.id}>
                <div className="mb-1 flex items-baseline justify-between text-[15px]">
                  <span>
                    <span aria-hidden>{c.emoji}</span> {c.label}
                  </span>
                  <Money paise={c.paise} className="font-semibold" />
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
                  <div className="h-full rounded-full bg-accent" style={{ width: `${(c.paise / top) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div>
        <SectionTitle>Entries</SectionTitle>
        <EntryList
          members={members}
          meId={me.id}
          expenses={expenses}
          settlements={settlements}
          today={today}
          returnTo={returnTo}
          empty="Nothing was recorded this month."
        />
      </div>
    </div>
  );
}
