import { buildJoinUrl, parseJoinToken, validateJoinToken } from "@tableus/domain";

import type { storage } from "./storage";

const linkHost = process.env.EXPO_PUBLIC_LINK_HOST ?? "links.table-us.com";
const JOIN_KEY = "tableus.pending-join";
const INVITE_LIFETIME = 7 * 24 * 60 * 60_000;
export const SIGN_IN_LIFETIME = 15 * 60_000;

export function joinUrl(planId: string, shareToken: string): string {
  return buildJoinUrl(`https://${linkHost}`, planId, shareToken);
}

type Invite = {
  planId: string;
  token: string;
  receivedAt: number;
  signIn?: { startedAt: number; email?: string };
};

function currentInvite(value: Invite, now: number): Invite | null {
  const { planId, token, receivedAt, signIn } = value;
  // Old records without an arrival time cannot be safely resumed.
  if (!Number.isFinite(receivedAt) || receivedAt > now || now - receivedAt >= INVITE_LIFETIME) return null;
  if (!signIn) return value;
  if (Number.isFinite(signIn.startedAt) && signIn.startedAt >= receivedAt &&
      signIn.startedAt <= now && now - signIn.startedAt < SIGN_IN_LIFETIME &&
      (signIn.email === undefined || typeof signIn.email === "string")) return value;
  return { planId, token, receivedAt };
}

/** The native intent can arrive before the root layout (or while storage is opening). */
export function createPendingJoin() {
  let pending: Invite | null = null;
  let store: typeof storage | undefined;
  let changed = false;
  let writes = Promise.resolve();
  const listeners = new Set<() => void>();

  // The email step can expire while a join request is still in flight.
  // Only a different incoming link should supersede that request.
  function isCurrent(invite: Invite | null) {
    return pending === invite || (!!pending && !!invite && pending.receivedAt === invite.receivedAt &&
      pending.planId === invite.planId && pending.token === invite.token);
  }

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
      const raw = await target.getItem(JOIN_KEY).catch(() => null);
      if (!raw || changed) return;
      try {
        const value: Invite = JSON.parse(raw);
        if (typeof value?.planId !== "string" || !/^[0-9a-f-]{36}$/i.test(value.planId) || typeof value.token !== "string") return update(null);
        validateJoinToken(value.token);
        const current = currentInvite(value, Date.now());
        if (current !== value) return update(current);
        pending = current;
        listeners.forEach((notify) => notify());
      } catch {
        // A bad record should never block startup.
        return update(null);
      }
    },
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => { listeners.delete(notify); };
    },
    peek: () => pending && Date.now() - pending.receivedAt < INVITE_LIFETIME ? pending : null,
    isCurrent,
    set: (planId: string, token: string) => update({ planId, token, receivedAt: Date.now() }),
    start: (invite: Invite, email?: string, startedAt = Date.now()) => {
      if (isCurrent(invite)) return update({ ...invite, signIn: { startedAt, email } });
    },
    resetSignIn: (invite: Invite) => {
      if (isCurrent(invite)) return update({ planId: invite.planId, token: invite.token, receivedAt: invite.receivedAt });
    },
    expiresAt: (invite: Invite) => Math.min(
      invite.receivedAt + INVITE_LIFETIME,
      invite.signIn ? invite.signIn.startedAt + SIGN_IN_LIFETIME : Infinity,
    ),
    expire: () => {
      if (pending) return update(currentInvite(pending, Date.now()));
    },
    clear: (invite: Invite | null) => {
      if (isCurrent(invite)) return update(null);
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
