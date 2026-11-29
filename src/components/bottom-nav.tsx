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
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pb-[max(14px,env(safe-area-inset-bottom))]"
    >
      <ul className="pointer-events-auto mx-auto grid h-16 max-w-[400px] grid-cols-5 items-center rounded-full bg-[#0e0e10]/92 px-1.5 text-white shadow-[0_18px_40px_-16px_rgb(0_0_0/0.55)] ring-1 ring-white/10 backdrop-blur-xl">
        {items.map(({ href, label, icon: Icon, primary }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          if (primary) {
            return (
              <li key={href} className="flex justify-center">
                <Link
                  href={href}
                  aria-label="Add expense"
                  className="grid size-12 place-items-center rounded-full bg-lime text-[#0a0a0b] shadow-[0_0_24px_-4px_rgb(212_255_63/0.6)] transition active:scale-90"
                >
                  <Icon className="size-6" strokeWidth={2.6} />
                </Link>
              </li>
            );
          }
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                aria-label={label}
                className={`flex flex-col items-center gap-1 py-1 text-[10px] font-medium transition ${
                  active ? "text-white" : "text-white/45 hover:text-white/80"
                }`}
              >
                <Icon className="size-[22px]" strokeWidth={active ? 2.3 : 1.8} />
                <span className={`size-1 rounded-full ${active ? "bg-lime" : "bg-transparent"}`} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
