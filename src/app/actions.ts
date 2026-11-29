"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, type DB } from "@/db";
import { expenses, expenseShares, members, periods, settlements } from "@/db/schema";
import { CATEGORY_IDS } from "@/lib/categories";
import { isISODate, todayIST } from "@/lib/cycle";
import { getMembers, getNetBalances, getOpenPeriod } from "@/lib/data";
import { simplifyDebts, splitEqually } from "@/lib/ledger";
import { parseRupees } from "@/lib/money";
import { safeReturnTo } from "@/lib/paths";
import {
  cookieOptions,
  MEMBER_COOKIE,
  PIN_COOKIE,
  pinMatches,
  pinRequired,
  pinToken,
  requirePin,
  requireViewer,
} from "@/lib/viewer";

export type FormState = { error?: string } | undefined;

// ---------- shared validation ----------

const amount = z.string().transform((v, ctx) => {
  const paise = parseRupees(v);
  if (paise === null) {
    ctx.addIssue({ code: "custom", message: "Enter an amount like 250 or 99.50" });
    return z.NEVER;
  }
  return paise;
});

const isoDate = z.string().refine(isISODate, "Pick a valid date");
const id = z.coerce.number().int().positive();

function done(returnTo: string): never {
  revalidatePath("/", "layout");
  redirect(returnTo);
}

// ---------- first run, identity, PIN ----------

const setupSchema = z.object({
  names: z
    .array(z.string().trim().min(1, "Every flatmate needs a name").max(30, "Keep names under 30 characters"))
    .length(3),
});

export async function setupFlat(_: FormState, formData: FormData): Promise<FormState> {
  await requirePin();
  const parsed = setupSchema.safeParse({ names: formData.getAll("name") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const names = parsed.data.names;
  if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) {
    return { error: "Each flatmate needs a different name" };
  }

  const db = await getDb();
  const created = await db.transaction(async (tx) => {
    const existing = await tx.select({ id: members.id }).from(members);
    if (existing.length > 0) return false; // someone else finished setup first
    await tx.insert(members).values(names.map((name, position) => ({ name, position })));
    return true;
  });
  if (!created) return { error: "The flat is already set up. Go back and pick who you are." };
  done("/who");
}

export async function chooseMember(formData: FormData) {
  await requirePin();
  const memberId = id.parse(formData.get("memberId"));
  const all = await getMembers();
  if (!all.some((m) => m.id === memberId)) throw new Error("Unknown flatmate");
  (await cookies()).set(MEMBER_COOKIE, String(memberId), cookieOptions);
  done("/");
}

export async function unlock(_: FormState, formData: FormData): Promise<FormState> {
  if (!pinRequired()) redirect("/");
  const pin = String(formData.get("pin") ?? "");
  if (!pinMatches(pin)) {
    await new Promise((r) => setTimeout(r, 1000)); // slow down guessing
    return { error: "Wrong flat code" };
  }
  (await cookies()).set(PIN_COOKIE, pinToken(pin), cookieOptions);
  redirect("/");
}

const renameSchema = z.object({
  ids: z.array(id),
  names: z.array(z.string().trim().min(1, "Names can't be empty").max(30, "Keep names under 30 characters")),
});

export async function renameMembers(_: FormState, formData: FormData): Promise<FormState> {
  const { members: current } = await requireViewer();
  const parsed = renameSchema.safeParse({ ids: formData.getAll("id"), names: formData.getAll("name") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { ids, names } = parsed.data;
  if (ids.length !== names.length || ids.some((i) => !current.some((m) => m.id === i))) {
    return { error: "Something's off with that form. Reload and try again." };
  }
  if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) {
    return { error: "Each flatmate needs a different name" };
  }
  const db = await getDb();
  await db.transaction(async (tx) => {
    for (const [i, memberId] of ids.entries()) {
      await tx.update(members).set({ name: names[i] }).where(eq(members.id, memberId));
    }
  });
  done("/settings?saved=1");
}

// ---------- expenses ----------

/** The open hisaab's id, read inside the caller's transaction. */
async function openPeriodId(tx: Pick<DB, "select">): Promise<number> {
  const [open] = await tx.select({ id: periods.id }).from(periods).where(isNull(periods.closedAt)).limit(1);
  if (!open) throw new Error("No open hisaab. Reload and try again.");
  return open.id;
}

const expenseSchema = z.object({
  id: id.optional(),
  amount,
  category: z.enum(CATEGORY_IDS, "Pick a category"),
  item: z.string().trim().min(1, "Say what it was, e.g. Milk & eggs").max(80, "Keep it under 80 characters"),
  paidBy: id,
  participants: z.array(id).min(1, "Pick who it's split between"),
  spentOn: isoDate,
});

export async function saveExpense(_: FormState, formData: FormData): Promise<FormState> {
  const { me, members: all } = await requireViewer();
  const parsed = expenseSchema.safeParse({
    id: formData.get("id") || undefined,
    amount: formData.get("amount") ?? "",
    category: formData.get("category"),
    item: formData.get("item") ?? "",
    paidBy: formData.get("paidBy"),
    participants: formData.getAll("participants"),
    spentOn: formData.get("spentOn"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const e = parsed.data;

  const known = new Set(all.map((m) => m.id));
  if (!known.has(e.paidBy) || e.participants.some((p) => !known.has(p))) {
    return { error: "Unknown flatmate in this expense. Reload and try again." };
  }

  const shares = splitEqually(e.amount, e.participants);
  const values = { amountPaise: e.amount, category: e.category, item: e.item, paidBy: e.paidBy, spentOn: e.spentOn };
  await getOpenPeriod(); // make sure a hisaab is open before the transaction starts
  const db = await getDb();

  const ok = await db.transaction(async (tx) => {
    let expenseId = e.id;
    if (expenseId) {
      // Editing keeps the entry in the hisaab it was added to.
      const updated = await tx
        .update(expenses)
        .set({ ...values, updatedBy: me.id, updatedAt: new Date() })
        .where(and(eq(expenses.id, expenseId), isNull(expenses.deletedAt)))
        .returning({ id: expenses.id });
      if (updated.length === 0) return false;
      await tx.delete(expenseShares).where(eq(expenseShares.expenseId, expenseId));
    } else {
      const [row] = await tx
        .insert(expenses)
        .values({ ...values, periodId: await openPeriodId(tx), createdBy: me.id, updatedBy: me.id })
        .returning({ id: expenses.id });
      expenseId = row.id;
    }
    await tx.insert(expenseShares).values(shares.map((s) => ({ ...s, expenseId: expenseId! })));
    return true;
  });
  if (!ok) return { error: "That expense was deleted by someone else." };
  done(safeReturnTo(formData.get("returnTo")));
}

/** Deleting only hides the expense; it can be restored from Settings. */
export async function deleteExpense(formData: FormData) {
  const { me } = await requireViewer();
  const expenseId = id.parse(formData.get("id"));
  const db = await getDb();
  await db
    .update(expenses)
    .set({ deletedAt: new Date(), deletedBy: me.id })
    .where(and(eq(expenses.id, expenseId), isNull(expenses.deletedAt)));
  done(safeReturnTo(formData.get("returnTo")));
}

export async function restoreExpense(formData: FormData) {
  const { me } = await requireViewer();
  const expenseId = id.parse(formData.get("id"));
  const db = await getDb();
  await db
    .update(expenses)
    .set({ deletedAt: null, deletedBy: null, updatedBy: me.id, updatedAt: new Date() })
    .where(eq(expenses.id, expenseId));
  done("/settings?restored=1");
}

// ---------- settlements ----------

const settlementSchema = z
  .object({
    id: id.optional(),
    fromMember: id,
    toMember: id,
    amount,
    settledOn: isoDate,
  })
  .refine((s) => s.fromMember !== s.toMember, "Pick two different people");

export async function saveSettlement(_: FormState, formData: FormData): Promise<FormState> {
  const { me, members: all } = await requireViewer();
  const parsed = settlementSchema.safeParse({
    id: formData.get("id") || undefined,
    fromMember: formData.get("fromMember"),
    toMember: formData.get("toMember"),
    amount: formData.get("amount") ?? "",
    settledOn: formData.get("settledOn"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const s = parsed.data;
  const known = new Set(all.map((m) => m.id));
  if (!known.has(s.fromMember) || !known.has(s.toMember)) return { error: "Unknown flatmate. Reload and try again." };

  const values = { fromMember: s.fromMember, toMember: s.toMember, amountPaise: s.amount, settledOn: s.settledOn };
  const db = await getDb();
  if (s.id) {
    const updated = await db
      .update(settlements)
      .set({ ...values, updatedBy: me.id, updatedAt: new Date() })
      .where(and(eq(settlements.id, s.id), isNull(settlements.deletedAt)))
      .returning({ id: settlements.id });
    if (updated.length === 0) return { error: "That payment was deleted by someone else." };
  } else {
    const period = await getOpenPeriod();
    await db.insert(settlements).values({ ...values, periodId: period.id, createdBy: me.id, updatedBy: me.id });
  }
  done(safeReturnTo(formData.get("returnTo")));
}

export async function deleteSettlement(formData: FormData) {
  const { me } = await requireViewer();
  const settlementId = id.parse(formData.get("id"));
  const db = await getDb();
  await db
    .update(settlements)
    .set({ deletedAt: new Date(), deletedBy: me.id })
    .where(and(eq(settlements.id, settlementId), isNull(settlements.deletedAt)));
  done(safeReturnTo(formData.get("returnTo")));
}

export async function restoreSettlement(formData: FormData) {
  const { me } = await requireViewer();
  const settlementId = id.parse(formData.get("id"));
  const db = await getDb();
  await db
    .update(settlements)
    .set({ deletedAt: null, deletedBy: null, updatedBy: me.id, updatedAt: new Date() })
    .where(eq(settlements.id, settlementId));
  done("/settings?restored=1");
}

// ---------- clearing the hisaab ----------

/**
 * "Clear hisaab": records every outstanding "who pays whom" as paid, closes the open
 * hisaab and starts a fresh one, all in one transaction. Nothing is deleted: the closed
 * hisaab and its entries stay in History. A hisaab never closes by itself on the 28th.
 */
export async function clearHisaab(_: FormState, formData: FormData): Promise<FormState> {
  const { me, members: all } = await requireViewer();
  const periodId = id.parse(formData.get("periodId"));
  const db = await getDb();
  const today = todayIST();

  const result = await db.transaction(async (tx) => {
    // Lock the open hisaab so two phones pressing "Clear" at once can't both succeed.
    const [period] = await tx
      .select()
      .from(periods)
      .where(and(eq(periods.id, periodId), isNull(periods.closedAt)))
      .for("update");
    if (!period) return "already-cleared" as const;

    const ids = all.map((m) => m.id);
    const transfers = simplifyDebts(await getNetBalances(ids, tx));
    if (transfers.length > 0) {
      await tx.insert(settlements).values(
        transfers.map((t) => ({
          fromMember: t.from,
          toMember: t.to,
          amountPaise: t.amountPaise,
          settledOn: today,
          periodId,
          createdBy: me.id,
          updatedBy: me.id,
        })),
      );
    }
    await tx.update(periods).set({ closedAt: new Date(), closedBy: me.id }).where(eq(periods.id, periodId));
    await tx.insert(periods).values({});
    return "cleared" as const;
  });

  if (result === "already-cleared") {
    return { error: "Someone already cleared this hisaab. Go back to see the new one." };
  }
  done(`/history?period=${periodId}&cleared=1`);
}
