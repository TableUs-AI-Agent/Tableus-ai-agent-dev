import { Image } from "expo-image";
import { useNavigation, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { Easing, FadeIn, Keyframe, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Pip } from "@/components/pip";
import { Body, Button, Footnote, Icon, Title, useLargeText } from "@/components/ui";
import { pendingJoin } from "@/lib/links";
import { usePendingJoin } from "@/lib/session";
import { elevation, radius, space, textScale, usePalette } from "@/theme";

const HERO = require("../assets/art/hero-table.webp");
const WEB = process.env.EXPO_PUBLIC_WEB_URL ?? "https://table-us.com";

// The same 1290 × 860 illustration supplies the faces, cropped in source coordinates.
const WISHES = [
  { x: 809, y: 428, text: "Spicy, under $30." },
  { x: 321, y: 449, text: "I'm vegetarian." },
  { x: 1015, y: 492, text: "Somewhere we can hear each other." },
];
const easeOut = Easing.bezier(0.23, 1, 0.32, 1);
const wishesIn = WISHES.map((_, index) => FadeIn.delay(index * 60).duration(180).easing(easeOut));
const matchIn = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.97 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: easeOut },
}).delay(180).duration(220);

export default function SignIn() {
  const palette = usePalette();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const large = useLargeText();
  const compact = height < 740;
  const short = height < 620;
  const invite = usePendingJoin();
  const [resume, setResume] = useState(!!invite?.signIn);
  const navigation = useNavigation();
  useEffect(() => {
    if (!resume) return;
    const unsubscribe = navigation.addListener("blur", () => setResume(false));
    router.navigate("/sign-in-email");
    return unsubscribe;
  }, [resume, navigation, router]);
  // Restore the code form without replaying the invitation as the app opens.
  if (resume) return null;

  const start = (
    <View style={{ gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: insets.bottom + space.sm }}>
      <Button label="Continue with email" icon="envelope.fill" onPress={() => {
        if (invite && !invite.signIn) pendingJoin.start(invite);
        router.push("/sign-in-email");
      }} />
      <Footnote style={{ textAlign: "center" }}>
        New here? The same code signs you up. By continuing you agree to the{" "}
        <Text accessibilityRole="link" style={{ textDecorationLine: "underline" }} onPress={() => Linking.openURL(`${WEB}/terms`)}>Terms</Text>
        {" "}and{" "}
        <Text accessibilityRole="link" style={{ textDecorationLine: "underline" }} onPress={() => Linking.openURL(`${WEB}/privacy`)}>Privacy Policy</Text>.
      </Footnote>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScrollView contentInsetAdjustmentBehavior="never" contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ paddingTop: insets.top, backgroundColor: invite ? palette.sky : palette.heroSky, alignItems: "center" }}>
          {invite ? (
            <>
              <Pressable accessibilityRole="button" onPress={() => pendingJoin.clear(invite)}
                style={({ pressed }) => ({ alignSelf: "flex-end", justifyContent: "center", minHeight: 44, paddingHorizontal: space.md, opacity: pressed ? 0.5 : 1 })}>
                <Text maxFontSizeMultiplier={textScale.label} style={{ color: palette.text, fontSize: 15 }}>Skip invite</Text>
              </Pressable>
              <Pip pose="invite" size={Math.min(220, height * 0.31)} />
            </>
          ) : (
            <Image source={HERO} contentFit="cover" contentPosition={short ? { top: "32%" } : "center"} style={{ width, height: Math.min(width / 1.5, height * (short ? 0.25 : 0.31)) }} accessibilityIgnoresInvertColors accessible={false} />
          )}
        </View>
        <View style={{
          flexGrow: 1, justifyContent: "center", gap: compact ? space.sm + space.xs : space.md,
          paddingHorizontal: compact ? space.md : space.lg, paddingVertical: compact ? space.sm : space.md,
        }}>
          <Title size={width < 360 ? 40 : compact ? 44 : 48}>{invite ? "You're invited" : "Dinner, decided."}</Title>
          {invite ? (
            <Body muted>Join your friends to help pick where to eat.</Body>
          ) : <DinnerExample compact={compact} />}
        </View>
        {large ? start : null}
      </ScrollView>
      <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: insets.top, backgroundColor: invite ? palette.sky : palette.heroSky }} />
      {large ? null : start}
    </View>
  );
}

function DinnerExample({ compact }: { compact: boolean }) {
  const palette = usePalette();
  const reduced = useReducedMotion();
  const large = useLargeText();
  const { width } = useWindowDimensions();
  const size = width < 360 ? 28 : compact ? 32 : 40;
  const scale = size / 265;
  return (
    <>
      <View style={{ gap: space.sm }}>
        {WISHES.map(({ x, y, text }, index) => (
          <Animated.View key={text} entering={reduced ? undefined : wishesIn[index]} style={{ flexDirection: "row", alignItems: "center", gap: space.sm + space.xs }}>
            {large ? null : (
              <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", backgroundColor: palette.sky }}>
                <Image source={HERO} accessible={false} style={{ width: 1290 * scale, height: 860 * scale, left: size / 2 - x * scale, top: size / 2 - y * scale }} />
              </View>
            )}
            <Body style={{ flex: 1, fontSize: width < 360 ? 14 : compact ? 15 : 16 }}>{text}</Body>
          </Animated.View>
        ))}
      </View>
      <Animated.View entering={reduced ? undefined : matchIn} style={{
        flexDirection: "row", alignItems: "flex-start", gap: space.sm + space.xs, padding: compact ? 12 : space.md,
        borderRadius: radius.card, borderCurve: "continuous", backgroundColor: palette.surface, boxShadow: elevation.card,
      }}>
        <View style={{ backgroundColor: palette.onButter, width: 28, height: 28, borderRadius: radius.pill, justifyContent: "center", alignItems: "center" }}>
          <Icon name="star.fill" fallback="★" size={16} color={palette.butter} />
        </View>
        <Body style={{ flex: 1 }}><Text style={{ fontWeight: "700" }}>Top match:</Text> a quiet Thai spot with a full vegetarian menu, $$.</Body>
      </Animated.View>
    </>
  );
}
