import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const members = pgTable("members", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * One hisaab. It stays open (closed_at is null) until someone presses "Clear hisaab",
 * however late that is, so a delayed settle-up never makes the totals vanish.
 * Exactly one period is open at a time (enforced by a partial unique index).
 */
export const periods = pgTable(
  "periods",
  {
    id: serial("id").primaryKey(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    closedBy: integer("closed_by").references(() => members.id),
  },
  (t) => [uniqueIndex("periods_one_open").on(sql`(true)`).where(sql`${t.closedAt} is null`)],
);

export const expenses = pgTable(
  "expenses",
  {
    id: serial("id").primaryKey(),
    amountPaise: integer("amount_paise").notNull(),
    category: text("category").notNull(),
    item: text("item").notNull(),
    paidBy: integer("paid_by")
      .notNull()
      .references(() => members.id),
    spentOn: date("spent_on", { mode: "string" }).notNull(),
    createdBy: integer("created_by").references(() => members.id),
    updatedBy: integer("updated_by").references(() => members.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    /** The hisaab this entry belongs to: the one open when it was added. */
    periodId: integer("period_id")
      .notNull()
      .references(() => periods.id),
    /** Deleting only hides an entry; it can be restored from Settings. */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedBy: integer("deleted_by").references(() => members.id),
  },
  (t) => [
    check("expenses_amount_positive", sql`${t.amountPaise} > 0`),
    check("expenses_item_not_blank", sql`length(trim(${t.item})) > 0`),
    index("expenses_spent_on_idx").on(t.spentOn),
    index("expenses_period_idx").on(t.periodId),
  ],
);

/** Who an expense is split between, and each person's exact share in paise. */
export const expenseShares = pgTable(
  "expense_shares",
  {
    expenseId: integer("expense_id")
      .notNull()
      .references(() => expenses.id, { onDelete: "cascade" }),
    memberId: integer("member_id")
      .notNull()
      .references(() => members.id),
    sharePaise: integer("share_paise").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.expenseId, t.memberId] }),
    check("expense_shares_non_negative", sql`${t.sharePaise} >= 0`),
  ],
);

/** Money handed from one flatmate to another to square up. */
export const settlements = pgTable(
  "settlements",
  {
    id: serial("id").primaryKey(),
    fromMember: integer("from_member")
      .notNull()
      .references(() => members.id),
    toMember: integer("to_member")
      .notNull()
      .references(() => members.id),
    amountPaise: integer("amount_paise").notNull(),
    settledOn: date("settled_on", { mode: "string" }).notNull(),
    createdBy: integer("created_by").references(() => members.id),
    updatedBy: integer("updated_by").references(() => members.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    /** The hisaab this entry belongs to: the one open when it was added. */
    periodId: integer("period_id")
      .notNull()
      .references(() => periods.id),
    /** Deleting only hides an entry; it can be restored from Settings. */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedBy: integer("deleted_by").references(() => members.id),
  },
  (t) => [
    check("settlements_amount_positive", sql`${t.amountPaise} > 0`),
    check("settlements_different_people", sql`${t.fromMember} <> ${t.toMember}`),
    index("settlements_settled_on_idx").on(t.settledOn),
    index("settlements_period_idx").on(t.periodId),
  ],
);

export type Member = typeof members.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type Settlement = typeof settlements.$inferSelect;
export type Period = typeof periods.$inferSelect;
