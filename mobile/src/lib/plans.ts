import type { PlanSummary } from "@tableus/api-client";

/** The tickets follow recency. Keep the list stable while someone flips through them. */
export function groupPlans(plans: readonly PlanSummary[]) {
  const sorted = [...plans].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  const active = sorted.filter((plan) => plan.status !== "finalized");
  const decided = sorted.filter((plan) => plan.status === "finalized");
  const voting = active.filter((plan) => plan.status === "voting");
  const collecting = active.filter((plan) => plan.status === "collecting");
  const groups = active[0]?.status === "voting" ? [voting, collecting, decided] : [collecting, voting, decided];
  return { active, groups };
}

/** One ticket per flick. A reversal just before release should be able to cancel it. */
export function ticketTarget(index: number, count: number, distance: number, velocity: number) {
  "worklet";
  const projected = distance + velocity * 0.15;
  const step = Math.abs(projected) > 0.25 ? Math.sign(projected) : 0;
  return Math.max(0, Math.min(count - 1, index + step));
}
