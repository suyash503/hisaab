"use client";

import { saveSettlement } from "@/app/actions";
import type { Member } from "@/db/schema";
import { toRupeeInput } from "@/lib/money";
import { ArrowDown } from "lucide-react";
import { useActionState, useState } from "react";
import { SubmitButton } from "./buttons";
import { ErrorNote, PersonBadge } from "./ui";

export interface SettlementInitial {
  id?: number;
  fromMember?: number;
  toMember?: number;
  amountPaise?: number;
  settledOn?: string;
}

const label = "mb-2 block px-1 text-[13px] font-medium text-muted";

function PersonPicker({
  name,
  legend,
  members,
  meId,
  value,
  onChange,
  disabledId,
}: {
  name: string;
  legend: string;
  members: Member[];
  meId: number;
  value: number | undefined;
  onChange: (id: number) => void;
  disabledId?: number;
}) {
  return (
    <fieldset>
      <legend className={label}>{legend}</legend>
      <div className="grid grid-cols-3 gap-2">
        {members.map((m) => (
          <label
            key={m.id}
            className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[20px] bg-card px-2 py-3 shadow-[var(--shadow)] text-sm font-medium transition has-checked:bg-accent has-checked:text-accent-ink has-disabled:cursor-not-allowed has-disabled:opacity-35"
          >
            <input
              type="radio"
              name={name}
              value={m.id}
              required
              checked={value === m.id}
              disabled={disabledId === m.id}
              onChange={() => onChange(m.id)}
              className="sr-only"
            />
            <PersonBadge members={members} id={m.id} size={32} />
            <span className="max-w-full truncate">{m.id === meId ? "Me" : m.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SettlementForm({
  members,
  meId,
  today,
  returnTo,
  initial = {},
}: {
  members: Member[];
  meId: number;
  today: string;
  returnTo: string;
  initial?: SettlementInitial;
}) {
  const [state, action] = useActionState(saveSettlement, undefined);
  const [from, setFrom] = useState(initial.fromMember);
  const [to, setTo] = useState(initial.toMember);
  const [amount, setAmount] = useState(initial.amountPaise ? toRupeeInput(initial.amountPaise) : "");
  const [settledOn, setSettledOn] = useState(initial.settledOn ?? today);

  return (
    <form action={action} className="space-y-5">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="returnTo" value={returnTo} />

      <PersonPicker
        name="fromMember"
        legend="Who paid"
        members={members}
        meId={meId}
        value={from}
        onChange={(id) => {
          setFrom(id);
          if (id === to) setTo(undefined);
        }}
      />
      <div className="flex justify-center text-muted" aria-hidden>
        <ArrowDown className="size-5" />
      </div>
      <PersonPicker
        name="toMember"
        legend="Paid to"
        members={members}
        meId={meId}
        value={to}
        onChange={setTo}
        disabledId={from}
      />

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
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="display w-full bg-transparent px-2 py-5 text-[44px] outline-none placeholder:text-line"
          />
        </div>
      </div>

      <div>
        <label htmlFor="settledOn" className={label}>
          Date
        </label>
        <input
          id="settledOn"
          name="settledOn"
          type="date"
          required
          max={today}
          value={settledOn}
          onChange={(e) => setSettledOn(e.target.value)}
          className="w-full rounded-[20px] border-2 border-transparent bg-card px-4 py-3.5 text-base shadow-[var(--shadow)] outline-none focus:border-accent"
        />
      </div>

      <ErrorNote message={state?.error} />
      <SubmitButton>{initial.id ? "Save changes" : "Record payment"}</SubmitButton>
    </form>
  );
}
