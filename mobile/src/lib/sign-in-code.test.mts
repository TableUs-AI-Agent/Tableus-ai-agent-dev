import assert from "node:assert/strict";
import test from "node:test";

import { cooldownSeconds, sendError, startCooldown, validCode } from "./sign-in-code.ts";

test("a cooldown follows its address through Change email and back", (t) => {
  const now = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now });
  const a = "sam@example.com";
  const b = "jo@example.com";
  startCooldown(a);
  assert.equal(cooldownSeconds(a), 30);
  assert.equal(cooldownSeconds(b), 0);
  t.mock.timers.tick(5_000);
  startCooldown(b);
  assert.equal(cooldownSeconds(a), 25);
  t.mock.timers.tick(25_000);
  assert.equal(cooldownSeconds(a), 0);
  assert.equal(cooldownSeconds(b), 5);
  assert.equal(cooldownSeconds("restored@example.com", now + 5_000), 5);
});

test("sign-in and review codes are exactly six digits, including leading zeroes", () => {
  assert.equal(validCode("012345"), true);
  for (const code of ["12345", "1234567", " abcde", "abc123", "12-345"]) assert.equal(validCode(code), false);
});

test("send errors explain rate limits, rejected addresses and connection issues", () => {
  assert.match(sendError({ status: 429 }), /Too many/);
  assert.match(sendError({ code: "email_address_invalid" }), /Change email/);
  assert.match(sendError(new Error()), /connection/);
});
