import * as Haptics from "expo-haptics";
import { Tabs, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef } from "react";

import { TabBar } from "@/components/tab-bar";
import { pendingJoin } from "@/lib/links";
import { useMe, usePendingJoin } from "@/lib/session";

export default function TabsLayout() {
  const router = useRouter();
  const invite = usePendingJoin();
  const me = useMe();
  const openingPlan = useRef(false);

  function openNew() {
    if (openingPlan.current) return;
    openingPlan.current = true;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push("/new-plan");
  }

  // Protected screens leave the stack after sign-in or setup. Keep a real back
  // destination beneath the join, without painting an empty Plans screen first.
  useFocusEffect(useCallback(() => {
    openingPlan.current = false;
    const waiting = pendingJoin.peek();
    if (waiting) router.push(`/join/${waiting.planId}`);
  }, [router]));

  return (
    <Tabs
      screenOptions={{ headerShown: false, animation: "none" }}
      tabBar={(props) => invite ? null : (
        <TabBar {...props} onCreate={me.data?.can_create_plans ? openNew : undefined} />
      )}
    >
      <Tabs.Screen name="(plans)" options={{ title: "Plans" }} />
      <Tabs.Screen name="places" options={{ title: "Places" }} />
      <Tabs.Screen name="crews" options={{ title: "Crews" }} />
      <Tabs.Screen name="you" options={{ title: "You" }} />
    </Tabs>
  );
}
