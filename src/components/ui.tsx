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
  return <section className={`surface p-5 ${className}`}>{children}</section>;
}

/** The dark statement card (see .hero in globals.css). */
export function HeroCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`hero p-6 ${className}`}>{children}</section>;
}

/** Small rounded label, e.g. the due date. */
export function Pill({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "lime" | "warn" }) {
  const tones = {
    plain: "bg-card-2 text-muted",
    lime: "bg-lime text-[#0a0a0b]",
    warn: "bg-owe text-white",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="text-[13px] font-medium text-muted">{children}</h2>
      {aside}
    </div>
  );
}

export function PageHeader({ title, back, children }: { title: string; back?: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex items-center gap-3">
      {back && (
        <Link
          href={back}
          aria-label="Back"
          className="surface grid size-11 shrink-0 place-items-center !rounded-full text-ink transition active:scale-95"
        >
          <ChevronLeft className="size-5" />
        </Link>
      )}
      <h1 className="text-[28px] font-semibold tracking-[-0.03em]">{title}</h1>
      <div className="ml-auto">{children}</div>
    </header>
  );
}

export function ErrorNote({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3.5 text-sm font-medium text-danger">
      {message}
    </p>
  );
}

/** Placeholder shown while a page's data streams in. */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-pulse space-y-4">
      <div className="h-9 w-36 rounded-full bg-line/80" />
      <div className="h-64 rounded-[32px] bg-ink/10" />
      <div className="h-32 rounded-[28px] bg-line/60" />
      <div className="h-56 rounded-[28px] bg-line/40" />
    </div>
  );
}
