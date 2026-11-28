"use client";

import { useEffect, useRef } from "react";

const SEEN_KEY = "hisaab:welcomed";

/**
 * The flat's catchphrase greets you every time the app is opened.
 * sessionStorage lasts as long as the tab / installed app stays open, so it shows
 * once per launch, not on every page change inside the app.
 */
export function WelcomePopup() {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {
      // storage blocked (private mode): just show it
    }
    if (seen) return;
    // Only count it as seen once it's actually dismissed. A first visit redirects
    // (home → setup / who) and a reload there must not swallow the pop-up.
    const markSeen = () => {
      try {
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {}
    };
    dialog.addEventListener("close", markSeen);
    if (!dialog.open) dialog.showModal();
    return () => dialog.removeEventListener("close", markSeen);
  }, []);

  const close = () => ref.current?.close();

  return (
    <dialog
      ref={ref}
      aria-labelledby="welcome-title"
      onClick={(e) => {
        if (e.target === ref.current) close(); // tap outside the card closes it
      }}
      className="m-auto w-[min(22rem,calc(100%-2rem))] rounded-[2rem] border border-line bg-card p-0 text-ink shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-sm open:animate-[pop_.35s_cubic-bezier(.2,1.4,.4,1)]"
    >
      <div className="px-7 pt-9 pb-7 text-center">
        <div aria-hidden className="relative mx-auto mb-5 h-20 w-24">
          <span className="absolute top-0 left-1 animate-[toss_1.4s_ease-in-out_infinite] text-5xl">🪙</span>
          <span className="absolute top-3 right-0 animate-[toss_1.4s_ease-in-out_.25s_infinite] text-4xl">💸</span>
          <span className="absolute bottom-0 left-8 animate-[toss_1.4s_ease-in-out_.5s_infinite] text-3xl">🪙</span>
        </div>
        <h2 id="welcome-title" className="text-[2rem] leading-[1.1] font-bold tracking-tight">
          Paisa fek
          <br />
          <span className="text-accent">tamasha dekh</span>
        </h2>
        <button
          type="button"
          autoFocus
          onClick={close}
          className="mt-7 h-12 w-full rounded-2xl bg-accent text-base font-semibold text-accent-ink transition active:scale-[0.98]"
        >
          Dekhte hain 👀
        </button>
      </div>
    </dialog>
  );
}
