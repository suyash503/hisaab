import { UnlockForm } from "@/components/simple-forms";
import { LockKeyhole } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Locked" };

export default function UnlockPage() {
  return (
    <div className="pt-16 text-center">
      <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-accent-soft text-accent">
        <LockKeyhole className="size-8" />
      </span>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight">Enter the flat code</h1>
      <p className="mt-2 mb-8 text-muted">Ask a flatmate. You only need it once per phone.</p>
      <UnlockForm />
    </div>
  );
}
