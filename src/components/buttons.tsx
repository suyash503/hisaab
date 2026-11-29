"use client";

import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

export function SubmitButton({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`flex h-14 w-full items-center justify-center gap-2 rounded-full bg-accent px-6 text-[15px] font-semibold text-accent-ink transition active:scale-[0.98] disabled:opacity-60 ${className}`}
    >
      {pending && <Loader2 className="size-5 animate-spin" />}
      {children}
    </button>
  );
}

/** A delete button that asks first, because history edits affect all three people. */
export function DeleteButton({ label, confirmText }: { label: string; confirmText: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(confirmText)) e.preventDefault();
      }}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-danger-soft text-sm font-semibold text-danger transition active:scale-[0.98] disabled:opacity-60"
    >
      {pending && <Loader2 className="size-4 animate-spin" />}
      {label}
    </button>
  );
}
