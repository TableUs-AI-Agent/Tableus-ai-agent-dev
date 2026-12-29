import type { PlanSummary } from "@tableus/api-client";

/** Plans stand this many degrees apart. The planet art leaves room for them between its bushes. */
export const STEP = 36;

/** Most recently active first. */
export function arrangePlans(plans: readonly PlanSummary[]) {
  const sorted = [...plans].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  return {
    active: sorted.filter((plan) => plan.status !== "finalized"),
    decided: sorted.filter((plan) => plan.status === "finalized"),
  };
}

/**
 * Where the planet should rest after its plans change. It stays on the plan that was in front
 * even if the order changed, and turns to a new plan at the head of the line.
 */
export function restingPlace(before: readonly string[], after: readonly string[], index: number) {
  const last = Math.max(0, after.length - 1);
  const kept = after.indexOf(before[index]);
  const from = kept < 0 ? Math.min(index, last) : kept;
  const arrived = before.length > 0 && after.length > 0 && !before.includes(after[0]);
  return { from, to: arrived ? 0 : from };
}

/** One plan per flick. A reversal just before release cancels it. */
export function nextStop(index: number, count: number, distance: number, velocity: number) {
  "worklet";
  const projected = distance + velocity * 0.15;
  const step = Math.abs(projected) > 0.25 ? Math.sign(projected) : 0;
  return Math.max(0, Math.min(count - 1, index + step));
}

/** Past the first and last plan the planet drags, then springs back. */
export function resist(position: number, count: number) {
  "worklet";
  const last = Math.max(0, count - 1);
  if (position < 0) return position * 0.3;
  if (position > last) return last + (position - last) * 0.3;
  return position;
}
