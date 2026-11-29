import { restoreExpense, restoreSettlement } from "@/app/actions";
import { RenameForm } from "@/components/simple-forms";
import { Avatar, Card, Money, nameOf, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { CYCLE_START_DAY } from "@/lib/cycle";
import { getDeleted } from "@/lib/data";
import { getViewer, pinRequired } from "@/lib/viewer";
import { CheckCircle2, ChevronRight, Download, RotateCcw, Sheet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Settings" };

const when = (d: Date) =>
  d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function SettingsPage(props: PageProps<"/settings">) {
  return (
    <>
      <PageHeader title="Settings" />
      <Suspense fallback={<PageSkeleton />}>
        <Settings {...props} />
      </Suspense>
    </>
  );
}

async function Settings({ searchParams }: PageProps<"/settings">) {
  await connection();
  const { me, members } = await getViewer();
  const q = await searchParams;
  const saved = q.saved === "1";
  const restored = q.restored === "1";
  const deleted = await getDeleted();
  const deletedItems = [
    ...deleted.expenses.map((e) => ({
      kind: "expense" as const,
      id: e.id,
      title: e.item,
      paise: e.amountPaise,
      at: e.deletedAt!,
      by: e.deletedBy,
    })),
    ...deleted.settlements.map((s) => ({
      kind: "settlement" as const,
      id: s.id,
      title: `${nameOf(members, s.fromMember, me.id)} paid ${nameOf(members, s.toMember, me.id)}`,
      paise: s.amountPaise,
      at: s.deletedAt!,
      by: s.deletedBy,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  return (
    <div className="space-y-5">
      <Card>
        <SectionTitle>This phone</SectionTitle>
        <Link href="/who" className="flex items-center gap-3">
          <Avatar members={members} id={me.id} size={40} />
          <span className="flex-1">
            <span className="block font-semibold">{me.name}</span>
            <span className="block text-sm text-muted">Switch person</span>
          </span>
          <ChevronRight className="size-5 text-muted" />
        </Link>
      </Card>

      <Card>
        <SectionTitle>Flatmates</SectionTitle>
        {saved && (
          <p className="mb-3 flex items-center gap-2 text-sm font-medium text-get">
            <CheckCircle2 className="size-4" /> Names saved
          </p>
        )}
        <RenameForm members={members} />
      </Card>

      <Card>
        <SectionTitle>Backup</SectionTitle>
        <p className="mb-3 text-[15px] leading-relaxed text-muted">
          Everything is stored in the app&apos;s online database, not on this phone. Download a copy any time
          (it includes deleted entries too).
        </p>
        <div className="grid grid-cols-2 gap-2">
          <a
            href="/api/backup"
            download
            className="flex items-center justify-center gap-2 rounded-full bg-accent px-3 py-3 text-sm font-semibold text-accent-ink transition active:scale-[0.98]"
          >
            <Download className="size-4" /> Full backup
          </a>
          <a
            href="/api/backup?format=csv"
            download
            className="flex items-center justify-center gap-2 rounded-full bg-card-2 px-3 py-3 text-sm font-semibold transition active:scale-[0.98]"
          >
            <Sheet className="size-4" /> Excel (CSV)
          </a>
        </div>
      </Card>

      <Card>
        <div id="deleted" />
        <SectionTitle>Recently deleted</SectionTitle>
        {restored && (
          <p className="mb-3 flex items-center gap-2 text-sm font-medium text-get">
            <CheckCircle2 className="size-4" /> Restored
          </p>
        )}
        {deletedItems.length === 0 ? (
          <p className="text-[15px] text-muted">Nothing deleted. Deleted entries land here so they can be restored.</p>
        ) : (
          <ul className="-mx-1 space-y-1">
            {deletedItems.map((d) => (
              <li key={`${d.kind}${d.id}`} className="flex items-center gap-3 rounded-[18px] px-1 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{d.title}</span>
                  <span className="block text-[13px] text-muted">
                    <Money paise={d.paise} /> · deleted by {nameOf(members, d.by, me.id)} on {when(d.at)}
                  </span>
                </span>
                <form action={d.kind === "expense" ? restoreExpense : restoreSettlement}>
                  <input type="hidden" name="id" value={d.id} />
                  <button
                    type="submit"
                    className="flex items-center gap-1 rounded-full bg-card-2 px-3.5 py-2 text-sm font-semibold transition active:scale-95"
                  >
                    <RotateCcw className="size-4" /> Restore
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <SectionTitle>How it works</SectionTitle>
        <ul className="space-y-2 text-[15px] leading-relaxed text-muted">
          <li>
            The hisaab is due on the <b className="text-ink">{CYCLE_START_DAY}th</b>, but it never resets by itself. It
            stays on the home screen until someone presses <b className="text-ink">Clear hisaab</b>, however late.
          </li>
          <li>Clearing marks the pending payments as done and starts a fresh hisaab. Old ones stay in History.</li>
          <li>&ldquo;Who owes whom&rdquo; uses the fewest payments possible: never more than two for three people.</li>
          <li>Anyone can edit any entry. Deleting only hides it: it can be restored from Recently deleted above.</li>
          <li>{pinRequired() ? "This app is locked with a flat code." : "No flat code is set, so anyone with the link can open it."}</li>
        </ul>
      </Card>
    </div>
  );
}
