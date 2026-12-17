import type { MyPlace, MyPlaces, PlaceDetails } from "@tableus/api-client";

export function pickAction(places: MyPlaces | undefined, placeId: string, winner: boolean) {
  if (!places) return null;
  const been = places.been.find((entry) => entry.place.place_id === placeId);
  if (winner) return { kind: "rate", wouldReturn: been?.would_return } as const;
  if (been) return null;
  return { kind: "bookmark", saved: places.saved.some((entry) => entry.place.place_id === placeId) } as const;
}

/** PUT can return saved=true even though GET excludes places the group has picked. */
export function applyPlaceUpdate(current: MyPlaces, place: PlaceDetails, updated: MyPlace): MyPlaces {
  const matches = (entry: { place: PlaceDetails }) => entry.place.place_id === updated.place_id;
  const been = current.been.map((entry) => matches(entry) ? { ...entry, would_return: updated.would_return } : entry);
  let saved = current.saved;
  if (!updated.saved || been.some(matches)) {
    saved = saved.filter((entry) => !matches(entry));
  } else if (!saved.some(matches)) {
    saved = [{ place, saved_at: new Date().toISOString() }, ...saved];
  }
  return { saved, been };
}
