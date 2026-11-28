import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Member } from "@/db/schema";
import { getMembers } from "./data";

// There are no accounts: each phone remembers "who am I" in a cookie.
// Optionally, FLAT_PIN gates the whole app behind one shared flat code, so a
// stranger who finds the URL can't read or edit the ledger.

export const MEMBER_COOKIE = "hisaab_member";
export const PIN_COOKIE = "hisaab_pin";
export const ONE_YEAR = 60 * 60 * 24 * 365;

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: ONE_YEAR,
};

export function pinRequired(): boolean {
  return Boolean(process.env.FLAT_PIN);
}

/** What the cookie stores: a hash of the PIN, never the PIN itself. */
export function pinToken(pin: string): string {
  return createHash("sha256").update(`hisaab:${pin}`).digest("hex");
}

export function pinMatches(candidate: string): boolean {
  const expected = process.env.FLAT_PIN;
  if (!expected) return true;
  const a = Buffer.from(pinToken(candidate));
  const b = Buffer.from(pinToken(expected));
  return timingSafeEqual(a, b);
}

async function hasValidPin(): Promise<boolean> {
  if (!pinRequired()) return true;
  const token = (await cookies()).get(PIN_COOKIE)?.value;
  if (!token) return false;
  const expected = Buffer.from(pinToken(process.env.FLAT_PIN!));
  const got = Buffer.from(token);
  return got.length === expected.length && timingSafeEqual(got, expected);
}

export type Viewer = { me: Member; members: Member[] };

type Gate = { ok: true; viewer: Viewer } | { ok: false; goTo: "/unlock" | "/setup" | "/who" };

async function check(): Promise<Gate> {
  if (!(await hasValidPin())) return { ok: false, goTo: "/unlock" };
  const members = await getMembers();
  if (members.length === 0) return { ok: false, goTo: "/setup" };
  const id = Number((await cookies()).get(MEMBER_COOKIE)?.value);
  const me = members.find((m) => m.id === id);
  if (!me) return { ok: false, goTo: "/who" };
  return { ok: true, viewer: { me, members } };
}

/** For pages: returns the viewer or redirects to unlock / setup / pick-who-you-are. */
export async function getViewer(): Promise<Viewer> {
  const gate = await check();
  if (!gate.ok) redirect(gate.goTo);
  return gate.viewer;
}

/** For server actions, which can be called directly with a POST: refuse instead of redirecting. */
export async function requireViewer(): Promise<Viewer> {
  const gate = await check();
  if (!gate.ok) throw new Error("Not allowed. Open the app and pick who you are first.");
  return gate.viewer;
}

/** For setup and the who-are-you screen: only the PIN matters there. */
export async function requirePin(): Promise<void> {
  if (!(await hasValidPin())) redirect("/unlock");
}
