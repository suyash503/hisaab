import { deleteSettlement } from "@/app/actions";
import { DeleteButton } from "@/components/buttons";
import { SettlementForm } from "@/components/settlement-form";
import { nameOf, PageHeader, PageSkeleton } from "@/components/ui";
import { todayIST } from "@/lib/cycle";
import { getSettlement } from "@/lib/data";
import { safeReturnTo } from "@/lib/paths";
import { getViewer } from "@/lib/viewer";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Edit payment" };

export default function EditSettlementPage(props: PageProps<"/settle/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EditSettlement {...props} />
    </Suspense>
  );
}

async function EditSettlement({ params, searchParams }: PageProps<"/settle/[id]">) {
  await connection();
  const { me, members } = await getViewer();
  const settlementId = Number((await params).id);
  const returnTo = safeReturnTo((await searchParams).returnTo);
  if (!Number.isInteger(settlementId) || settlementId <= 0) notFound();
  const s = await getSettlement(settlementId);
  if (!s) notFound();

  return (
    <>
      <PageHeader title="Edit payment" back={returnTo} />
      <SettlementForm
        members={members}
        meId={me.id}
        today={todayIST()}
        returnTo={returnTo}
        initial={{
          id: s.id,
          fromMember: s.fromMember,
          toMember: s.toMember,
          amountPaise: s.amountPaise,
          settledOn: s.settledOn,
        }}
      />
      <p className="mt-6 text-center text-[13px] text-muted">
        Recorded by {nameOf(members, s.createdBy, me.id)}
      </p>
      <form action={deleteSettlement} className="mt-4">
        <input type="hidden" name="id" value={s.id} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <DeleteButton label="Delete payment" confirmText="Delete this payment? It moves to Recently deleted in Settings, where you can restore it." />
      </form>
    </>
  );
}
