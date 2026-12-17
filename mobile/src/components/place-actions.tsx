import type { PlaceDetails } from "@tableus/api-client";
import { Text, View } from "react-native";

import { errorMessage } from "@/lib/api";
import { useUpdatePlace } from "@/lib/places";
import { radius, space, textScale, usePalette } from "@/theme";

import { Body, ErrorText, Icon, PressScale, useLargeText } from "./ui";

export function BookmarkButton({ place, saved, update, onArt }: {
  place: PlaceDetails;
  saved: boolean;
  update: ReturnType<typeof useUpdatePlace>;
  onArt?: boolean;
}) {
  const palette = usePalette();
  const selected = update.isPending && "saved" in update.variables ? update.variables.saved : saved;
  return (
    <PressScale
      accessibilityLabel={`${selected ? "Remove from Want to try" : "Save to try"}, ${place.name}`}
      accessibilityState={{ selected }}
      onPress={() => update.mutate({ saved: !saved })}
      disabled={update.isPending}
      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
    >
      <View style={{
        width: 32, height: 32, borderRadius: radius.pill, alignItems: "center", justifyContent: "center",
        backgroundColor: onArt ? palette.surface : "transparent",
      }}>
        <Icon name={selected ? "bookmark.fill" : "bookmark"} fallback="" size={onArt ? 18 : 21} color={palette.accent} weight="semibold" />
      </View>
    </PressScale>
  );
}

export function ReturnRating({ place, wouldReturn }: { place: PlaceDetails; wouldReturn?: boolean | null }) {
  const update = useUpdatePlace(place);
  const palette = usePalette();
  const large = useLargeText();
  const answer = wouldReturn === undefined ? update.data?.would_return : wouldReturn;
  return (
    <View style={{ gap: space.sm, borderTopWidth: 1, borderColor: palette.hairline, paddingTop: space.sm + space.xs }}>
      <Body style={{ fontWeight: "600" }}>Would you go back?</Body>
      <View style={{ flexDirection: large ? "column" : "row", gap: space.sm }}>
        {[true, false].map((value) => {
          const selected = answer === value;
          const ink = selected ? palette.onAccent : palette.text;
          const label = value ? "Yes" : "Not really";
          return (
            <View key={label} style={{ flex: large ? undefined : 1 }}>
              <PressScale
                onPress={() => update.mutate(selected ? { clear_rating: true } : { would_return: value })}
                disabled={update.isPending}
                accessibilityLabel={`${label}, ${place.name}`}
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
      {update.isError ? <ErrorText>{errorMessage(update.error)}</ErrorText> : null}
    </View>
  );
}
