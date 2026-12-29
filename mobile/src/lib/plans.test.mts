import type { PlanSummary } from "@tableus/api-client";
import assert from "node:assert/strict";
import test from "node:test";

import { arrangePlans, nextStop, resist, restingPlace } from "./plans.ts";

function plan(id: number, status: PlanSummary["status"]): PlanSummary {
  const time = new Date(id * 60_000).toISOString();
  return {
    id: String(id), title: "Dinner", status, updated_at: time, created_at: time,
    viewer_is_organizer: false, participant_count: 2, location_label: "Logan Square",
  };
}

test("plans in play and decided plans are split, newest first", () => {
  const plans = Array.from({ length: 13 }, (_, i) => plan(i, i % 2 ? "voting" : "collecting"));
  const { active, decided } = arrangePlans(Object.freeze([plan(20, "finalized"), ...plans, plan(21, "finalized")]));
  assert.deepEqual(active, [...plans].reverse());
  assert.deepEqual(decided.map((p) => p.id), ["21", "20"]);
});

test("the planet stays on the plan in front through a reorder and turns to a new one", () => {
  assert.deepEqual(restingPlace([], ["a", "b"], 0), { from: 0, to: 0 });
  assert.deepEqual(restingPlace(["a", "b", "c"], ["c", "a", "b"], 2), { from: 0, to: 0 });
  assert.deepEqual(restingPlace(["a", "b"], ["new", "a", "b"], 1), { from: 2, to: 0 });
  assert.deepEqual(restingPlace(["a", "b", "c"], ["a", "b"], 2), { from: 1, to: 1 });
  assert.deepEqual(restingPlace(["a"], [], 0), { from: 0, to: 0 });
});

test("a drag or quick flick turns one plan, with cancellation and stops at either end", () => {
  assert.equal(nextStop(2, 8, 0.4, 0), 3);
  assert.equal(nextStop(2, 8, -0.05, -3), 1);
  assert.equal(nextStop(2, 8, 0.3, -1), 2);
  assert.equal(nextStop(2, 8, 0.9, 9), 3);
  assert.equal(nextStop(0, 8, -0.7, 0), 0);
  assert.equal(nextStop(7, 8, 0.4, 1), 7);
  assert.equal(nextStop(0, 0, 0.9, 2), 0);
});

test("the planet drags past its ends and moves freely between them", () => {
  assert.equal(resist(1.4, 3), 1.4);
  assert.equal(resist(-1, 3), -0.3);
  assert.equal(resist(3, 3), 2.3);
  assert.equal(resist(1, 0), 0.3);
});
