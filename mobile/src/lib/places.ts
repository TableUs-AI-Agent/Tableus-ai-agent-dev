import type { MyPlaces, PlaceDetails } from "@tableus/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import { api } from "./api";
import { useKeys } from "./session";

export function usePlaces() {
  const keys = useKeys();
  return useQuery({ queryKey: keys.places, queryFn: api.myPlaces, subscribed: useIsFocused() });
}

/** Ratings belong to a place, even when multiple dinners chose it. */
export function useUpdatePlace(place: PlaceDetails) {
  const keys = useKeys();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: { saved: boolean } | { would_return: boolean } | { clear_rating: true }) =>
      api.updateMyPlace(place.place_id, { clear_rating: false, ...change }),
    onSuccess: async (updated) => {
      await client.cancelQueries({ queryKey: keys.places });
      client.setQueryData<MyPlaces>(keys.places, (current) => {
        if (!current) return current;
        const matches = (entry: { place: PlaceDetails }) => entry.place.place_id === updated.place_id;
        const saved = updated.saved
          ? current.saved.some(matches) ? current.saved : [{ place, saved_at: new Date().toISOString() }, ...current.saved]
          : current.saved.filter((entry) => !matches(entry));
        const been = current.been.map((entry) => matches(entry) ? { ...entry, would_return: updated.would_return } : entry);
        return { saved, been };
      });
      client.invalidateQueries({ queryKey: keys.places });
    },
  });
}
