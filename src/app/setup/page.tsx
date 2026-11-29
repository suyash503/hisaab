import { SetupForm } from "@/components/simple-forms";
import { PageSkeleton } from "@/components/ui";
import { getMembers } from "@/lib/data";
import { requirePin } from "@/lib/viewer";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Set up" };

export default function SetupPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Setup />
    </Suspense>
  );
}

async function Setup() {
  await connection();
  await requirePin();
  if ((await getMembers()).length > 0) redirect("/who");

  return (
    <div className="pt-8">
      <p className="text-[22px] font-bold tracking-[-0.04em]">
        hisaab<span className="text-[#9bcc00] dark:text-lime">.</span>
      </p>
      <h1 className="mt-6 text-[34px] leading-tight font-semibold tracking-[-0.04em]">Who lives here?</h1>
      <p className="mt-2 mb-8 text-muted">
        Add the three flatmates once. Everyone opens the same link on their phone and picks their name.
      </p>
      <SetupForm />
    </div>
  );
}
