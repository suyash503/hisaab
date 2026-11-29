import { EntryList } from "@/components/entry-list";
import { SpendSummary } from "@/components/spend-summary";
import { Card, HeroCard, Money, nameOf, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { CATEGORIES } from "@/lib/categories";
import { todayIST } from "@/lib/cycle";
import { getExpensesInPeriod, getOpenPeriod, getPeriods, getSettlementsInPeriod } from "@/lib/data";
import { periodLabel } from "@/lib/period";
import { spendByMember } from "@/lib/ledger";
import { getViewer } from "@/lib/viewer";
import { CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = { title: "History" };

export default function HistoryPage(props: PageProps<"/history">) {
  return (
    <>
      <PageHeader title="History" />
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
  const q = await searchParams;

  await getOpenPeriod(); // a brand-new flat has one open hisaab to show
  const all = await getPeriods(); // newest first
  const asked = Number(q.period);
  const index = Math.max(
    0,
    all.findIndex((p) => p.id === asked),
  );
  const period = all[index];
  const older = all[index + 1] ?? null;
  const newer = index > 0 ? all[index - 1] : null;
  const isCurrent = period.closedAt === null;
  const justCleared = q.cleared === "1";

  const [expenses, settlements] = await Promise.all([
    getExpensesInPeriod(period.id),
    getSettlementsInPeriod(period.id),
  ]);

  const ids = members.map((m) => m.id);
  const spend = spendByMember(ids, expenses);
  const byCategory = CATEGORIES.map((c) => ({
    ...c,
    paise: expenses.filter((e) => e.category === c.id).reduce((t, e) => t + e.amountPaise, 0),
  }))
    .filter((c) => c.paise > 0)
    .sort((a, b) => b.paise - a.paise);
  const top = byCategory[0]?.paise ?? 0;
  const returnTo = `/history?period=${period.id}`;
  const href = (p: { id: number; closedAt: Date | null }) => (p.closedAt ? `/history?period=${p.id}` : "/history");

  const navBtn =
    "surface grid size-11 place-items-center !rounded-full text-ink transition active:scale-95";

  return (
    <div className="space-y-5">
      <nav aria-label="Choose hisaab" className="flex items-center justify-between gap-2">
        {older ? (
          <Link href={href(older)} className={navBtn} aria-label="Older hisaab">
            <ChevronLeft className="size-5" />
          </Link>
        ) : (
          <span className={`${navBtn} opacity-30`} aria-hidden>
            <ChevronLeft className="size-5" />
          </span>
        )}
        <div className="text-center">
          <p className="text-[17px] font-semibold tracking-tight">{periodLabel(period, today)}</p>
          <p className="text-xs text-muted">
            {isCurrent
              ? "Current hisaab, still open"
              : `Cleared by ${nameOf(members, period.closedBy, me.id)}`}
          </p>
        </div>
        {newer ? (
          <Link href={href(newer)} className={navBtn} aria-label="Newer hisaab">
            <ChevronRight className="size-5" />
          </Link>
        ) : (
          <span className={`${navBtn} opacity-30`} aria-hidden>
            <ChevronRight className="size-5" />
          </span>
        )}
      </nav>

      {justCleared && !isCurrent && (
        <p className="flex items-center gap-2 rounded-2xl bg-accent-soft px-4 py-3 text-sm font-medium text-accent">
          <CheckCircle2 className="size-4" /> Hisaab cleared. A fresh one has started on the home screen.
        </p>
      )}

      <HeroCard>
        <SpendSummary members={members} meId={me.id} spend={spend} label={isCurrent ? "Spent so far" : "Total spent"} />
      </HeroCard>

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
                <div className="h-2 overflow-hidden rounded-full bg-card-2" aria-hidden>
                  <div className="h-full rounded-full" style={{ width: `${(c.paise / top) * 100}%`, background: c.tint }} />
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
          empty="Nothing was recorded in this hisaab."
        />
      </div>
    </div>
  );
}
