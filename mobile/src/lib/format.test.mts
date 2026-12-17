import assert from "node:assert/strict";
import test from "node:test";

import { crewNames, crewTime, distance, initials } from "./format.ts";

test("distance reads like a restaurant app and skips plans without a spot", () => {
  const plan = { latitude: 40.7359, longitude: -73.9911 };
  assert.equal(distance(plan, { latitude: 40.7411, longitude: -73.9897 }), "0.4 mi");
  assert.equal(distance(plan, { latitude: 40.9, longitude: -73.9911 }), "11 mi");
  assert.equal(distance({ latitude: null, longitude: null }, plan), null);
  assert.equal(distance(plan, { latitude: 42.38, longitude: -71.1 }), null);
});

test("crew summaries keep the remaining head count while the invitation names everyone", () => {
  const names = ["Sam", "Jess", "Jo", "Ólafur", "Mai", "Lee", "Drew"];
  assert.equal(crewNames(names.slice(0, 1), true), "Sam");
  assert.equal(crewNames(names.slice(0, 2), true), "Sam and Jess");
  assert.equal(crewNames(names.slice(0, 4), true), "Sam, Jess and 2 more");
  assert.equal(crewNames(names, true), "Sam, Jess and 5 more");
  assert.equal(crewNames(names), "Sam, Jess, Jo, Ólafur, Mai, Lee and Drew");
});

test("crew recency includes the week count", () => {
  const now = Date.parse("2026-12-16T18:00:00Z");
  assert.equal(crewTime("2026-12-09T18:00:00Z", now), "1 week ago");
  assert.equal(crewTime("2026-12-02T18:00:00Z", now), "2 weeks ago");
});

test("avatars keep whole characters and tolerate repeated spaces", () => {
  assert.equal(initials("  Ólafur   Darri "), "ÓD");
  assert.equal(initials("𠮷 田"), "𠮷田");
  assert.equal(initials("J"), "J");
  assert.equal(initials(" "), "?");
});
