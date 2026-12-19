"use client";

import type { Member } from "@/db/schema";
import type { Transfer } from "@/lib/ledger";
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Avatar, Money, nameOf } from "./ui";

type View = "pairs" | "fewest";

const VIEWS: { id: View; label: string }[] = [
  { id: "pairs", label: "Each pair" },
  { id: "fewest", label: "Fewest payments" },
];

/**
 * "Who owes whom", two ways:
 * - Each pair: what every two flatmates owe each other directly (you and Shahzad, too).
 * - Fewest payments: the same money in as few transfers as possible, which can route
 *   a debt through the third person. "Clear hisaab" settles this way.
 */
export function BalancesCard({
  members,
  meId,
  pairs,
  fewest,
  aside,
  footer,
}: {
  members: Member[];
  meId: number;
  pairs: Transfer[];
  fewest: Transfer[];
  aside?: ReactNode;
  footer?: ReactNode;
}) {
  const [view, setView] = useState<View>("pairs");
  const square = pairs.length === 0;

  // Every pair of flatmates, with what's owed between them (0 when they're square).
  // Pairs you're in come first.
  const rows: { a: number; b: number; t?: Transfer }[] = [];
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const a = members[i].id;
      const b = members[j].id;
      const t = pairs.find((p) => (p.from === a && p.to === b) || (p.from === b && p.to === a));
      rows.push({ a, b, t });
    }
  }
  rows.sort((x, y) => Number(y.a === meId || y.b === meId) - Number(x.a === meId || x.b === meId));

  return (
    <>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-[13px] font-medium text-muted">Who owes whom</h2>
        {aside}
      </div>

      {square ? (
        <p className="flex items-center gap-2.5 py-1 text-[15px] font-medium">
          <span className="pop-in grid size-7 place-items-center rounded-full bg-accent-soft text-get">
            <Check className="draw size-4" strokeWidth={3} />
          </span>
          Everyone&apos;s square
        </p>
      ) : (
        <>
          <div role="radiogroup" aria-label="How to show balances" className="relative mb-3 grid grid-cols-2 rounded-full bg-card-2 p-1">
            {/* The lime pill slides under whichever option is picked. */}
            <span
              aria-hidden
              className="seg-thumb absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-accent"
              style={{ transform: view === "pairs" ? "translateX(0)" : "translateX(100%)" }}
            />
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={view === v.id}
                onClick={() => setView(v.id)}
                className={`relative z-10 min-h-10 rounded-full px-3 text-[13px] font-semibold transition-colors duration-200 ${
                  view === v.id ? "text-accent-ink" : "text-muted hover:text-ink"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          {/* Re-keyed on each switch so the rows come in again, one after another. */}
          <ul key={view} className="space-y-2">
            {view === "pairs"
              ? rows.map(({ a, b, t }, i) => (
                  <Row key={`${a}-${b}`} index={i} members={members} meId={meId} a={a} b={b} transfer={t} />
                ))
              : fewest.map((t, i) => (
                  <Row key={`${t.from}-${t.to}`} index={i} members={members} meId={meId} a={t.from} b={t.to} transfer={t} />
                ))}
          </ul>

          <p key={`${view}-note`} className="rise mt-2.5 px-1 text-[12px] leading-snug text-muted [animation-delay:120ms]">
            {view === "pairs"
              ? "What each two of you owe each other directly."
              : `The same money in ${fewest.length} ${fewest.length === 1 ? "payment" : "payments"}. A debt can go via the third person.`}
          </p>
        </>
      )}

      {footer}
    </>
  );
}

function Row({
  index,
  members,
  meId,
  a,
  b,
  transfer,
}: {
  index: number;
  members: Member[];
  meId: number;
  a: number;
  b: number;
  transfer?: Transfer;
}) {
  const style = { animationDelay: `${index * 45}ms` };

  if (!transfer) {
    return (
      <li style={style} className="rise flex items-center gap-3 rounded-[20px] bg-card-2/60 p-2.5 pl-3">
        <Pair members={members} a={a} b={b} />
        <span className="min-w-0 flex-1 truncate text-[13px] text-muted">
          {sentence(members, meId, a, b)} are square
        </span>
        <Check className="mr-2 size-4 text-get" strokeWidth={3} aria-hidden />
      </li>
    );
  }

  const { from, to, amountPaise } = transfer;
  const mine = from === meId || to === meId;
  return (
    <li style={style} className="rise flex items-center gap-3 rounded-[20px] bg-card-2 p-2.5 pl-3">
      <Pair members={members} a={from} b={to} />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-[13px] text-muted">{owesText(members, meId, from, to)}</span>
        <Money
          paise={amountPaise}
          className={`text-[17px] font-semibold ${mine ? (from === meId ? "text-owe" : "text-get") : ""}`}
        />
      </span>
      <Link
        href={`/settle?from=${from}&to=${to}&amount=${amountPaise}`}
        className="group flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-accent px-3.5 py-2 text-[13px] font-semibold text-accent-ink transition-transform active:scale-95"
      >
        Settle
        <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </li>
  );
}

function Pair({ members, a, b }: { members: Member[]; a: number; b: number }) {
  return (
    <div className="flex shrink-0 -space-x-2">
      <Avatar members={members} id={a} size={30} />
      <Avatar members={members} id={b} size={30} />
    </div>
  );
}

/** "You owe Shahzad", "Shahzad owes you", "Shiva owes Shahzad". */
function owesText(members: Member[], meId: number, from: number, to: number): string {
  const toName = to === meId ? "you" : nameOf(members, to);
  return `${nameOf(members, from, meId)} ${from === meId ? "owe" : "owes"} ${toName}`;
}

/** "You & Shahzad", "Shiva & Shahzad". */
function sentence(members: Member[], meId: number, a: number, b: number): string {
  const [first, second] = b === meId ? [b, a] : [a, b];
  return `${nameOf(members, first, meId)} & ${nameOf(members, second, meId)}`;
}
