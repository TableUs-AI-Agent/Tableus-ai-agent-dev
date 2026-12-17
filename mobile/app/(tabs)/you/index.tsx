import type { Me, MyStats } from "@tableus/api-client";
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, Linking, RefreshControl, ScrollView, Text, View } from "react-native";

import { QueryError, PageTitle, StatusScrim, useTabScroll } from "@/components/tab-list";
import { TasteField } from "@/components/taste-field";
import { Avatar, Button, Card, ErrorText, Field, ListRow, ListSection, useLargeText } from "@/components/ui";
import { askAiConsent } from "@/lib/ai-consent";
import { api, errorMessage } from "@/lib/api";
import { useKeys, useMe, useSession } from "@/lib/session";
import { space, textScale, tiles, usePalette } from "@/theme";

const WEB = process.env.EXPO_PUBLIC_WEB_URL ?? "https://table-us.com";

export default function You() {
  const me = useMe();
  const palette = usePalette();
  const scroll = useTabScroll<ScrollView>(space.lg);
  const { session } = useSession();
  const keys = useKeys();
  const stats = useQuery({ queryKey: keys.stats, queryFn: api.myStats, subscribed: useIsFocused(), enabled: !!me.data });
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    try {
      if (me.data) await stats.refetch();
      else await me.refetch();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
    <ScrollView
      {...scroll}
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.accent} />}
    >
      <PageTitle>You</PageTitle>
      {me.isError ? <QueryError error={me.error} retry={() => me.refetch()} /> : null}
      {me.isPending ? <ActivityIndicator color={palette.text} /> : null}
      {me.data ? (
        <>
          <View style={{ alignItems: "center", gap: space.sm, paddingTop: space.sm }}>
            <Avatar name={me.data.display_name} size={84} />
            <Text maxFontSizeMultiplier={textScale.display} style={{ fontSize: 24, fontWeight: "700", color: palette.text, textAlign: "center" }}>{me.data.display_name}</Text>
          </View>
          <Stats stats={stats} />
          <Account profile={me.data} />
        </>
      ) : null}
      {session.status === "signed-in" ? <AccountActions subject={session.subject} /> : null}
    </ScrollView>
    <StatusScrim />
    </View>
  );
}

function Stats({ stats }: { stats: UseQueryResult<MyStats> }) {
  const palette = usePalette();
  const large = useLargeText();
  if (stats.isPending) return <ActivityIndicator color={palette.text} />;
  if (stats.isError) return <QueryError error={stats.error} retry={() => stats.refetch()} />;
  const tiles = [
    { label: "Dinners decided", count: stats.data.dinners_decided },
    { label: "Places tried", count: stats.data.places_tried },
    { label: "Crews", count: stats.data.crews },
  ];
  return (
    <View style={{ flexDirection: large ? "column" : "row", gap: space.sm }}>
      {tiles.map(({ label, count }) => (
        <Card key={label} style={{ flex: large ? undefined : 1, paddingHorizontal: space.sm, alignItems: "center", gap: space.xs }}>
          <Text maxFontSizeMultiplier={textScale.display} style={{ color: palette.text, fontSize: 24, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{count.toLocaleString()}</Text>
          <Text style={{ textAlign: "center", color: palette.secondary, fontSize: 14 }}>{label}</Text>
        </Card>
      ))}
    </View>
  );
}

function Account({ profile }: { profile: Me }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(profile.display_name);
  const [taste, setTaste] = useState(profile.taste_profile);

  const save = useMutation({
    mutationFn: () => api.saveMe({ display_name: name.trim(), taste_profile: taste }),
    onSuccess: (saved) => queryClient.setQueryData(["me", saved.id], saved),
  });
  const consent = useMutation({
    mutationFn: async () => api.saveMe({ display_name: profile.display_name, ai_consent: await askAiConsent() }),
    onSuccess: (saved) => queryClient.setQueryData(["me", saved.id], saved),
  });
  const consentLabel = profile.ai_consent ? "Allowed" : profile.ai_consent === false ? "Off" : "Not set";
  const dirty = name.trim() !== profile.display_name || taste !== profile.taste_profile;

  return (
    <>
      <Card>
        <Field label="Your name" icon="person" value={name} maxLength={100} onChangeText={setName} />
        <TasteField value={taste} onChange={setTaste} />
        {save.isError ? <ErrorText>{errorMessage(save.error)}</ErrorText> : null}
        <Button
          label={save.isSuccess && !dirty ? "Saved" : "Save changes"}
          icon={save.isSuccess && !dirty ? "checkmark" : undefined}
          kind={dirty ? "primary" : "secondary"}
          busy={save.isPending}
          disabled={!name.trim() || !dirty || consent.isPending}
          onPress={() => save.mutate()}
        />
      </Card>

      <ListSection footer="When allowed, your wishes and saved tastes go to Google Gemini to suggest restaurants. Your name and email never do.">
        <ListRow icon="sparkles" tint={tiles.radicchio} title="AI suggestions" value={consentLabel} busy={consent.isPending || save.isPending} onPress={() => consent.mutate()} />
      </ListSection>
      {consent.isError ? <ErrorText>{errorMessage(consent.error)}</ErrorText> : null}

      <ListSection title="About">
        <ListRow icon="hand.raised.fill" tint={tiles.sky} title="Privacy" accessory="external" onPress={() => Linking.openURL(`${WEB}/privacy`)} />
        <ListRow icon="doc.text.fill" tint={tiles.slate} title="Terms" accessory="external" onPress={() => Linking.openURL(`${WEB}/terms`)} />
        <ListRow icon="questionmark.circle.fill" tint={tiles.bottle} title="Help and support" accessory="external" onPress={() => Linking.openURL(`${WEB}/support`)} />
      </ListSection>
    </>
  );
}

function AccountActions({ subject }: { subject: string }) {
  const { signOut } = useSession();
  const remove = useMutation({ mutationFn: () => api.deleteAccount(subject), onSuccess: () => signOut() });

  function confirmDelete() {
    Alert.alert(
      "Delete your account?",
      "This removes your profile, wishes and votes. Plans you started with others move to the next person who joined.",
      [{ text: "Cancel", style: "cancel" }, { text: "Delete account", style: "destructive", onPress: () => remove.mutate() }],
    );
  }

  return (
    <>
      <ListSection>
        <ListRow icon="rectangle.portrait.and.arrow.right" tint={tiles.bottle} title="Sign out" accessory="none" onPress={signOut} />
      </ListSection>

      <ListSection footer="Takes effect right away and signs you out.">
        <ListRow icon="trash.fill" tint={tiles.radicchio} title="Delete account" destructive accessory="none" busy={remove.isPending} onPress={confirmDelete} />
      </ListSection>
      {remove.isError ? <ErrorText>{errorMessage(remove.error)}</ErrorText> : null}
    </>
  );
}
