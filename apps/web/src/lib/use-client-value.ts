import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * Reads a browser-only value without hydration mismatches: the server (and the
 * hydration pass) see `serverValue`, then the client value takes over.
 * Only for values that don't change while the page is open.
 */
export function useClientValue<T>(getClientValue: () => T, serverValue: T): T {
  return useSyncExternalStore(noopSubscribe, getClientValue, () => serverValue);
}
