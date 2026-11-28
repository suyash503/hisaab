import type { Member } from "@/db/schema";
import { formatINR } from "@/lib/money";
import { monogram } from "@/lib/monogram";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

const PERSON_VARS = ["var(--p1)", "var(--p2)", "var(--p3)"];

/** Each flatmate keeps the same colour everywhere, picked by their order in the flat. */
export function colorOf(members: Member[], id: number): string {
  const i = members.findIndex((m) => m.id === id);
  return PERSON_VARS[(i < 0 ? 0 : i) % PERSON_VARS.length];
}

/** A flatmate's coloured circle with initials that stay unique even when names share a first letter. */
export function PersonBadge({ members, id, size = 28 }: { members: Member[]; id: number; size?: number }) {
  const name = members.find((m) => m.id === id)?.name ?? "?";
  const text = monogram(
    name,
    members.filter((m) => m.id !== id).map((m) => m.name),
  );
  const scale = text.length === 1 ? 0.42 : text.length === 2 ? 0.38 : 0.32;
  return (
    <span
      aria-hidden
      className="inline-grid shrink-0 place-items-center rounded-full font-semibold tracking-tight text-white"
      style={{ background: colorOf(members, id), width: size, height: size, fontSize: size * scale }}
    >
      {text}
    </span>
  );
}

export function nameOf(members: Member[], id: number | null | undefined, meId?: number): string {
  if (id == null) return "Someone";
  if (meId !== undefined && id === meId) return "You";
  return members.find((m) => m.id === id)?.name ?? "Former flatmate";
}

export function Money({ paise, className = "" }: { paise: number; className?: string }) {
  return <span className={`num ${className}`}>{formatINR(paise)}</span>;
}

export const Avatar = PersonBadge;

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl border border-line bg-card p-5 ${className}`}>{children}</section>;
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">{children}</h2>
      {aside}
    </div>
  );
}

export function PageHeader({ title, back, children }: { title: string; back?: string; children?: ReactNode }) {
  return (
    <header className="mb-5 flex items-center gap-2">
      {back && (
        <Link
          href={back}
          aria-label="Back"
          className="-ml-2 grid size-10 place-items-center rounded-full text-muted hover:bg-card hover:text-ink"
        >
          <ChevronLeft className="size-6" />
        </Link>
      )}
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <div className="ml-auto">{children}</div>
    </header>
  );
}

export function ErrorNote({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
      {message}
    </p>
  );
}

/** Placeholder shown while a page's data streams in. */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-pulse space-y-4">
      <div className="h-8 w-40 rounded-xl bg-line/70" />
      <div className="h-52 rounded-3xl bg-line/50" />
      <div className="h-28 rounded-3xl bg-line/40" />
      <div className="h-64 rounded-3xl bg-line/30" />
    </div>
  );
}
