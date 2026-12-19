"use client";

import { formatINR } from "@/lib/money";
import { useLayoutEffect, useRef, useState } from "react";

const DURATION_MS = 900;
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

/**
 * ₹2,737.50 → big "₹2,737" + small ".50", the way banking apps show balances.
 * Counts up from zero when it first appears, and from the old figure to the new one
 * when a flatmate's entry arrives through auto-refresh, so a changed total is noticed.
 * The server renders the final figure, so it reads correctly without JavaScript,
 * and screen readers only ever get the final figure.
 */
export function CountUpAmount({ paise, className = "" }: { paise: number; className?: string }) {
  const [shown, setShown] = useState(paise);
  // The figure actually on screen; counting always starts from here (0 on first mount),
  // so an interrupted count, or React running the effect twice in dev, picks up cleanly.
  const onScreen = useRef(0);

  useLayoutEffect(() => {
    const start = onScreen.current;
    const show = (value: number) => {
      onScreen.current = value;
      setShown(value);
    };
    if (start === paise || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      show(paise);
      return;
    }
    show(start); // before the first paint, so the final figure never flashes first
    let frame = 0;
    const began = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - began) / DURATION_MS);
      // Whole rupees while moving, exact paise on the last frame.
      show(t >= 1 ? paise : Math.round((start + (paise - start) * easeOutExpo(t)) / 100) * 100);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paise]);

  const [whole, fraction] = formatINR(shown).split(".");
  return (
    <span className={`display block ${className}`}>
      <span className="sr-only">{formatINR(paise)}</span>
      <span aria-hidden>
        {whole}
        {fraction && <span className="text-[0.5em] font-medium opacity-60">.{fraction}</span>}
      </span>
    </span>
  );
}
