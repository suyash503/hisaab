import { SettlementForm } from "@/components/settlement-form";
import { Card, Money, nameOf, PageHeader, PageSkeleton } from "@/components/ui";
import { todayIST } from "@/lib/cycle";
import { getNetBalances } from "@/lib/data";
import { simplifyDebts } from "@/lib/ledger";
import { getViewer } from "@/lib/viewer";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Settle up" };

export default function SettlePage(props: PageProps<"/settle">) {
  return (
    <>
      <PageHeader title="Settle up" back="/" />
      <Suspense fallback={<PageSkeleton />}>
        <Settle {...props} />
      </Suspense>
    </>
  );
}

const positiveInt = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
};

async function Settle({ searchParams }: PageProps<"/settle">) {
  await connection();
  const { me, members } = await getViewer();
  const q = await searchParams;
  const ids = members.map((m) => m.id);
  const known = (id: number | undefined) => (id && ids.includes(id) ? id : undefined);
  const transfers = simplifyDebts(await getNetBalances(ids));

  return (
    <div className="space-y-6">
      {transfers.length > 0 && (
        <Card className="p-4">
          <p className="mb-2 text-sm font-semibold text-muted">Suggested</p>
          <ul className="space-y-1.5">
            {transfers.map((t) => (
              <li key={`${t.from}-${t.to}`}>
                <Link
                  href={`/settle?from=${t.from}&to=${t.to}&amount=${t.amountPaise}`}
                  className="flex items-center justify-between rounded-xl px-2 py-1.5 text-[15px] hover:bg-card-2"
                >
                  <span>
                    {nameOf(members, t.from, me.id)} → {nameOf(members, t.to, me.id)}
                  </span>
                  <Money paise={t.amountPaise} className="font-semibold text-owe" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <SettlementForm
        // remount when a suggestion is tapped so the form picks up the new values
        key={`${q.from}-${q.to}-${q.amount}`}
        members={members}
        meId={me.id}
        today={todayIST()}
        returnTo="/"
        initial={{
          fromMember: known(positiveInt(q.from)),
          toMember: known(positiveInt(q.to)),
          amountPaise: positiveInt(q.amount),
        }}
      />
    </div>
  );
}
