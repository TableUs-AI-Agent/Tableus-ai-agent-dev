import type { BeenPlace, SavedPlace } from "@tableus/api-client";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { BookmarkButton, ReturnRating } from "@/components/place-actions";
import { PlacePhoto } from "@/components/place-photo";
import { EmptyList, TabList } from "@/components/tab-list";
import { Body, Button, Card, ErrorText, Heading, Icon } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { openInMaps, usePlaces, useUpdatePlace } from "@/lib/places";
import { space, textScale, usePalette } from "@/theme";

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
      title="Places"
      query={places}
      header={
        <View accessibilityRole="tablist" style={{ flexDirection: "row", paddingHorizontal: 2, paddingVertical: 8 }}>
          <View pointerEvents="none" style={{
            position: "absolute", inset: 0, top: 6, bottom: 6, backgroundColor: palette.fill, borderRadius: 10, borderCurve: "continuous",
          }} />
          {SEGMENTS.map((label) => (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityState={{ selected: segment === label }}
              hitSlop={{ top: 8, bottom: 8 }}
              onPress={() => {
                if (label === segment) return;
                Haptics.selectionAsync();
                setSegment(label);
              }}
              style={({ pressed }) => ({
                flex: 1, minHeight: 28, paddingHorizontal: space.xs, paddingVertical: 4, alignItems: "center", justifyContent: "center",
                backgroundColor: segment === label ? palette.segment : "transparent", opacity: pressed ? 0.6 : 1,
                borderRadius: 8, borderCurve: "continuous",
              })}
            >
              <Text maxFontSizeMultiplier={textScale.label} style={{ textAlign: "center", color: palette.text, fontSize: 14, fontWeight: segment === label ? "600" : "400" }}>{label}</Text>
            </Pressable>
          ))}
        </View>
      }
      empty={been ? (
        <EmptyList spot="lock">Places your groups pick show up here after you lock one in.</EmptyList>
      ) : (
        <EmptyList spot="distance">Tap the bookmark on a new pick to save it for later.</EmptyList>
      )}
      data={rows}
      keyExtractor={(entry) => "plan_id" in entry ? entry.plan_id : entry.place.place_id}
      renderItem={({ item }) => "plan_id" in item ? <BeenCard entry={item} /> : <SavedCard entry={item} />}
    />
  );
}

function BeenCard({ entry }: { entry: BeenPlace }) {
  const palette = usePalette();
  const router = useRouter();
  const { place } = entry;
  const date = new Date(entry.decided_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  return (
    <Card style={{ padding: 0, gap: 0, overflow: "hidden" }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${place.name}, ${place.cuisine}. Open ${entry.plan_title}, ${date}`}
        onPress={() => router.push(`/plan/${entry.plan_id}`)}
        style={({ pressed }) => ({ backgroundColor: pressed ? palette.fill : palette.surface })}
      >
        <PlacePhoto place={place} />
        <View style={{ padding: space.md, flexDirection: "row", gap: space.sm, alignItems: "center" }}>
          <View style={{ flex: 1, gap: space.xs }}>
            <Heading>{place.name}</Heading>
            {place.cuisine ? <Body muted>{place.cuisine}</Body> : null}
            <Body muted>{entry.plan_title} · {date}</Body>
          </View>
          <Icon name="chevron.right" fallback="›" size={14} color={palette.secondary} weight="semibold" />
        </View>
      </Pressable>
      <View style={{ paddingHorizontal: space.md, paddingBottom: space.md }}>
        <ReturnRating place={place} wouldReturn={entry.would_return} />
      </View>
    </Card>
  );
}

function SavedCard({ entry }: { entry: SavedPlace }) {
  const { place } = entry;
  const update = useUpdatePlace(place);
  return (
    <Card style={{ padding: 0, gap: 0, overflow: "hidden" }}>
      <PlacePhoto place={place} />
      <View style={{ padding: space.md, gap: space.sm + space.xs }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.sm }}>
          <View style={{ flex: 1, gap: space.xs }}>
            <Heading>{place.name}</Heading>
            {place.cuisine ? <Body muted>{place.cuisine}</Body> : null}
            <Body muted>{place.address}</Body>
          </View>
          <BookmarkButton place={place} saved update={update} />
        </View>
        <Button label="Directions" size="small" icon="map.fill" kind="secondary" onPress={() => openInMaps(place)} />
        {update.isError ? <ErrorText>{errorMessage(update.error)}</ErrorText> : null}
      </View>
    </Card>
  );
}
