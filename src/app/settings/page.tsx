import { RenameForm } from "@/components/simple-forms";
import { Avatar, Card, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { CYCLE_START_DAY } from "@/lib/cycle";
import { getViewer, pinRequired } from "@/lib/viewer";
import { CheckCircle2, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Settings" };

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
  const saved = (await searchParams).saved === "1";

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
        <SectionTitle>How it works</SectionTitle>
        <ul className="space-y-2 text-[15px] leading-relaxed text-muted">
          <li>
            A month runs from the <b className="text-ink">{CYCLE_START_DAY}th</b> to the {CYCLE_START_DAY - 1}th. The
            hisaab is done on the {CYCLE_START_DAY}th.
          </li>
          <li>Anything not paid back by then carries over to the next month, so nothing gets lost.</li>
          <li>&ldquo;Who owes whom&rdquo; uses the fewest payments possible: never more than two for three people.</li>
          <li>Anyone can edit or delete any entry. Each one shows who added and last edited it.</li>
          <li>{pinRequired() ? "This app is locked with a flat code." : "No flat code is set, so anyone with the link can open it."}</li>
        </ul>
      </Card>
    </div>
  );
}
