import type { BeenPlace, SavedPlace } from "@tableus/api-client";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { PlacePhoto } from "@/components/place-photo";
import { EmptyList, TabHeader, TabList } from "@/components/tab-list";
import { Body, Button, Card, ErrorText, Heading, Icon, PressScale, useLargeText } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { usePlaces, useUpdatePlace } from "@/lib/places";
import { elevation, radius, space, textScale, usePalette } from "@/theme";

const SEGMENTS = ["Been", "Want to try"] as const;
type Segment = typeof SEGMENTS[number];

export default function Places() {
  const palette = usePalette();
  const places = usePlaces();
  const [segment, setSegment] = useState<Segment>("Been");
  const been = segment === "Been";
  const rows = been
    ? [...(places.data?.been ?? [])].sort((a, b) => Date.parse(b.decided_at) - Date.parse(a.decided_at))
    : places.data?.saved ?? [];
  return (
    <TabList<BeenPlace | SavedPlace>
      query={places}
      header={
        <>
          <TabHeader title="Places" />
          <View accessibilityRole="tablist" style={{ backgroundColor: palette.fill, borderRadius: radius.pill, borderCurve: "continuous", flexDirection: "row", padding: space.xs }}>
            {SEGMENTS.map((label) => (
              <Pressable
                key={label}
                accessibilityRole="tab"
                accessibilityState={{ selected: segment === label }}
                onPress={() => setSegment(label)}
                style={({ pressed }) => ({
                  flex: 1, minHeight: 44, padding: space.xs, alignItems: "center", justifyContent: "center",
                  backgroundColor: segment === label ? palette.surface : "transparent", opacity: pressed ? 0.6 : 1,
                  borderRadius: radius.pill, borderCurve: "continuous", boxShadow: segment === label ? elevation.card : undefined,
                })}
              >
                <Text maxFontSizeMultiplier={textScale.control} style={{ textAlign: "center", color: palette.text, fontSize: 15, fontWeight: segment === label ? "600" : "400" }}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </>
      }
      empty={been ? (
        <EmptyList spot="lock">Places your groups pick show up here after you lock one in.</EmptyList>
      ) : (
        <EmptyList spot="distance">Tap the bookmark on any pick to save it for later.</EmptyList>
      )}
      data={rows}
      keyExtractor={(entry) => "plan_id" in entry ? entry.plan_id : entry.place.place_id}
      renderItem={({ item }) => <PlaceCard entry={item} />}
    />
  );
}

function PlaceCard({ entry }: { entry: BeenPlace | SavedPlace }) {
  const { place } = entry;
  const update = useUpdatePlace(place);
  return (
    <Card style={{ padding: 0, gap: 0, overflow: "hidden" }}>
      <PlacePhoto place={place} />
      <View style={{ padding: space.md, gap: space.sm + space.xs }}>
        <View style={{ gap: space.xs }}>
          <Heading>{place.name}</Heading>
          {place.cuisine ? <Body muted>{place.cuisine}</Body> : null}
          {"plan_title" in entry ? (
            <Body muted>{entry.plan_title} · {new Date(entry.decided_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</Body>
          ) : null}
        </View>
        {"would_return" in entry ? (
          <Rating entry={entry} busy={update.isPending} onRate={(value) => update.mutate(value === entry.would_return ? { clear_rating: true } : { would_return: value })} />
        ) : (
          <Button label="Remove from Want to try" icon="bookmark.fill" kind="secondary" busy={update.isPending} onPress={() => update.mutate({ saved: false })} />
        )}
        {update.isError ? <ErrorText>{errorMessage(update.error)}</ErrorText> : null}
      </View>
    </Card>
  );
}

function Rating({ entry, busy, onRate }: { entry: BeenPlace; busy: boolean; onRate: (value: boolean) => void }) {
  const palette = usePalette();
  const large = useLargeText();
  return (
    <View style={{ gap: space.sm, borderTopWidth: 1, borderColor: palette.hairline, paddingTop: space.sm + space.xs }}>
      <Body style={{ fontWeight: "600" }}>Would you go back?</Body>
      <View style={{ flexDirection: large ? "column" : "row", gap: space.sm }}>
        {[true, false].map((value) => {
          const selected = entry.would_return === value;
          const ink = selected ? palette.onAccent : palette.text;
          const label = value ? "Yes" : "Not really";
          return (
            <View key={label} style={{ flex: large ? undefined : 1 }}>
              <PressScale
                onPress={() => onRate(value)}
                disabled={busy}
                accessibilityLabel={`${label}, ${entry.place.name}`}
                accessibilityHint={selected ? "Clears your answer" : "Saves your answer"}
                accessibilityState={{ selected }}
                style={{
                  flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xs, minHeight: 44,
                  paddingHorizontal: space.sm, borderRadius: radius.pill, backgroundColor: selected ? palette.accent : palette.fill,
                }}
              >
                {selected ? <Icon name="checkmark" size={16} color={ink} fallback="✓" /> : null}
                <Text maxFontSizeMultiplier={textScale.control} style={{ color: ink, textAlign: "center", fontWeight: "600", fontSize: 15, flexShrink: 1 }}>{label}</Text>
              </PressScale>
            </View>
          );
        })}
      </View>
    </View>
  );
}
