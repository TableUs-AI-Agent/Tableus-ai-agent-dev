import { buildJoinUrl, parseJoinToken, validateJoinToken } from "@tableus/domain";

import type { storage } from "./storage";

const linkHost = process.env.EXPO_PUBLIC_LINK_HOST ?? "links.table-us.com";
const JOIN_KEY = "tableus.pending-join";

export function joinUrl(planId: string, shareToken: string): string {
  return buildJoinUrl(`https://${linkHost}`, planId, shareToken);
}

type Invite = { planId: string; token: string; started?: boolean; email?: string; resendAt?: number };

/** The native intent can arrive before the root layout (or while storage is opening). */
export function createPendingJoin() {
  let pending: Invite | null = null;
  let store: typeof storage | undefined;
  let changed = false;
  let writes = Promise.resolve();
  const listeners = new Set<() => void>();

  function update(next: Invite | null) {
    pending = next;
    changed = true;
    const target = store;
    if (target) {
      // Keep writes in order, e.g. an in-flight save mustn't resurrect a consumed link.
      writes = writes.then(() => next
        ? target.setItem(JOIN_KEY, JSON.stringify(next))
        : target.removeItem(JOIN_KEY)
      ).catch(() => { /* Keep the in-memory invite usable if the keychain is unavailable. */ });
    }
    listeners.forEach((notify) => notify());
    return writes;
  }

  return {
    async restore(target: typeof storage) {
      store = target;
      if (changed) return update(pending);
      try {
        const raw = await target.getItem(JOIN_KEY);
        if (!raw || changed) return;
        const value: Invite = JSON.parse(raw);
        if (typeof value.planId !== "string" || !/^[0-9a-f-]{36}$/i.test(value.planId) || typeof value.token !== "string") return;
        validateJoinToken(value.token);
        pending = value;
      } catch {
        // A bad record should never block startup.
      }
    },
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => { listeners.delete(notify); };
    },
    peek: () => pending,
    set: (planId: string, token: string) => update({ planId, token }),
    start: (invite: Invite, email?: string, resendAt?: number) => {
      if (pending === invite) return update({ ...invite, started: true, email, resendAt });
    },
    clear: (invite: Invite | null) => {
      if (pending === invite) return update(null);
    },
  };
}

export const pendingJoin = createPendingJoin();

/** Keep the private token out of navigation state, including for fragment links. */
export function rewriteIncomingLink(path: string): string {
  try {
    const url = new URL(path, `https://${linkHost}/`);
    const match = /^\/join\/([0-9a-f-]{36})\/?$/i.exec(url.pathname);
    const appJoin = url.protocol === "tableus:" && url.hostname === "join";
    const planId = match?.[1] ?? (appJoin ? url.pathname.replace(/^\//, "") : null);
    if (!planId || !/^[0-9a-f-]{36}$/i.test(planId)) return path;
    let token;
    try {
      token = parseJoinToken(path);
    } catch {
      // The join screen explains invalid and incomplete links.
    }
    if (token) pendingJoin.set(planId, token);
    else pendingJoin.clear(pendingJoin.peek());
    return `/join/${planId}`;
  } catch {
    return path;
  }
}
