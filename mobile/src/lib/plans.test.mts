import type { PlanSummary } from "@tableus/api-client";
import assert from "node:assert/strict";
import test from "node:test";

import { groupPlans, ticketTarget } from "./plans.ts";

function plan(id: number, status: PlanSummary["status"]): PlanSummary {
  const time = new Date(id * 60_000).toISOString();
  return {
    id: String(id), title: "Dinner", status, updated_at: time, created_at: time,
    viewer_is_organizer: false, participant_count: 2, location_label: "Logan Square",
  };
}

test("tickets follow activity, with every dinner in a stable stage group and decisions last", () => {
  const plans = Array.from({ length: 10 }, (_, i) => plan(i, i % 2 ? "voting" : "collecting"));
  plans.push(plan(11, "finalized"), plan(10, "finalized"));
  const { active, groups } = groupPlans(Object.freeze(plans));
  assert.deepEqual(active, plans.slice(0, 10).reverse());
  assert.deepEqual(groups.map((group) => group.map((p) => p.id)), [
    ["9", "7", "5", "3", "1"], ["8", "6", "4", "2", "0"], ["11", "10"],
  ]);
  assert.equal(groupPlans([...plans, plan(12, "collecting")]).groups[0][0].id, "12");
});

test("empty and decided-only homes have no active tickets", () => {
  assert.deepEqual(groupPlans([]).groups.flat(), []);
  const decided = plan(1, "finalized");
  const { active, groups } = groupPlans([decided]);
  assert.deepEqual(active, []);
  assert.deepEqual(groups.flat(), [decided]);
});

test("a drag or quick flick turns one ticket, with cancellation and stops at either end", () => {
  assert.equal(ticketTarget(2, 8, 0.4, 0), 3);
  assert.equal(ticketTarget(2, 8, -0.05, -3), 1);
  assert.equal(ticketTarget(2, 8, 0.3, -1), 2);
  assert.equal(ticketTarget(2, 8, 0.9, 9), 3);
  assert.equal(ticketTarget(0, 8, -0.7, 0), 0);
  assert.equal(ticketTarget(7, 8, 0.4, 1), 7);
});
