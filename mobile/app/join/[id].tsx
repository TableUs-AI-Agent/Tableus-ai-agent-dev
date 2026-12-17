import { ApiError } from "@tableus/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Redirect, useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { Pip } from "@/components/pip";
import { Body, Button, Centered, ErrorText, Screen, Title } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { pendingJoin } from "@/lib/links";
import { useKeys, useMe, useSession } from "@/lib/session";
import { space, usePalette } from "@/theme";

/** The private token stays in storage while sign-in and profile setup replace each other. */
export default function Join() {
  const keys = useKeys();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const palette = usePalette();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const me = useMe();
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [invite] = useState(() => pendingJoin.peek());
  const valid = invite?.planId === id;
  const profileId = me.data?.id;

  // Back during a retry abandons this invite instead of immediately pushing it again.
  // Redirects to sign-in or setup must leave it intact.
  const joining = valid && session.status === "signed-in" && me.data !== null;
  useEffect(() => {
    if (!joining) return;
    return navigation.addListener("beforeRemove", () => { pendingJoin.clear(invite); });
  }, [joining, navigation, invite]);

  useEffect(() => {
    if (!valid || !profileId) return;
    let cancelled = false;
    api.joinPlan(id, invite.token)
      .then((plan) => {
        if (cancelled || pendingJoin.peek() !== invite) return;
        pendingJoin.clear(invite);
        queryClient.setQueryData(keys.plan(id), plan);
        queryClient.invalidateQueries({ queryKey: keys.plans });
        queryClient.invalidateQueries({ queryKey: keys.crews });
        queryClient.invalidateQueries({ queryKey: keys.stats });
        queryClient.invalidateQueries({ queryKey: keys.places });
        router.replace(`/plan/${id}`);
      })
      .catch((failure) => {
        if (cancelled) return;
        const status = failure instanceof ApiError ? failure.status : 0;
        const retryable = status === 0 || status === 429 || status >= 500;
        if (!retryable) pendingJoin.clear(invite);
        setError({ message: errorMessage(failure), retryable });
      });
    return () => { cancelled = true; };
  }, [valid, invite, profileId, id, router, queryClient, keys, attempt]);

  if (valid && session.status !== "signed-in") return <Redirect href="/sign-in" />;
  if (valid && me.data === null) return <Redirect href="/welcome" />;

  const profileFailed = !profileId && me.isError;
  if (!valid || error || profileFailed) {
    const retry = valid && (profileFailed || error?.retryable);
    const signedIn = session.status === "signed-in";
    return (
      <Screen>
        <View style={{ alignItems: "center", gap: space.md }}>
          <Pip pose="sleepy" size={128} />
          <Title size={36}>{retry ? "Couldn’t join yet" : "This link didn’t work"}</Title>
          <ErrorText>{profileFailed ? errorMessage(me.error) : error?.message ?? "The invite link is incomplete. Ask whoever sent it for the full link."}</ErrorText>
        </View>
        {retry ? (
          <Button label="Try again" icon="arrow.clockwise" onPress={() => {
            if (profileFailed) me.refetch();
            else { setError(null); setAttempt((value) => value + 1); }
          }} />
        ) : (
          <Button kind="secondary" icon="arrow.right" label={signedIn ? "Continue" : "Go to sign in"} onPress={() => router.dismissTo(signedIn ? me.data === null ? "/welcome" : "/" : "/sign-in")} />
        )}
      </Screen>
    );
  }
  return <Centered><ActivityIndicator color={palette.text} /><Body muted>Joining the plan…</Body></Centered>;
}
