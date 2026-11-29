import type { Member } from "@/db/schema";
import type { SpendSummary as Summary } from "@/lib/ledger";
import { formatINR } from "@/lib/money";
import type { ReactNode } from "react";
import { Avatar, colorOf, Money } from "./ui";

/** ₹2,737.50 → big "₹2,737" + small ".50", the way banking apps show balances. */
export function BigAmount({ paise, className = "" }: { paise: number; className?: string }) {
  const [whole, fraction] = formatINR(paise).split(".");
  return (
    <span className={`display block ${className}`}>
      {whole}
      {fraction && <span className="text-[0.5em] font-medium opacity-60">.{fraction}</span>}
    </span>
  );
}

/** Who paid how much in a hisaab: the headline numbers of the app. */
export function SpendSummary({
  members,
  meId,
  spend,
  label = "Flat spent",
  aside,
}: {
  members: Member[];
  meId: number;
  spend: Map<number, Summary>;
  label?: ReactNode;
  aside?: ReactNode;
}) {
  const total = [...spend.values()].reduce((t, s) => t + s.paidPaise, 0);

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-muted">{label}</p>
        {aside}
      </div>
      <BigAmount paise={total} className="mt-2 text-[44px]" />

      {/* Who paid what share of the total: one rounded segment per flatmate */}
      <div className="mt-5 flex h-2 gap-1" aria-hidden>
        {total === 0 ? (
          <span className="flex-1 rounded-full bg-line" />
        ) : (
          members.map((m) => {
            const paid = spend.get(m.id)?.paidPaise ?? 0;
            return paid > 0 ? (
              <span
                key={m.id}
                className="rounded-full"
                style={{ flexGrow: paid, background: colorOf(members, m.id) }}
              />
            ) : null;
          })
        )}
      </div>

      <ul className="mt-5 space-y-3.5">
        {members.map((m) => {
          const s = spend.get(m.id) ?? { paidPaise: 0, sharePaise: 0 };
          return (
            <li key={m.id} className="flex items-center gap-3">
              <Avatar members={members} id={m.id} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">
                  {m.name}
                  {m.id === meId && <span className="ml-1.5 text-xs font-normal text-muted">you</span>}
                </span>
                <span className="block text-[12px] text-muted">
                  share <Money paise={s.sharePaise} />
                </span>
              </span>
              <Money paise={s.paidPaise} className="text-lg font-semibold tracking-tight" />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
