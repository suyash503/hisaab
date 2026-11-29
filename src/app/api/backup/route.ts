import { categoryById } from "@/lib/categories";
import { todayIST } from "@/lib/cycle";
import { getEverything } from "@/lib/data";
import { toRupeeInput } from "@/lib/money";
import { periodLabel } from "@/lib/period";
import { requireViewer } from "@/lib/viewer";

/**
 * Download everything, deleted entries included.
 *   /api/backup            → full JSON backup (every table, restorable)
 *   /api/backup?format=csv → one sheet of expenses + payments for Excel / Google Sheets
 * Same gate as the app: you must have picked who you are (and entered the flat code, if set).
 */
export async function GET(request: Request) {
  try {
    await requireViewer();
  } catch {
    return new Response("Open Hisaab and pick who you are first.", { status: 401 });
  }

  const data = await getEverything();
  const stamp = todayIST();
  const format = new URL(request.url).searchParams.get("format");

  if (format !== "csv") {
    const body = JSON.stringify({ app: "hisaab", version: 1, exportedAt: new Date().toISOString(), ...data }, null, 2);
    return new Response(body, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="hisaab-backup-${stamp}.json"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const name = (id: number | null) => data.members.find((m) => m.id === id)?.name ?? "";
  const hisaab = (id: number) => {
    const p = data.periods.find((x) => x.id === id);
    return p ? periodLabel(p, stamp) : "";
  };
  const sharesOf = (expenseId: number) => data.expenseShares.filter((s) => s.expenseId === expenseId);

  const header = ["Type", "Hisaab", "Date", "Item", "Category", "Amount (₹)", "Paid by", "Paid to / split between", "Deleted"];
  const rows: (string | number)[][] = [
    ...data.expenses.map((e) => [
      "Expense",
      hisaab(e.periodId),
      e.spentOn,
      e.item,
      categoryById(e.category).label,
      toRupeeInput(e.amountPaise),
      name(e.paidBy),
      sharesOf(e.id)
        .map((s) => name(s.memberId))
        .join(" & "),
      e.deletedAt ? "yes" : "",
    ]),
    ...data.settlements.map((s) => [
      "Payment",
      hisaab(s.periodId),
      s.settledOn,
      "Paid back",
      "",
      toRupeeInput(s.amountPaise),
      name(s.fromMember),
      name(s.toMember),
      s.deletedAt ? "yes" : "",
    ]),
  ].sort((a, b) => String(a[2]).localeCompare(String(b[2])));

  const cell = (v: string | number) => {
    const t = String(v);
    // Quote everything that needs it, and defuse spreadsheet formulas (=, +, -, @).
    const safe = /^[=+\-@]/.test(t) ? `'${t}` : t;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  // BOM so Excel reads the ₹ and names as UTF-8
  const csv = "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="hisaab-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
