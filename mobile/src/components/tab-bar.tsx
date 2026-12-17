import * as Haptics from "expo-haptics";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import type { SFSymbol } from "expo-symbols";
import { Platform, Pressable, StyleSheet, Text, useColorScheme, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { elevation, radius, space, usePalette } from "@/theme";

import { Icon, useLargeText } from "./ui";

const ICONS: Record<string, SFSymbol> = {
  "(plans)": "fork.knife",
  places: "mappin.and.ellipse",
  crews: "person.3.fill",
  you: "person.crop.circle",
};

const HEIGHT = 64;

function barBottom(inset: number) {
  return Math.max(space.md, inset + space.xs);
}

/** On iOS the automatic scroll inset already accounts for the home indicator. */
export function useTabBarPadding() {
  const { bottom } = useSafeAreaInsets();
  return HEIGHT + barBottom(bottom) + space.md - (Platform.OS === "ios" ? bottom : 0);
}

export function TabBar({ state, navigation, descriptors, insets, onCreate }: BottomTabBarProps & { onCreate?: () => void }) {
  const palette = usePalette();
  const dark = useColorScheme() === "dark";
  const large = useLargeText();
  // The deeper Radicchio shade keeps small accent labels legible in dark mode.
  const selectedFill = dark ? palette.onAccent : palette.accentTint;

  const tabs = state.routes.map((route, index) => {
    const selected = index === state.index;
    const color = selected ? palette.accent : palette.secondary;
    const label = descriptors[route.key].options.title ?? route.name;

    function select() {
      // The focused stack and its root scroller also listen for reselects.
      const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
      if (selected || event.defaultPrevented) return;
      void Haptics.selectionAsync();
      navigation.navigate(route.name, route.params);
    }

    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        onPress={select}
        onLongPress={() => navigation.emit({ type: "tabLongPress", target: route.key })}
        style={({ pressed }) => [
          styles.slot,
          selected && { backgroundColor: selectedFill },
          pressed && styles.pressed,
        ]}
      >
        <Icon name={ICONS[route.name]} fallback="" size={large ? 26 : 22} weight={selected ? "semibold" : "regular"} color={color} />
        {large ? null : <Text numberOfLines={1} style={[styles.label, { color }]}>{label}</Text>}
      </Pressable>
    );
  });

  return (
    <View style={[styles.bar, {
      left: insets.left + space.md,
      right: insets.right + space.md,
      bottom: barBottom(insets.bottom),
      backgroundColor: palette.surface,
      borderColor: palette.border,
      borderWidth: dark ? StyleSheet.hairlineWidth : 0,
    }]}>
      {tabs.slice(0, 2)}
      {onCreate ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start a plan"
          onPress={onCreate}
          style={({ pressed }) => [styles.slot, pressed && styles.pressed]}
        >
          <View style={[styles.create, { backgroundColor: palette.accent }]}>
            <Icon name="plus" fallback="+" size={26} weight="bold" color={palette.onAccent} />
          </View>
        </Pressable>
      ) : null}
      {tabs.slice(2)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute", flexDirection: "row", height: HEIGHT, padding: 6,
    borderRadius: radius.pill, borderCurve: "continuous", boxShadow: elevation.card,
  },
  slot: {
    flex: 1, minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center", gap: 2,
    borderRadius: radius.pill, borderCurve: "continuous",
  },
  label: { fontSize: 11, fontWeight: "600" },
  create: {
    width: 52, height: 40, alignItems: "center", justifyContent: "center",
    borderRadius: radius.input, borderCurve: "continuous",
  },
  pressed: { opacity: 0.65 },
});
