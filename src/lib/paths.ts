/** Only allow "go back to" links that stay inside this app (blocks open redirects like //evil.com). */
export function safeReturnTo(value: unknown): string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")
    ? value
    : "/";
}
