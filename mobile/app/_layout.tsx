import { DarkerGrotesque_800ExtraBold, useFonts } from "@expo-google-fonts/darker-grotesque";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { SplashScreen, Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { iconFonts } from "@/components/icon";
import { pendingJoin } from "@/lib/links";
import { enableNotifications, notificationPlanId } from "@/lib/notifications";
import { SessionProvider, useMe, usePendingJoin, useSession } from "@/lib/session";
import { storage } from "@/lib/storage";
import { usePalette } from "@/theme";

SplashScreen.preventAutoHideAsync();

export const unstable_settings = { initialRouteName: "(tabs)" };

export default function RootLayout() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <Navigator />
        </GestureHandlerRootView>
      </SessionProvider>
    </QueryClientProvider>
  );
}

function Navigator() {
  const palette = usePalette();
  const [fontsLoaded] = useFonts({ DarkerGrotesque_800ExtraBold, ...iconFonts });
  const { session } = useSession();
  const me = useMe();
  const invite = usePendingJoin();
  const [linksReady, setLinksReady] = useState(false);
  useEffect(() => {
    pendingJoin.restore(storage).then(() => setLinksReady(true));
  }, []);
  useEffect(() => {
    if (!invite) return;
    const timer = setTimeout(pendingJoin.expire, Math.max(0, pendingJoin.expiresAt(invite) - Date.now()));
    return () => clearTimeout(timer);
  }, [invite]);

  const signedIn = session.status === "signed-in";
  // A failed profile read keeps the person inside so the screens can offer a retry.
  const resolved = linksReady && session.status !== "loading" && (!signedIn || me.isFetched || me.isError);
  // isFetched holds through a retry, which isError doesn't: losing every signed-in screen would land on Join.
  const ready = signedIn && me.isFetched && me.data !== null;
  const needsProfile = signedIn && me.data === null;

  useEffect(() => {
    if (fontsLoaded && resolved) SplashScreen.hideAsync();
  }, [fontsLoaded, resolved]);
  usePlanNotifications(resolved && ready && session.status === "signed-in" ? session.subject : null);
  if (!fontsLoaded || !resolved) return null;

  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerTintColor: palette.text,
          headerStyle: { backgroundColor: palette.background },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: "minimal",
          contentStyle: { backgroundColor: palette.background },
        }}
      >
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
          <Stack.Screen name="sign-in-email" options={{ title: "" }} />
        </Stack.Protected>
        <Stack.Protected guard={needsProfile}>
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={ready}>
          <Stack.Screen name="(tabs)" options={{ title: "Home", headerShown: false }} />
          <Stack.Screen name="crew" options={{ title: "Crew" }} />
          <Stack.Screen name="plan/[id]" options={{ title: "" }} />
          <Stack.Screen name="new-plan" options={{ presentation: "modal", title: "Start a plan" }} />
          <Stack.Screen name="wishes/[id]" options={{ presentation: "modal", title: "" }} />
        </Stack.Protected>
        <Stack.Screen name="join/[id]" options={{ title: "Join plan" }} />
      </Stack>
    </>
  );
}

/**
 * Keeps this phone's notifications pointed at the signed-in person, opens the
 * plan a tapped notification is about, and refreshes plans when one arrives.
 */
function usePlanNotifications(subject: string | null) {
  const router = useRouter();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!subject || Platform.OS === "web") return;
    enableNotifications(subject, false);
    const open = (response: Notifications.NotificationResponse | null) => {
      const planId = notificationPlanId(response);
      if (!planId) return;
      Notifications.clearLastNotificationResponse();
      router.push(`/plan/${planId}`);
    };
    // A tap that launched the app arrives before anyone is signed in.
    if (!pendingJoin.peek()) open(Notifications.getLastNotificationResponse());
    const tapped = Notifications.addNotificationResponseReceivedListener(open);
    const received = Notifications.addNotificationReceivedListener(() => {
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      queryClient.invalidateQueries({ queryKey: ["plan"] });
      queryClient.invalidateQueries({ queryKey: ["places"] });
      queryClient.invalidateQueries({ queryKey: ["crews"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
    });
    return () => {
      tapped.remove();
      received.remove();
    };
  }, [subject, router, queryClient]);
}
