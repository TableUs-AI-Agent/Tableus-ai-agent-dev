import type { Crew } from "@tableus/api-client";
import { useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

import { api } from "./api";
import { useKeys, useMe } from "./session";

// There is no crew ID. A new dinner changes last_plan, but not the set of people.
export function crewKey(crew: Crew) {
  return JSON.stringify(crew.members.map((person) => person.profile_id).sort());
}

export function useCrews(enabled = true) {
  const keys = useKeys();
  const me = useMe();
  const focused = useIsFocused();
  const query = useQuery({ queryKey: keys.crews, queryFn: api.myCrews, enabled, subscribed: focused });
  const crews = query.data?.map((crew) => ({
    ...crew, members: crew.members.filter((member) => member.profile_id !== me.data?.id),
  })).filter((crew) => crew.members.length > 0);
  return { query, crews };
}
