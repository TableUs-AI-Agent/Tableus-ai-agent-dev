import { useFocusEffect, useRouter } from "expo-router";
import { NativeTabs } from "expo-router/unstable-native-tabs";
import { useCallback } from "react";

import { pendingJoin } from "@/lib/links";
import { usePendingJoin } from "@/lib/session";
import { usePalette } from "@/theme";

export default function Tabs() {
  const palette = usePalette();
  const router = useRouter();
  const invite = usePendingJoin();

  // Protected screens leave the stack after sign-in or setup. Keep a real back
  // destination beneath the join, without painting an empty Plans screen first.
  useFocusEffect(useCallback(() => {
    const waiting = pendingJoin.peek();
    if (waiting) router.push(`/join/${waiting.planId}`);
  }, [router]));

  return (
    <NativeTabs tintColor={palette.accent} indicatorColor={palette.accentTint} labelVisibilityMode="labeled" hidden={!!invite}>
      <NativeTabs.Trigger name="(plans)">
        <NativeTabs.Trigger.Icon sf="fork.knife" md="restaurant" />
        <NativeTabs.Trigger.Label>Plans</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="places">
        <NativeTabs.Trigger.Icon sf="mappin.and.ellipse" md="location_on" />
        <NativeTabs.Trigger.Label>Places</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="crews">
        <NativeTabs.Trigger.Icon sf="person.3.fill" md="groups" />
        <NativeTabs.Trigger.Label>Crews</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="you">
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
        <NativeTabs.Trigger.Label>You</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
