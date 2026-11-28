import type { Member } from "@/db/schema";
import type { SpendSummary as Summary } from "@/lib/ledger";
import { Avatar, colorOf, Money } from "./ui";

/** Who paid how much in a month: the headline numbers of the app. */
export function SpendSummary({
  members,
  meId,
  spend,
}: {
  members: Member[];
  meId: number;
  spend: Map<number, Summary>;
}) {
  const total = [...spend.values()].reduce((t, s) => t + s.paidPaise, 0);

  return (
    <div>
      <p className="text-sm text-muted">Flat spent</p>
      <Money paise={total} className="block text-4xl font-semibold tracking-tight" />

      {/* Share of the month's spending each person paid for */}
      <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-line" aria-hidden>
        {total > 0 &&
          members.map((m) => {
            const paid = spend.get(m.id)?.paidPaise ?? 0;
            return paid > 0 ? (
              <span key={m.id} style={{ width: `${(paid / total) * 100}%`, background: colorOf(members, m.id) }} />
            ) : null;
          })}
      </div>

      <ul className="mt-4 space-y-3">
        {members.map((m) => {
          const s = spend.get(m.id) ?? { paidPaise: 0, sharePaise: 0 };
          return (
            <li key={m.id} className="flex items-center gap-3">
              <Avatar members={members} id={m.id} size={34} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {m.name}
                  {m.id === meId && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}
                </span>
                <span className="block text-[13px] text-muted">
                  their share <Money paise={s.sharePaise} />
                </span>
              </span>
              <span className="text-right">
                <Money paise={s.paidPaise} className="block text-xl font-semibold" />
                <span className="block text-[12px] text-muted">paid</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
