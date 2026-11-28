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
} from "drizzle-orm/pg-core";

export const members = pgTable("members", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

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
  },
  (t) => [
    check("expenses_amount_positive", sql`${t.amountPaise} > 0`),
    check("expenses_item_not_blank", sql`length(trim(${t.item})) > 0`),
    index("expenses_spent_on_idx").on(t.spentOn),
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
  },
  (t) => [
    check("settlements_amount_positive", sql`${t.amountPaise} > 0`),
    check("settlements_different_people", sql`${t.fromMember} <> ${t.toMember}`),
    index("settlements_settled_on_idx").on(t.settledOn),
  ],
);

export type Member = typeof members.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type Settlement = typeof settlements.$inferSelect;
