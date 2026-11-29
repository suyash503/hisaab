import { chooseMember } from "@/app/actions";
import { PageSkeleton, PersonBadge } from "@/components/ui";
import { getMembers } from "@/lib/data";
import { MEMBER_COOKIE, requirePin } from "@/lib/viewer";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Who are you?" };

export default function WhoPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Who />
    </Suspense>
  );
}

async function Who() {
  await connection();
  await requirePin();
  const members = await getMembers();
  if (members.length === 0) redirect("/setup");
  const current = Number((await cookies()).get(MEMBER_COOKIE)?.value);

  return (
    <div className="pt-8">
      <p className="text-[22px] font-bold tracking-[-0.04em]">
        hisaab<span className="text-[#9bcc00] dark:text-lime">.</span>
      </p>
      <h1 className="mt-6 text-[34px] leading-tight font-semibold tracking-[-0.04em]">Who&apos;s using this phone?</h1>
      <p className="mt-2 mb-8 text-muted">This phone will remember. You can switch any time from the home screen.</p>
      <ul className="space-y-3">
        {members.map((m) => (
          <li key={m.id}>
            <form action={chooseMember}>
              <input type="hidden" name="memberId" value={m.id} />
              <button
                type="submit"
                className="surface flex w-full items-center gap-4 p-3.5 text-left text-lg font-semibold transition active:scale-[0.98]"
              >
                <PersonBadge members={members} id={m.id} size={48} />
                {m.name}
                {m.id === current && <span className="ml-auto text-sm font-medium text-accent">Current</span>}
              </button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
