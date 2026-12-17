import { View } from "react-native";

import { space, usePalette } from "@/theme";

/** The torn-ticket edge between the photo and the details: two notches and a dashed rule. */
export function Perforation() {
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
