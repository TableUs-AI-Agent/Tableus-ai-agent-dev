import type { Candidate, PlaceDetails } from "@tableus/api-client";
import type { SFSymbol } from "expo-symbols";
import { ActivityIndicator, Linking, Text, View } from "react-native";

import { errorMessage } from "@/lib/api";
import { usePlaces, useUpdatePlace } from "@/lib/places";
import { distance, mapsUrl, price } from "@/lib/format";
import { elevation, fonts, radius, space, textScale, tiles, usePalette } from "@/theme";

import { PlacePhoto } from "./place-photo";
import { AvatarStack, Button, ErrorText, Icon, Pill, PressScale, useLargeText } from "./ui";

const ORDINAL = ["1st", "2nd", "3rd"];

/** Where the plan is centered, so cards can say how far each pick is. */
export type Spot = { latitude: number | null; longitude: number | null };

/**
 * One restaurant pick: photo, name, the facts people scan for, and the reason
 * it fits the group. While voting, a tap ranks it and a butter badge shows where.
 */
export function PickCard({ candidate, from, rank, winner = false, group, onToggle }: {
  candidate: Candidate;
  from?: Spot;
  rank?: number;
  winner?: boolean;
  /** The chosen place reads as a ticket stub for the whole table, so it shows who's going. */
  group?: string[];
  onToggle?: () => void;
}) {
  const palette = usePalette();
  const { place } = candidate;
  const large = useLargeText();
  const ranked = rank !== undefined;
  const header = (
    <PlacePhoto place={place} winner={winner}>
      {ranked ? (
        <View style={{
          position: "absolute", top: space.sm + space.xs, left: space.sm + space.xs, flexDirection: "row", alignItems: "center", gap: 6,
          backgroundColor: palette.butter, borderRadius: radius.pill, paddingLeft: 4, paddingRight: 12, paddingVertical: 4,
          boxShadow: "0 2px 8px rgba(23, 48, 31, 0.25)",
        }}>
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: palette.onButter, alignItems: "center", justifyContent: "center" }}>
            <Text maxFontSizeMultiplier={textScale.fixed} style={{ fontSize: 14, fontWeight: "800", color: palette.butter, fontVariant: ["tabular-nums"] }}>{rank + 1}</Text>
          </View>
          <Text maxFontSizeMultiplier={textScale.label} style={{ fontSize: 14, fontWeight: "700", color: palette.onButter }}>Your {ORDINAL[rank]}</Text>
        </View>
      ) : null}
      {candidate.rank === 1 && !ranked && !winner ? (
        <View style={{ position: "absolute", top: space.sm + space.xs, left: space.sm + space.xs }}>
          <Pill tone="onArt" icon="rosette" iconColor={tiles.radicchio} label="Top match" />
        </View>
      ) : null}
      {onToggle ? <SelectMark rank={rank} /> : null}
    </PlacePhoto>
  );

  const content = (
    <View style={{ gap: space.sm + space.xs, padding: space.md, paddingTop: winner ? space.xs : space.md }}>
      <View style={{ gap: 6 }}>
        <Text maxFontSizeMultiplier={textScale.display} style={{ fontFamily: fonts.display, fontSize: winner ? 38 : 30, lineHeight: winner ? 36 : 30, color: palette.text }}>{place.name}</Text>
        <Facts place={place} from={from} />
      </View>
      {!winner ? <Features place={place} /> : null}
      <View style={{ flexDirection: "row", gap: space.sm + 2, backgroundColor: winner ? palette.butterTint : palette.background, borderRadius: 14, borderCurve: "continuous", padding: space.sm + space.xs }}>
        <Icon name="person.3.fill" fallback="" size={14} color={palette.accent} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 12, fontWeight: "700", color: palette.accent }}>Why it works for the group</Text>
          <Text style={{ fontSize: 15, lineHeight: 21, color: palette.text }}>{candidate.reasoning}</Text>
        </View>
      </View>
      {winner ? (
        <View style={{ flexDirection: "row", gap: space.sm, alignItems: "flex-start" }}>
          <Icon name="mappin.and.ellipse" fallback="" size={15} color={palette.secondary} />
          <Text selectable style={{ flex: 1, fontSize: 15, lineHeight: 20, color: palette.secondary }}>{place.address}</Text>
        </View>
      ) : null}
      {winner && group?.length ? (
        <View style={{ flexDirection: large ? "column" : "row", alignItems: "center", gap: space.sm, paddingTop: space.xs }}>
          <AvatarStack names={group} size={30} max={6} />
          <Text maxFontSizeMultiplier={textScale.label} style={{ flexShrink: 1, fontSize: 14, fontWeight: "600", color: palette.secondary }}>
            {group.length === 1 ? "Table for one" : `Table for ${group.length}`}
          </Text>
        </View>
      ) : null}
    </View>
  );

  const frame = {
    borderRadius: radius.card,
    borderCurve: "continuous" as const,
    overflow: "hidden" as const,
    backgroundColor: palette.surface,
    // The winner is a ticket: no outline, so its notches read as cut out of the card.
    borderWidth: winner ? 0 : 2,
    borderColor: ranked ? palette.text : "transparent",
    boxShadow: ranked ? `4px 4px 0 ${palette.text}` : elevation.card,
  };
  return (
    <View style={frame}>
      {onToggle ? (
        <PressScale
          onPress={onToggle}
          accessibilityLabel={`${place.name}${ranked ? `, your ${ORDINAL[rank]} choice` : ""}. ${candidate.reasoning}`}
          accessibilityHint={ranked ? "Removes it from your top three" : "Adds it to your top three"}
          accessibilityState={{ selected: ranked }}
        >
          {header}
          {content}
        </PressScale>
      ) : <>{header}{winner ? <Perforation /> : null}{content}</>}
      {/* A sibling press target so saving never changes a vote, including in VoiceOver. */}
      <Bookmark place={place} />
    </View>
  );
}

function Bookmark({ place }: { place: PlaceDetails }) {
  const palette = usePalette();
  const places = usePlaces();
  const update = useUpdatePlace(place);
  const saved = !!places.data?.saved.some((item) => item.place.place_id === place.place_id);
  const selected = update.isPending && "saved" in update.variables ? update.variables.saved : saved;
  const label = selected ? "Saved to try" : "Save to try";
  return (
    <View style={{ borderTopWidth: 1, borderColor: palette.hairline, paddingHorizontal: space.md, paddingVertical: space.xs }}>
      {places.isPending ? <ActivityIndicator style={{ height: 44 }} color={palette.secondary} /> : !places.data ? (
        <Button label="Retry bookmarks" kind="quiet" icon="arrow.clockwise" onPress={() => places.refetch()} />
      ) : (
        <PressScale
          accessibilityLabel={`${label}, ${place.name}`}
          accessibilityHint={selected ? "Removes this place from Want to try" : "Adds this place to Want to try"}
          accessibilityState={{ selected }}
          onPress={() => update.mutate({ saved: !saved })}
          disabled={update.isPending}
          style={{ minHeight: 44, flexDirection: "row", gap: space.sm, alignItems: "center", justifyContent: "center" }}
        >
          <Icon name={selected ? "bookmark.fill" : "bookmark"} fallback="" size={18} color={palette.accent} />
          <Text maxFontSizeMultiplier={textScale.control} style={{ flexShrink: 1, fontWeight: "600", fontSize: 15, color: palette.accent }}>{label}</Text>
        </PressScale>
      )}
      {update.isError ? <ErrorText>{errorMessage(update.error)}</ErrorText> : null}
    </View>
  );
}

/** Rating, cuisine, price and distance with icons, the facts people scan for first. */
export function Facts({ place, from }: { place: PlaceDetails; from?: Spot }) {
  const palette = usePalette();
  const item = { maxWidth: "100%" as const, flexDirection: "row" as const, alignItems: "center" as const, gap: 4 };
  const away = from ? distance(from, place) : null;
  const text = { flexShrink: 1, fontSize: 14, fontWeight: "600" as const, color: palette.secondary, fontVariant: ["tabular-nums" as const] };
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.md, rowGap: 4 }}>
      {place.rating ? (
        <View style={item}>
          <Icon name="star.fill" fallback="★" size={13} color={palette.butterInk} />
          <Text maxFontSizeMultiplier={textScale.control} style={text}>{place.rating.toFixed(1)}{place.rating_count ? <Text style={{ fontWeight: "400" }}> ({compact(place.rating_count)})</Text> : null}</Text>
        </View>
      ) : null}
      <View style={item}>
        <Icon name="fork.knife" fallback="" size={13} color={palette.secondary} />
        <Text maxFontSizeMultiplier={textScale.control} style={text}>{place.cuisine}</Text>
      </View>
      <Text maxFontSizeMultiplier={textScale.control} style={text}>{price(place.price_level)}</Text>
      {away ? (
        <View style={item}>
          <Icon name="location.fill" fallback="" size={12} color={palette.secondary} />
          <Text maxFontSizeMultiplier={textScale.control} style={text}>{away}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** The torn-ticket edge between the photo and the details: two notches and a dashed rule. */
function Perforation() {
  const palette = usePalette();
  const notch = { position: "absolute" as const, top: 1, width: 22, height: 22, borderRadius: 11, backgroundColor: palette.background };
  return (
    <View style={{ height: 24, justifyContent: "center" }} accessible={false}>
      <View style={{ ...notch, left: -11 }} />
      <View style={{ ...notch, right: -11 }} />
      {/* iOS draws a one-sided dashed border solid, so the dashes are drawn one by one. */}
      <View style={{ flexDirection: "row", gap: 6, marginHorizontal: space.lg, overflow: "hidden" }}>
        {Array.from({ length: 40 }, (_, index) => (
          <View key={index} style={{ width: 8, height: 2, borderRadius: 1, backgroundColor: palette.butter }} />
        ))}
      </View>
    </View>
  );
}

/** Google's place features people pick on, as small symbol chips. The first few that matter to a group. */
const FEATURES: Record<string, { icon: SFSymbol; label: string }> = {
  "serves vegetarian food": { icon: "leaf.fill", label: "Vegetarian" },
  "good for groups": { icon: "person.3.fill", label: "Good for groups" },
  "takes reservations": { icon: "calendar", label: "Reservations" },
  "outdoor seating": { icon: "sun.max.fill", label: "Outdoor seating" },
  "good for children": { icon: "figure.and.child.holdinghands", label: "Kid friendly" },
  "serves cocktails": { icon: "wineglass", label: "Cocktails" },
  "serves wine": { icon: "wineglass.fill", label: "Wine" },
  "serves beer": { icon: "mug.fill", label: "Beer" },
  "serves dessert": { icon: "birthday.cake.fill", label: "Dessert" },
  "live music": { icon: "music.note", label: "Live music" },
  "allows dogs": { icon: "pawprint.fill", label: "Dogs welcome" },
};

function Features({ place }: { place: PlaceDetails }) {
  const shown = Object.keys(FEATURES).filter((key) => place.features?.includes(key)).slice(0, 3);
  if (!shown.length) return null;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {shown.map((key) => <Pill key={key} icon={FEATURES[key].icon} label={FEATURES[key].label} />)}
    </View>
  );
}

/** The select control on the photo: an empty ring with a plus, then a butter check once ranked. */
function SelectMark({ rank }: { rank?: number }) {
  const palette = usePalette();
  const ranked = rank !== undefined;
  return (
    <View style={{
      position: "absolute", top: space.sm + space.xs, right: space.sm + space.xs, width: 32, height: 32, borderRadius: 16,
      alignItems: "center", justifyContent: "center", borderWidth: ranked ? 0 : 2, borderColor: "#FFFFFF",
      backgroundColor: ranked ? palette.butter : "rgba(23, 48, 31, 0.4)", boxShadow: "0 1px 6px rgba(23, 48, 31, 0.25)",
    }}>
      <Icon name={ranked ? "checkmark" : "plus"} fallback={ranked ? "✓" : "+"} size={14} color={ranked ? palette.onButter : "#FFFFFF"} weight="bold" />
    </View>
  );
}

const compact = (value: number) => (value >= 1000 ? `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1).replace(/\.0$/, "")}k` : String(value));

export function openInMaps(place: PlaceDetails) {
  Linking.openURL(mapsUrl(place));
}
