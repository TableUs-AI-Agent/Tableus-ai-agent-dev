import assert from "node:assert/strict";
import test from "node:test";

import { createPendingJoin, pendingJoin, rewriteIncomingLink } from "./links.ts";

const plan = "0b6f2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";
const token = "a".repeat(43);

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: async (key: string) => items.get(key) ?? null,
    setItem: async (key: string, value: string) => { items.set(key, value); },
    removeItem: async (key: string) => { items.delete(key); },
  };
}

test("universal and app join links keep the token out of the navigation path", async () => {
  for (const path of [`https://links.table-us.com/join/${plan}?token=${token}`, `tableus://join/${plan}#token=${token}`]) {
    assert.equal(rewriteIncomingLink(path), `/join/${plan}`);
    assert.equal(pendingJoin.peek()?.planId, plan);
    assert.equal(pendingJoin.peek()?.token, token);
    await pendingJoin.clear(pendingJoin.peek());
  }
});

test("other paths pass through untouched", () => {
  assert.equal(rewriteIncomingLink("/plan/123"), "/plan/123");
  assert.equal(pendingJoin.peek(), null);
});

test("an incomplete link cannot reuse an older token", () => {
  pendingJoin.set(plan, token);
  assert.equal(rewriteIncomingLink(`https://links.table-us.com/join/${plan}`), `/join/${plan}`);
  assert.equal(pendingJoin.peek(), null);
});

test("an invite received before startup survives a trip to Mail and is consumed once", async () => {
  const store = memoryStorage();
  const first = createPendingJoin();
  await first.set(plan, token);
  await first.restore(store);
  await first.start(first.peek()!, "sam@example.com");

  const relaunched = createPendingJoin();
  await relaunched.restore(store);
  assert.deepEqual(relaunched.peek(), first.peek());
  assert.equal(relaunched.peek()?.signIn?.email, "sam@example.com");
  await relaunched.clear(relaunched.peek());

  const later = createPendingJoin();
  await later.restore(store);
  assert.equal(later.peek(), null);
});

test("a new link wins over an in-flight storage read and an earlier join response", async () => {
  const store = memoryStorage();
  const first = createPendingJoin();
  await first.restore(store);
  await first.set(plan, token);
  const next = createPendingJoin();
  const restoring = next.restore(store);
  const newer = "b".repeat(43);
  await next.set(plan, newer);
  await restoring;
  await next.clear(first.peek());
  assert.equal(next.peek()?.token, newer);
});

test("the email step expires after 15 minutes without extending the original seven-day invite", async (t) => {
  const store = memoryStorage();
  const day = 86_400_000;
  const receivedAt = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now: receivedAt });
  const first = createPendingJoin();
  await first.restore(store);
  await first.set(plan, token);
  t.mock.timers.tick(day);
  await first.start(first.peek()!, "sam@example.com");
  t.mock.timers.tick(15 * 60_000 - 1);
  const fresh = createPendingJoin();
  await fresh.restore(store);
  assert.equal(fresh.peek()?.signIn?.email, "sam@example.com");
  t.mock.timers.tick(1);
  const stale = createPendingJoin();
  await stale.restore(store);
  assert.deepEqual(stale.peek(), { planId: plan, token, receivedAt });
  assert.doesNotMatch((await store.getItem("tableus.pending-join"))!, /sam@example/);

  t.mock.timers.setTime(receivedAt + 7 * day - 1);
  await stale.start(stale.peek()!, "sam@example.com");
  t.mock.timers.tick(1);
  assert.equal(stale.peek(), null);
  const expired = createPendingJoin();
  await expired.restore(store);
  assert.equal(expired.peek(), null);
  assert.equal(await store.getItem("tableus.pending-join"), null);
});

test("leaving Welcome forgets the address and keeps the link for a different account", async () => {
  const store = memoryStorage();
  const first = createPendingJoin();
  await first.restore(store);
  await first.set(plan, token);
  const link = first.peek();
  await first.start(link!, "sam@example.com");
  await first.resetSignIn(first.peek()!);
  const next = createPendingJoin();
  await next.restore(store);
  assert.deepEqual(next.peek(), link);
});

test("email expiry during a join does not discard its result", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const pending = createPendingJoin();
  await pending.set(plan, token);
  await pending.start(pending.peek()!, "sam@example.com");
  const joining = pending.peek();
  t.mock.timers.tick(15 * 60_000);
  await pending.expire();
  assert.equal(pending.peek()?.signIn, undefined);
  assert.equal(pending.isCurrent(joining), true);
  await pending.clear(joining);
  assert.equal(pending.peek(), null);
});

test("undated invite records cannot reopen sign-in", async () => {
  const store = memoryStorage();
  await store.setItem("tableus.pending-join", JSON.stringify({ planId: plan, token, started: true, email: "old@example.com" }));
  const restored = createPendingJoin();
  await restored.restore(store);
  assert.equal(restored.peek(), null);
});

test("a queued save cannot resurrect an invite after clearing", async () => {
  const store = memoryStorage();
  const first = createPendingJoin();
  await first.restore(store);
  first.set(plan, token);
  await first.clear(first.peek());
  const later = createPendingJoin();
  await later.restore(store);
  assert.equal(later.peek(), null);
});
