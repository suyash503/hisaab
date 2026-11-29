import { deleteExpense } from "@/app/actions";
import { DeleteButton } from "@/components/buttons";
import { ExpenseForm } from "@/components/expense-form";
import { nameOf, PageHeader, PageSkeleton } from "@/components/ui";
import { todayIST } from "@/lib/cycle";
import { getExpense } from "@/lib/data";
import { safeReturnTo } from "@/lib/paths";
import { getViewer } from "@/lib/viewer";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Edit expense" };

export default function EditExpensePage(props: PageProps<"/expense/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EditExpense {...props} />
    </Suspense>
  );
}

const when = (d: Date) =>
  d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

async function EditExpense({ params, searchParams }: PageProps<"/expense/[id]">) {
  await connection();
  const { me, members } = await getViewer();
  const { id } = await params;
  const returnTo = safeReturnTo((await searchParams).returnTo);
  const expenseId = Number(id);
  if (!Number.isInteger(expenseId) || expenseId <= 0) notFound();
  const expense = await getExpense(expenseId);
  if (!expense) notFound();

  const edited = expense.updatedAt.getTime() - expense.createdAt.getTime() > 1000;

  return (
    <>
      <PageHeader title="Edit expense" back={returnTo} />
      <ExpenseForm
        members={members}
        meId={me.id}
        today={todayIST()}
        returnTo={returnTo}
        initial={{
          id: expense.id,
          amountPaise: expense.amountPaise,
          category: expense.category,
          item: expense.item,
          paidBy: expense.paidBy,
          participants: expense.shares.map((s) => s.memberId),
          spentOn: expense.spentOn,
        }}
      />
      <p className="mt-6 text-center text-[13px] text-muted">
        Added by {nameOf(members, expense.createdBy, me.id)} on {when(expense.createdAt)}
        {edited && (
          <>
            <br />
            Last edited by {nameOf(members, expense.updatedBy, me.id)} on {when(expense.updatedAt)}
          </>
        )}
      </p>
      <form action={deleteExpense} className="mt-4">
        <input type="hidden" name="id" value={expense.id} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <DeleteButton
          label="Delete expense"
          confirmText={`Delete "${expense.item}"? It moves to Recently deleted in Settings, where you can restore it.`}
        />
      </form>
    </>
  );
}
