"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Three phones share one ledger. When you come back to the app (or every minute
 * while it's open) re-fetch the server data so a flatmate's new entry shows up
 * without a manual reload. Cheap: it's one small server render.
 */
export function AutoRefresh({ everyMs = 60_000 }: { everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, everyMs);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [router, everyMs]);
  return null;
}
