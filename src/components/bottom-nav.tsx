"use client";

import { ArrowLeftRight, CalendarRange, House, Plus, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const HIDDEN_ON = ["/setup", "/who", "/unlock", "/add", "/expense", "/settle", "/clear"];

const items = [
  { href: "/", label: "Home", icon: House },
  { href: "/history", label: "History", icon: CalendarRange },
  { href: "/add", label: "Add", icon: Plus, primary: true },
  { href: "/settle", label: "Settle", icon: ArrowLeftRight },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function BottomNav() {
  const pathname = usePathname();
  if (HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/90 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pt-1.5 pb-2">
        {items.map(({ href, label, icon: Icon, primary }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          if (primary) {
            return (
              <li key={href} className="flex justify-center">
                <Link
                  href={href}
                  aria-label="Add expense"
                  className="-mt-6 grid size-14 place-items-center rounded-2xl bg-accent text-accent-ink shadow-lg shadow-black/15 transition active:scale-95"
                >
                  <Icon className="size-7" strokeWidth={2.25} />
                </Link>
              </li>
            );
          }
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition ${
                  active ? "text-accent" : "text-muted hover:text-ink"
                }`}
              >
                <Icon className="size-5" strokeWidth={active ? 2.4 : 1.9} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
