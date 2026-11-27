/** Reads `?next=` from the current URL, allowing only same-site relative paths. */
export function safeNextPath(): string | null {
  if (typeof window === "undefined") return null;
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

/** Builds a login/register URL that returns the user to `returnTo` afterwards. */
export function authUrl(page: "/login" | "/register", returnTo: string) {
  return `${page}?next=${encodeURIComponent(returnTo)}`;
}

/** Preserves an existing `?next=` when switching between login and register. */
export function withNext(page: "/login" | "/register") {
  const next = safeNextPath();
  return next ? authUrl(page, next) : page;
}
