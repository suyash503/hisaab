import { EntryList } from "@/components/entry-list";
import { SpendSummary } from "@/components/spend-summary";
import { BalancesCard } from "@/components/balances-card";
import { Avatar, Card, HeroCard, Money, PageSkeleton, Pill } from "@/components/ui";
import { shortDate, todayIST } from "@/lib/cycle";
import { getExpensesInPeriod, getNetBalances, getOpenPeriod, getPairwiseDebts, getSettlementsInPeriod } from "@/lib/data";
import { simplifyDebts, spendByMember } from "@/lib/ledger";
import { dueStatus, periodDates } from "@/lib/period";
import { getViewer } from "@/lib/viewer";
import { ClipboardCheck } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

export default function HomePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  await connection(); // always fresh: this is live money data
  const { me, members } = await getViewer();
  const today = todayIST();
  const ids = members.map((m) => m.id);
  // The open hisaab: it stays here, however late, until someone presses "Clear hisaab".
  const period = await getOpenPeriod();
  const { start } = periodDates(period);
  const due = dueStatus(period, today);

  const [net, pairs, periodExpenses, periodSettlements] = await Promise.all([
    getNetBalances(ids),
    getPairwiseDebts(),
    getExpensesInPeriod(period.id),
    getSettlementsInPeriod(period.id),
  ]);
  const spend = spendByMember(ids, periodExpenses);
  const transfers = simplifyDebts(net);
  const myNet = net.get(me.id) ?? 0;
  const hasEntries = periodExpenses.length > 0 || periodSettlements.length > 0;

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between pb-1">
        <p className="text-[22px] font-bold tracking-[-0.04em]">
          hisaab<span className="text-[#9bcc00] dark:text-lime">.</span>
        </p>
        <Link
          href="/who"
          className="surface flex items-center gap-2 !rounded-full py-1 pr-3.5 pl-1 text-sm font-medium transition active:scale-95"
          aria-label={`You are ${me.name}. Switch person`}
        >
          <Avatar members={members} id={me.id} size={30} />
          {me.name}
        </Link>
      </header>

      <HeroCard className="rise">
        <SpendSummary
          members={members}
          meId={me.id}
          spend={spend}
          label={<>Spent since {shortDate(start, today)}</>}
          aside={<Pill tone={due.overdue ? "warn" : "lime"}>{due.text}</Pill>}
        />
      </HeroCard>

      <Card className="rise [animation-delay:60ms]">
        <BalancesCard
          members={members}
          meId={me.id}
          pairs={pairs}
          fewest={transfers}
          aside={
            myNet !== 0 && (
              <span className="text-[13px] text-muted">
                {myNet < 0 ? "you owe " : "you get "}
                <Money paise={Math.abs(myNet)} className={`font-semibold ${myNet < 0 ? "text-owe" : "text-get"}`} />
                {" in all"}
              </span>
            )
          }
          footer={
            hasEntries && (
              <Link
                href="/clear"
                className={`mt-3 flex min-h-11 items-center justify-center gap-2 rounded-full py-3 text-[13px] font-semibold transition-[color,transform] active:scale-[0.98] ${
                  due.overdue || due.days === 0 ? "bg-accent text-accent-ink" : "bg-card-2 text-muted hover:text-ink"
                }`}
              >
                <ClipboardCheck className="size-4" aria-hidden /> Clear hisaab
              </Link>
            )
          }
        />
      </Card>

      <section className="pt-2">
        <div className="mb-2.5 flex items-baseline justify-between px-1">
          <h2 className="text-[17px] font-semibold tracking-tight">Entries</h2>
          <Link href="/history" className="text-[13px] font-medium text-muted hover:text-ink">
            Past hisaabs →
          </Link>
        </div>
        <EntryList
          members={members}
          meId={me.id}
          expenses={periodExpenses}
          settlements={periodSettlements}
          today={today}
          returnTo="/"
          empty={
            <>
              Nothing added since {shortDate(start, today)}.
              <br />
              Tap <b className="text-ink">+</b> to add the first expense.
            </>
          }
        />
      </section>
    </div>
  );
}
