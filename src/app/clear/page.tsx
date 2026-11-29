import { ClearHisaabForm } from "@/components/simple-forms";
import { SpendSummary } from "@/components/spend-summary";
import { Avatar, Card, Money, nameOf, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { todayIST } from "@/lib/cycle";
import { getExpensesInPeriod, getNetBalances, getOpenPeriod } from "@/lib/data";
import { simplifyDebts, spendByMember } from "@/lib/ledger";
import { dueStatus, periodLabel } from "@/lib/period";
import { getViewer } from "@/lib/viewer";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Clear hisaab" };

export default function ClearPage() {
  return (
    <>
      <PageHeader title="Clear hisaab" back="/" />
      <Suspense fallback={<PageSkeleton />}>
        <Clear />
      </Suspense>
    </>
  );
}

async function Clear() {
  await connection();
  const { me, members } = await getViewer();
  const today = todayIST();
  const ids = members.map((m) => m.id);
  const period = await getOpenPeriod();
  const [net, periodExpenses] = await Promise.all([getNetBalances(ids), getExpensesInPeriod(period.id)]);
  const transfers = simplifyDebts(net);
  const due = dueStatus(period, today);

  return (
    <div className="space-y-5">
      <p className="text-[15px] leading-relaxed text-muted">
        Closes the hisaab <b className="text-ink">{periodLabel(period, today).replace("Since", "since")}</b> and
        starts a fresh one from today. Nothing is deleted: this hisaab stays in History.
      </p>
      {due.overdue && <p className="text-sm font-medium text-owe">{due.text}</p>}

      <Card>
        <SectionTitle>Final totals</SectionTitle>
        <SpendSummary members={members} meId={me.id} spend={spendByMember(ids, periodExpenses)} />
      </Card>

      <Card>
        <SectionTitle>Marked as paid when you clear</SectionTitle>
        {transfers.length === 0 ? (
          <p className="flex items-center gap-2 text-[15px] text-get">
            <CheckCircle2 className="size-5" /> Everyone&apos;s already square.
          </p>
        ) : (
          <>
            <ul className="space-y-2.5">
              {transfers.map((t) => (
                <li key={`${t.from}-${t.to}`} className="flex items-center gap-3 rounded-2xl bg-card-2 p-3">
                  <Avatar members={members} id={t.from} size={30} />
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[15px] font-medium">
                    {nameOf(members, t.from, me.id)}
                    <ArrowRight className="size-4 text-muted" />
                    {nameOf(members, t.to, me.id)}
                  </span>
                  <Money paise={t.amountPaise} className="text-lg font-semibold" />
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-muted">
              Only clear once this money has actually changed hands. These show up as payments you can still edit.
            </p>
          </>
        )}
      </Card>

      <ClearHisaabForm periodId={period.id} hasDebts={transfers.length > 0} />
    </div>
  );
}
