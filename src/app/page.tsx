import { EntryList } from "@/components/entry-list";
import { SpendSummary } from "@/components/spend-summary";
import { Avatar, Card, Money, nameOf, PageSkeleton, SectionTitle } from "@/components/ui";
import { cycleFor, cycleLabel, daysLeft, todayIST } from "@/lib/cycle";
import { getExpensesBetween, getNetBalances, getSettlementsBetween } from "@/lib/data";
import { simplifyDebts, spendByMember } from "@/lib/ledger";
import { getViewer } from "@/lib/viewer";
import { ArrowRight, CheckCircle2 } from "lucide-react";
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

function hisaabDayText(left: number): string {
  if (left === 1) return "Hisaab day tomorrow";
  return `${left} days to hisaab day`;
}

async function Home() {
  await connection(); // always fresh: this is live money data
  const { me, members } = await getViewer();
  const today = todayIST();
  const cycle = cycleFor(today);
  const ids = members.map((m) => m.id);

  const [net, monthExpenses, monthSettlements] = await Promise.all([
    getNetBalances(ids),
    getExpensesBetween(cycle.start, cycle.end),
    getSettlementsBetween(cycle.start, cycle.end),
  ]);
  const spend = spendByMember(ids, monthExpenses);
  const transfers = simplifyDebts(net);
  const myNet = net.get(me.id) ?? 0;
  const left = daysLeft(cycle, today);

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">Hisaab</p>
          <h1 className="text-2xl font-semibold tracking-tight">{cycleLabel(cycle, today)}</h1>
        </div>
        <Link
          href="/who"
          className="flex items-center gap-2 rounded-full border border-line bg-card py-1 pr-3 pl-1 text-sm font-medium"
          aria-label={`You are ${me.name}. Switch person`}
        >
          <Avatar members={members} id={me.id} size={28} />
          {me.name}
        </Link>
      </header>

      <Card>
        <SectionTitle aside={<span className="text-xs text-muted">{hisaabDayText(left)}</span>}>
          This month so far
        </SectionTitle>
        <SpendSummary members={members} meId={me.id} spend={spend} />
      </Card>

      <Card>
        <SectionTitle>Who owes whom</SectionTitle>
        {myNet !== 0 && (
          <p className="mb-4 text-[15px]">
            {myNet < 0 ? (
              <>
                You owe <Money paise={-myNet} className="font-semibold text-owe" /> in total
              </>
            ) : (
              <>
                You get back <Money paise={myNet} className="font-semibold text-get" /> in total
              </>
            )}
          </p>
        )}
        {transfers.length === 0 ? (
          <p className="flex items-center gap-2 text-[15px] text-get">
            <CheckCircle2 className="size-5" /> Everyone&apos;s square.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {transfers.map((t) => (
              <li key={`${t.from}-${t.to}`} className="flex items-center gap-3 rounded-2xl bg-card-2 p-3">
                <Avatar members={members} id={t.from} size={30} />
                <span className="min-w-0 flex-1 text-[15px] leading-snug">
                  <b className="font-semibold">{nameOf(members, t.from, me.id)}</b>{" "}
                  {t.from === me.id ? "owe" : "owes"}{" "}
                  <b className="font-semibold">{nameOf(members, t.to, me.id).replace(/^You$/, "you")}</b>
                  <Money paise={t.amountPaise} className="block text-lg font-semibold text-owe" />
                </span>
                <Link
                  href={`/settle?from=${t.from}&to=${t.to}&amount=${t.amountPaise}`}
                  className="flex shrink-0 items-center gap-1 rounded-xl bg-accent px-3 py-2 text-sm font-semibold text-accent-ink"
                >
                  Settle <ArrowRight className="size-4" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div>
        <SectionTitle
          aside={
            <Link href="/history" className="text-sm font-medium text-accent">
              All months
            </Link>
          }
        >
          This month&apos;s entries
        </SectionTitle>
        <EntryList
          members={members}
          meId={me.id}
          expenses={monthExpenses}
          settlements={monthSettlements}
          today={today}
          returnTo="/"
          empty={
            <>
              Nothing added since the 28th.
              <br />
              Tap <b className="text-ink">+</b> to add the first expense.
            </>
          }
        />
      </div>
    </div>
  );
}
