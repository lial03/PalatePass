import { headers } from "next/headers";

/**
 * Server-side GET against our own API, for metadata generation.
 * The browser client uses a relative `/api` base, which doesn't resolve on the
 * server, so build an absolute URL from the incoming request. Times out fast so
 * a slow API can never hold up the page.
 */
export async function serverApiGet<T>(path: string): Promise<T | null> {
  try {
    const configured = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
    let base: string;
    if (configured) {
      base = configured.endsWith("/api") ? configured : `${configured}/api`;
    } else {
      const h = await headers();
      const host = h.get("x-forwarded-host") ?? h.get("host");
      if (!host) return null;
      const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
      base = `${proto}://${host}/api`;
    }
    const res = await fetch(`${base}${path}`, {
      signal: AbortSignal.timeout(2500),
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}
