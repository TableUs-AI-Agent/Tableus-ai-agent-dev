import type { PlaceDetails } from "@tableus/api-client";
import { Image } from "expo-image";
import { useState, type ReactNode } from "react";
import { Linking, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { photoUrl } from "@/lib/format";
import { space, textScale, usePalette } from "@/theme";

const PLACEHOLDER = require("../../assets/art/spot-distance.webp");
const GOOGLE_MAPS = require("../../assets/google-maps-attribution.svg");

export function PlacePhoto({ place, winner, children }: { place: PlaceDetails; winner?: boolean; children?: ReactNode }) {
  const palette = usePalette();
  const reduced = useReducedMotion();
  const [broken, setBroken] = useState<string | null>(null);
  const url = photoUrl(place);
  const photo = url !== broken ? url : null;

  return (
    <View>
      {photo ? (
        <Image
          source={photo}
          recyclingKey={place.place_id}
          contentFit="cover"
          transition={reduced ? 0 : 180}
          onError={() => setBroken(photo)}
          accessibilityIgnoresInvertColors
          style={{ width: "100%", aspectRatio: winner ? 4 / 3 : 16 / 9, backgroundColor: palette.fill }}
        />
      ) : (
        <View style={{ width: "100%", aspectRatio: winner ? 2 : 2.6, backgroundColor: palette.sky, alignItems: "center", justifyContent: "center" }}>
          <Image source={PLACEHOLDER} style={{ width: 64, height: 64 }} contentFit="contain" accessible={false} />
        </View>
      )}
      {children}
      {photo ? <Attribution place={place} /> : null}
    </View>
  );
}

/** Google requires its logo and the photo's authors next to its photos, links kept where given. */
function Attribution({ place }: { place: PlaceDetails }) {
  const palette = usePalette();
  const credits = place.photo_credits ?? [];
  return (
    <View style={{
      flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm,
      paddingHorizontal: space.sm + space.xs, paddingVertical: 6, backgroundColor: "#FFFFFF",
      borderBottomWidth: 1, borderColor: palette.hairline,
    }}>
      <Image source={GOOGLE_MAPS} style={{ width: 82, height: 15 }} contentFit="contain" accessibilityLabel="Google Maps" />
      {credits.length ? (
        <Text maxFontSizeMultiplier={textScale.label} style={{ flexShrink: 1, fontSize: 11, color: "#5F6368" }}>
          Photo:{" "}
          {credits.map((credit, index) => (
            <Text key={`${credit.name}-${index}`}>
              {index ? ", " : ""}
              {credit.uri ? (
                <Text accessibilityRole="link" style={{ textDecorationLine: "underline" }} onPress={() => Linking.openURL(credit.uri ?? "")}>
                  {credit.name}
                </Text>
              ) : credit.name}
            </Text>
          ))}
        </Text>
      ) : null}
    </View>
  );
}
