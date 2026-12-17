import type { MyPlaces, PlaceDetails } from "@tableus/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { Linking } from "react-native";

import { api } from "./api";
import { mapsUrl } from "./format";
import { applyPlaceUpdate } from "./place-state";
import { useKeys } from "./session";

export function openInMaps(place: PlaceDetails) {
  Linking.openURL(mapsUrl(place));
}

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
      client.setQueryData<MyPlaces>(keys.places, (current) =>
        current ? applyPlaceUpdate(current, place, updated) : current
      );
      client.invalidateQueries({ queryKey: keys.places });
    },
  });
}
