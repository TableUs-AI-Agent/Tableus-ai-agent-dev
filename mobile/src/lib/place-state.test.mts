import type { MyPlaces, PlaceDetails } from "@tableus/api-client";
import assert from "node:assert/strict";
import test from "node:test";

import { applyPlaceUpdate, pickAction } from "./place-state.ts";

const place: PlaceDetails = {
  name: "Garden Mezze", address: "1 Main St", place_id: "garden", data_provider: "fixture",
  cuisine: "Mediterranean", latitude: 41, longitude: -87, rating: 4.6, price_level: 2, rating_count: 100, summary: "",
};
const decided: MyPlaces = {
  been: [{ place, plan_id: "dinner", plan_title: "Friday", decided_at: "2026-12-16T18:00:00Z", would_return: null }],
  saved: [],
};

test("only new picks can be bookmarked, even before the winning place reaches Been", () => {
  const empty = { been: [], saved: [] };
  assert.equal(pickAction(undefined, place.place_id, false), null);
  assert.deepEqual(pickAction(empty, place.place_id, false), { kind: "bookmark", saved: false });
  const saved = applyPlaceUpdate(empty, place, { place_id: place.place_id, saved: true, would_return: null });
  assert.deepEqual(pickAction(saved, place.place_id, false), { kind: "bookmark", saved: true });
  assert.equal(pickAction(saved, place.place_id, true)?.kind, "rate");
  assert.equal(pickAction(decided, place.place_id, false), null);
});

test("changing or clearing a ticket rating never adds the location back to Want to try", () => {
  let places = decided;
  for (const would_return of [true, false, null]) {
    places = applyPlaceUpdate(places, place, { place_id: place.place_id, saved: true, would_return });
    assert.deepEqual(places.saved, []);
    assert.deepEqual(pickAction(places, place.place_id, true), { kind: "rate", wouldReturn: would_return });
  }
});
