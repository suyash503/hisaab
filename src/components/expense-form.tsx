"use client";

import { saveExpense } from "@/app/actions";
import type { Member } from "@/db/schema";
import { CATEGORIES, type CategoryId } from "@/lib/categories";
import { splitEqually } from "@/lib/ledger";
import { formatINR, parseRupees, toRupeeInput } from "@/lib/money";
import { Check } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import { SubmitButton } from "./buttons";
import { ErrorNote, PersonBadge } from "./ui";

export interface ExpenseInitial {
  id: number;
  amountPaise: number;
  category: string;
  item: string;
  paidBy: number;
  participants: number[];
  spentOn: string;
}

const label = "mb-2 block px-1 text-[13px] font-medium text-muted";
const field =
  "w-full rounded-[20px] border-2 border-transparent bg-card px-4 py-3.5 text-base shadow-[var(--shadow)] outline-none transition focus:border-accent";

export function ExpenseForm({
  members,
  meId,
  today,
  returnTo,
  initial,
}: {
  members: Member[];
  meId: number;
  today: string;
  returnTo: string;
  initial?: ExpenseInitial;
}) {
  const [state, action] = useActionState(saveExpense, undefined);
  const [amount, setAmount] = useState(initial ? toRupeeInput(initial.amountPaise) : "");
  const [category, setCategory] = useState<CategoryId>((initial?.category as CategoryId) ?? "groceries");
  const [item, setItem] = useState(initial?.item ?? "");
  const [paidBy, setPaidBy] = useState(initial?.paidBy ?? meId);
  const [participants, setParticipants] = useState<number[]>(initial?.participants ?? members.map((m) => m.id));
  const [spentOn, setSpentOn] = useState(initial?.spentOn ?? today);

  const preview = useMemo(() => {
    const paise = parseRupees(amount);
    if (!paise || participants.length === 0) return null;
    const shares = splitEqually(paise, participants);
    const min = Math.min(...shares.map((s) => s.sharePaise));
    const max = Math.max(...shares.map((s) => s.sharePaise));
    // Uneven splits differ by at most 1 paisa, so "about" is honest and easier to read.
    const each = min === max ? formatINR(min) : `about ${formatINR(min)}`;
    return participants.length === 1 ? `${formatINR(paise)} for one person` : `${each} each`;
  }, [amount, participants]);

  const hint = CATEGORIES.find((c) => c.id === category)?.hint ?? "";
  const toggle = (id: number) =>
    setParticipants((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <form action={action} className="space-y-6">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="returnTo" value={returnTo} />

      <div>
        <label htmlFor="amount" className={label}>
          Amount
        </label>
        <div className="flex items-center rounded-[28px] border-2 border-transparent bg-card px-5 shadow-[var(--shadow)] focus-within:border-accent">
          <span className="text-3xl font-medium text-muted">₹</span>
          <input
            id="amount"
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            required
            autoFocus={!initial}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="display w-full bg-transparent px-2 py-5 text-[44px] outline-none placeholder:text-line"
          />
        </div>
      </div>

      <fieldset>
        <legend className={label}>Category</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <label
              key={c.id}
              className="cursor-pointer rounded-full bg-card px-3.5 py-2.5 shadow-[var(--shadow)] text-sm font-medium transition has-checked:bg-accent has-checked:text-accent-ink"
            >
              <input
                type="radio"
                name="category"
                value={c.id}
                checked={category === c.id}
                onChange={() => setCategory(c.id)}
                className="sr-only"
              />
              <span aria-hidden>{c.emoji}</span> {c.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="item" className={label}>
          {category === "groceries" ? "What did you buy?" : "What was it?"}
        </label>
        <input
          id="item"
          name="item"
          required
          maxLength={80}
          placeholder={hint}
          value={item}
          onChange={(e) => setItem(e.target.value)}
          className={field}
        />
      </div>

      <fieldset>
        <legend className={label}>Paid by</legend>
        <div className="grid grid-cols-3 gap-2">
          {members.map((m) => (
            <label
              key={m.id}
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[20px] bg-card px-2 py-3 shadow-[var(--shadow)] text-sm font-medium transition has-checked:bg-accent has-checked:text-accent-ink"
            >
              <input
                type="radio"
                name="paidBy"
                value={m.id}
                checked={paidBy === m.id}
                onChange={() => setPaidBy(m.id)}
                className="sr-only"
              />
              <PersonBadge members={members} id={m.id} size={32} />
              <span className="max-w-full truncate">{m.id === meId ? "Me" : m.name}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={label}>Split between</legend>
        <div className="grid grid-cols-3 gap-2">
          {members.map((m) => {
            const on = participants.includes(m.id);
            return (
              <label
                key={m.id}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-[20px] bg-card px-2 py-3 shadow-[var(--shadow)] text-sm font-medium transition has-checked:bg-accent has-checked:text-accent-ink"
              >
                <input
                  type="checkbox"
                  name="participants"
                  value={m.id}
                  checked={on}
                  onChange={() => toggle(m.id)}
                  className="sr-only"
                />
                {on && <Check className="size-4 shrink-0" strokeWidth={3} />}
                <span className="truncate">{m.id === meId ? "Me" : m.name}</span>
              </label>
            );
          })}
        </div>
        <p className="mt-2 min-h-5 px-1 text-sm text-muted" aria-live="polite">
          {participants.length === 0 ? "Pick at least one person" : preview}
        </p>
      </fieldset>

      <div>
        <label htmlFor="spentOn" className={label}>
          Date
        </label>
        <input
          id="spentOn"
          name="spentOn"
          type="date"
          required
          max={today}
          value={spentOn}
          onChange={(e) => setSpentOn(e.target.value)}
          className={field}
        />
      </div>

      <ErrorNote message={state?.error} />
      <SubmitButton>{initial ? "Save changes" : "Add expense"}</SubmitButton>
    </form>
  );
}
