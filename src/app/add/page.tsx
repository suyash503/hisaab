import { ExpenseForm } from "@/components/expense-form";
import { PageHeader, PageSkeleton } from "@/components/ui";
import { todayIST } from "@/lib/cycle";
import { getViewer } from "@/lib/viewer";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Add expense" };

export default function AddPage() {
  return (
    <>
      <PageHeader title="Add expense" back="/" />
      <Suspense fallback={<PageSkeleton />}>
        <Add />
      </Suspense>
    </>
  );
}

async function Add() {
  await connection();
  const { me, members } = await getViewer();
  return <ExpenseForm members={members} meId={me.id} today={todayIST()} returnTo="/" />;
}
