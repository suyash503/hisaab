import { UnlockForm } from "@/components/simple-forms";
import { LockKeyhole } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Locked" };

export default function UnlockPage() {
  return (
    <div className="pt-16 text-center">
      <span className="hero mx-auto grid size-16 place-items-center !rounded-full text-lime">
        <LockKeyhole className="size-8" />
      </span>
      <h1 className="mt-6 text-[28px] font-semibold tracking-[-0.03em]">Enter the flat code</h1>
      <p className="mt-2 mb-8 text-muted">Ask a flatmate. You only need it once per phone.</p>
      <UnlockForm />
    </div>
  );
}
