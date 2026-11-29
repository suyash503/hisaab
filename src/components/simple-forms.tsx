"use client";

import { clearHisaab, renameMembers, setupFlat, unlock } from "@/app/actions";
import type { Member } from "@/db/schema";
import { useActionState } from "react";
import { SubmitButton } from "./buttons";
import { ErrorNote } from "./ui";

const field =
  "w-full rounded-[20px] border-2 border-transparent bg-card px-4 py-3.5 text-base shadow-[var(--shadow)] outline-none transition focus:border-accent";
/** For inputs that sit inside a card: tinted instead of raised. */
const insetField =
  "w-full rounded-[18px] border-2 border-transparent bg-card-2 px-4 py-3 text-base outline-none transition focus:border-accent";

export function SetupForm() {
  const [state, action] = useActionState(setupFlat, undefined);
  return (
    <form action={action} className="space-y-3">
      {[1, 2, 3].map((n) => (
        <div key={n}>
          <label htmlFor={`name-${n}`} className="mb-1.5 block px-1 text-[13px] font-medium text-muted">
            Flatmate {n}
          </label>
          <input id={`name-${n}`} name="name" required maxLength={30} autoComplete="off" className={field} />
        </div>
      ))}
      <ErrorNote message={state?.error} />
      <SubmitButton className="mt-3">Create our flat</SubmitButton>
    </form>
  );
}

export function RenameForm({ members }: { members: Member[] }) {
  const [state, action] = useActionState(renameMembers, undefined);
  return (
    <form action={action} className="space-y-3">
      {members.map((m, i) => (
        <div key={m.id}>
          <input type="hidden" name="id" value={m.id} />
          <label htmlFor={`rename-${m.id}`} className="sr-only">
            Flatmate {i + 1}
          </label>
          <input
            id={`rename-${m.id}`}
            name="name"
            required
            maxLength={30}
            defaultValue={m.name}
            autoComplete="off"
            className={insetField}
          />
        </div>
      ))}
      <ErrorNote message={state?.error} />
      <SubmitButton>Save names</SubmitButton>
    </form>
  );
}

export function ClearHisaabForm({ periodId, hasDebts }: { periodId: number; hasDebts: boolean }) {
  const [state, action] = useActionState(clearHisaab, undefined);
  return (
    <form
      action={action}
      className="space-y-3"
      onSubmit={(e) => {
        if (!window.confirm("Clear this hisaab and start a fresh one?")) e.preventDefault();
      }}
    >
      <input type="hidden" name="periodId" value={periodId} />
      <ErrorNote message={state?.error} />
      <SubmitButton>{hasDebts ? "Everyone's paid, clear hisaab" : "Clear hisaab"}</SubmitButton>
    </form>
  );
}

export function UnlockForm() {
  const [state, action] = useActionState(unlock, undefined);
  return (
    <form action={action} className="space-y-3">
      <label htmlFor="pin" className="sr-only">
        Flat code
      </label>
      <input
        id="pin"
        name="pin"
        type="password"
        required
        autoFocus
        autoComplete="current-password"
        placeholder="Flat code"
        className={`${field} text-center text-xl tracking-widest`}
      />
      <ErrorNote message={state?.error} />
      <SubmitButton>Open</SubmitButton>
    </form>
  );
}
