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
    assert.deepEqual(pendingJoin.peek(), { planId: plan, token });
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
  await first.start(first.peek()!, "sam@example.com", 30_000);

  const relaunched = createPendingJoin();
  await relaunched.restore(store);
  assert.deepEqual(relaunched.peek(), { planId: plan, token, started: true, email: "sam@example.com", resendAt: 30_000 });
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
  assert.deepEqual(next.peek(), { planId: plan, token: newer });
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
