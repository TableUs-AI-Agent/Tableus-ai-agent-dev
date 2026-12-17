import { useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";

import { space, usePalette } from "@/theme";

import { SpotArt, type Spot } from "./art";
import { Pip, type PipPose } from "./pip";
import { Icon } from "./ui";

/** Pip and two plush satellites share a sky with the title. Only the foreground moves. */
export function PlanSky({ pose, spot, size, position }: {
  pose: PipPose;
  spot: Spot;
  size: number;
  position: SharedValue<number>;
}) {
  const palette = usePalette();
  const { width } = useWindowDimensions();
  const orbit = Math.min(width * 0.76, size * 2.2, 360);
  const art = useAnimatedStyle(() => {
    const turn = Math.sin(position.get() * Math.PI * 2);
    return { transform: [{ translateX: -turn * 12 }, { rotate: `${-turn * 5}deg` }] };
  });
  const satellites = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-12 - 16 * Math.sin(position.get() * Math.PI * 2)}deg` }],
  }));

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: size, marginHorizontal: -space.md, alignItems: "center", justifyContent: "center" }}
    >
      {/* The horizon dips behind the top of the ticket. */}
      <View style={{
        position: "absolute", bottom: -64, backgroundColor: palette.sky,
        width: width * 1.7, height: width * 1.7, borderRadius: width,
      }} />
      <View style={{
        position: "absolute", width: orbit * 1.18, height: size * 0.62, borderRadius: orbit,
        transform: [{ rotate: "-12deg" }], borderWidth: 1.5, borderColor: palette.text, opacity: 0.1,
      }} />
      <View style={{ position: "absolute", top: "12%", left: "17%" }}>
        <Icon name="star.fill" size={12} color={palette.butter} fallback="★" />
      </View>
      <View style={{ position: "absolute", bottom: "17%", right: "16%" }}>
        <Icon name="star.fill" size={16} color={palette.butter} fallback="★" />
      </View>
      <Animated.View style={[{
        position: "absolute", width: orbit, height: size * 0.52, borderRadius: orbit,
        borderWidth: 2, borderColor: "rgba(255,255,255,0.58)",
        flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      }, satellites]}>
        <View style={{ marginLeft: -size * 0.09 }}>
          <SpotArt spot="distance" size={size * 0.38} />
        </View>
        <View style={{ marginRight: -size * 0.09, transform: [{ rotate: "25deg" }] }}>
          <SpotArt spot={spot} size={size * 0.36} />
        </View>
      </Animated.View>
      <Animated.View style={[{ top: space.xs }, art]}>
        <Pip pose={pose} size={size} />
      </Animated.View>
    </View>
  );
}
