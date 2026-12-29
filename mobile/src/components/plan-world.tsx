import type { PlanSummary } from "@tableus/api-client";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, Text, useColorScheme, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing, interpolate, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { nextStop, resist, restingPlace, STEP } from "@/lib/plans";
import { space, textScale, usePalette } from "@/theme";

import { SpotArt } from "./art";
import { Pip, type PipPose } from "./pip";
import { PageTitle } from "./tab-list";
import { Pill, useLargeText } from "./ui";

const PLANET = require("../../assets/art/planet.webp");
const CLOUDS = [require("../../assets/art/cloud-left.webp"), require("../../assets/art/cloud-right.webp")];
/** The planet's share of its image; the rest is room for bushes (scripts/planet_art.py). */
const DISC = 0.875;
const GAP = 10;
const SETTLE = { duration: 400, dampingRatio: 0.8 } as const;

/**
 * The Plans page's little world. Every dinner in play stands on the planet with its ticket,
 * and a swipe turns the planet to the next one while Pip looks on from the sky.
 * With no dinner in play, Pip stands on the planet and `children` is the one ticket.
 */
export function PlanWorld({ note, plans, renderTicket, onOpen, pose, awake, minHeight, bottom, children }: {
  note?: string;
  plans: PlanSummary[];
  renderTicket: (plan: PlanSummary, move: (by: number) => void) => ReactNode;
  onOpen: (plan: PlanSummary) => void;
  pose: PipPose;
  awake: boolean;
  minHeight?: number;
  bottom: number;
  children?: ReactNode;
}) {
  const palette = usePalette();
  const dark = useColorScheme() === "dark";
  const large = useLargeText();
  const reduced = useReducedMotion();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const count = plans.length;
  const figure = large ? 96 : 124;
  const radius = Math.min(width * 0.68, 340);
  const wheel = 2 * (radius + figure);
  const ticket = Math.min(width - space.lg * 2, 460);
  const page = ticket + GAP;

  const [index, setIndex] = useState(0);
  const position = useSharedValue(0);
  const target = useSharedValue(0);
  const grabbed = useSharedValue(0);
  const byHand = useSharedValue(false);
  const roll = useSharedValue(reduced ? 0 : -54);
  useEffect(() => {
    roll.set(withTiming(0, { duration: 700, easing: Easing.bezier(0.23, 1, 0.32, 1) }));
  }, [roll]);

  const ids = plans.map((plan) => plan.id).join();
  const seen = useRef<string[]>([]);
  useEffect(() => {
    const after = ids ? ids.split(",") : [];
    const { from, to } = restingPlace(seen.current, after, target.get());
    const settled = seen.current.join() === ids;
    seen.current = after;
    if (settled) return;
    byHand.set(false);
    position.set(from);
    target.set(to);
    if (to !== from) position.set(withSpring(to, SETTLE));
  }, [ids, byHand, position, target]);

  function arrive(next: number, touched: boolean) {
    setIndex(next);
    if (touched) void Haptics.selectionAsync();
  }
  useAnimatedReaction(
    () => Math.max(0, Math.min(count - 1, Math.round(position.get()))),
    (next, previous) => {
      if (previous !== null && next !== previous) scheduleOnRN(arrive, next, byHand.get());
    },
  );

  function turnTo(next: number) {
    const stop = Math.max(0, Math.min(count - 1, next));
    byHand.set(true);
    target.set(stop);
    position.set(withSpring(stop, SETTLE));
  }

  const pan = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-12, 12])
    .onStart(() => {
      byHand.set(true);
      grabbed.set(position.get());
    })
    .onUpdate((event) => {
      position.set(resist(grabbed.get() - event.translationX / page, count));
    })
    .onFinalize((event, success) => {
      if (!success) return;
      const velocity = -event.velocityX / page;
      const next = nextStop(target.get(), count, position.get() - target.get(), velocity);
      target.set(next);
      position.set(withSpring(next, { ...SETTLE, velocity }));
    });

  const wheelStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${roll.get() - position.get() * STEP}deg` }] }));
  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -position.get() * page }] }));
  const pipStyle = useAnimatedStyle(() => {
    const sway = Math.sin(position.get() * Math.PI * 2);
    return { transform: [{ translateX: -sway * 14 }, { rotate: `${-sway * 8}deg` }] };
  });
  const current = plans[Math.min(index, count - 1)];

  return (
    <View style={{ backgroundColor: palette.sky, overflow: "hidden", minHeight, paddingTop: top + space.md, paddingBottom: bottom }}>
      {large ? null : <Sky dark={dark} position={position} top={top} />}
      <View style={{ paddingHorizontal: space.md, paddingRight: count && !large ? 128 : space.md, minHeight: 62 }}>
        <PageTitle>Plans</PageTitle>
        {note ? <Text maxFontSizeMultiplier={textScale.label} style={{ fontSize: 15, fontWeight: "600", color: palette.text }}>{note}</Text> : null}
      </View>
      {current && !large ? (
        <Animated.View pointerEvents="none" style={[{ position: "absolute", top: top + space.sm, right: space.sm }, pipStyle]}>
          <Pip pose={current.status === "voting" ? "think" : "wave"} size={116} float={awake} />
        </Animated.View>
      ) : null}

      <GestureDetector gesture={pan}>
        <View collapsable={false}>
          <View style={{ height: figure }} />
          <Animated.View
            pointerEvents="box-none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[{ position: "absolute", top: 0, left: (width - wheel) / 2, width: wheel, height: wheel }, wheelStyle]}
          >
            <Image
              source={PLANET}
              accessible={false}
              pointerEvents="none"
              // At night the sky shows through a little and dims the grass.
              style={{ position: "absolute", inset: (wheel - (radius * 2) / DISC) / 2, opacity: dark ? 0.62 : 1 }}
            />
            {count ? plans.map((plan, at) => Math.abs(at - index) > 3 ? null : (
              <Stop key={plan.id} at={at} position={position} size={figure} wheel={wheel}>
                <Pressable accessible={false} onPress={() => (at === index ? onOpen(plan) : turnTo(at))}>
                  <SpotArt spot={plan.status === "voting" ? "vote" : "wishes"} size={figure} />
                </Pressable>
              </Stop>
            )) : (
              <View pointerEvents="none" style={{ position: "absolute", top: -figure * 0.24, alignSelf: "center" }}>
                <Pip pose={pose} size={figure * 1.36} />
              </View>
            )}
          </Animated.View>

          <View style={{ paddingTop: count ? 40 : 52, paddingHorizontal: (width - ticket) / 2 }}>
            {count ? (
              <Animated.View style={[{ flexDirection: "row", gap: GAP }, rowStyle]}>
                {plans.map((plan, at) => (
                  <Page key={plan.id} at={at} position={position} width={ticket} current={at === index}>
                    {renderTicket(plan, (by) => turnTo(at + by))}
                  </Page>
                ))}
              </Animated.View>
            ) : children}
          </View>
          <View style={{ paddingVertical: space.sm + space.xs, alignItems: "center" }}
            accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {count > 1 ? (
              <View><Pill tone="onArt" label={`${Math.min(index, count - 1) + 1} of ${count}`} /></View>
            ) : null}
          </View>
        </View>
      </GestureDetector>
    </View>
  );
}

/** A dinner on the rim. It stands tallest when the planet brings it to the top. */
function Stop({ at, position, size, wheel, children }: {
  at: number;
  position: SharedValue<number>;
  size: number;
  wheel: number;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const away = Math.abs(at - position.get());
    return {
      // The rim seats ten, so later plans share a spot with earlier ones and only nearby plans show.
      opacity: interpolate(away, [2, 2.6], [1, 0], "clamp"),
      transform: [{ scale: interpolate(away, [0, 1], [1, 0.7], "clamp") }],
    };
  });
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", width: wheel, height: wheel, alignItems: "center", transform: [{ rotate: `${at * STEP}deg` }] }}>
      <Animated.View style={[{ width: size, height: size, marginTop: size * 0.07, transformOrigin: "bottom" }, style]}>
        <View pointerEvents="none" style={{
          position: "absolute", bottom: -size * 0.24, alignSelf: "center", width: size * 0.56, height: size * 0.56,
          borderRadius: size, backgroundColor: "rgba(23, 48, 31, 0.24)", transform: [{ scaleY: 0.16 }],
        }} />
        {children}
      </Animated.View>
    </View>
  );
}

/** Tickets lean away with the curve of the planet. Only the one in front is read aloud. */
function Page({ at, position, width, current, children }: {
  at: number;
  position: SharedValue<number>;
  width: number;
  current: boolean;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const away = at - position.get();
    return { transform: [{ translateY: Math.min(Math.abs(away), 2) * 18 }, { rotate: `${interpolate(away, [-1, 1], [-4, 4], "clamp")}deg` }] };
  });
  return (
    <Animated.View
      style={[{ width }, style]}
      accessibilityElementsHidden={!current}
      importantForAccessibility={current ? "auto" : "no-hide-descendants"}
    >
      {children}
    </Animated.View>
  );
}

const STARS = [[8, 92, 3], [19, 26, 2], [31, 118, 2], [44, 40, 3], [53, 96, 2], [61, 14, 2], [90, 150, 3], [71, 138, 2], [95, 20, 2], [13, 158, 2]];

/** Clouds by day and stars by night. They drift slower than the planet. */
function Sky({ dark, position, top }: { dark: boolean; position: SharedValue<number>; top: number }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: -resist(position.get(), 3) * 12 }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", top, left: 0, right: 0, height: 220 }, style]}>
      {dark ? STARS.map(([left, y, size]) => (
        <View key={left} style={{ position: "absolute", left: `${left}%`, top: y, width: size, height: size, borderRadius: size, backgroundColor: "#FFF5D1", opacity: 0.8 }} />
      )) : (
        <>
          <Image source={CLOUDS[0]} accessible={false} style={{ position: "absolute", left: "5%", top: 104, width: 74, height: 47 }} />
          <Image source={CLOUDS[1]} accessible={false} style={{ position: "absolute", left: "76%", top: 122, width: 66, height: 40 }} />
        </>
      )}
    </Animated.View>
  );
}
