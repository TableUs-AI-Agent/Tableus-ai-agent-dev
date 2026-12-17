import type { Crew, ResolvedLocation } from "@tableus/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { Stack, useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Text, useWindowDimensions, View } from "react-native";

import { QueryError } from "@/components/tab-list";
import { Body, Button, CancelButton, Card, Centered, ErrorText, Field, Footer, Footnote, Icon, Screen, useLargeText } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { crewKey, useCrews } from "@/lib/crews";
import { crewNames } from "@/lib/format";
import { useKeys, useMe } from "@/lib/session";
import { space, usePalette } from "@/theme";

const ART = require("../assets/art/spot-distance.webp");
const GOOGLE_MAPS = require("../assets/google-maps-attribution.svg");

export default function NewPlan() {
  const router = useRouter();
  const { crew } = useLocalSearchParams<{ crew?: string }>();
  const me = useMe();
  const { query, crews } = useCrews(!!crew);
  const members = crew ? crews?.find((item) => crewKey(item) === crew)?.members : undefined;

  function content() {
    if (me.isError) return <Screen><QueryError error={me.error} retry={() => me.refetch()} /></Screen>;
    if (!me.data?.can_create_plans) return <Screen><Body muted>Open an invite link from a friend to join a plan.</Body></Screen>;
    if (crew && query.isPending) return <Centered><ActivityIndicator /></Centered>;
    if (crew && query.isError) return <Screen><QueryError error={query.error} retry={() => query.refetch()} /></Screen>;
    if (crew && !members) return <Screen><Body muted>This crew is no longer available.</Body></Screen>;
    return <PlanForm members={members} />;
  }

  return (
    <>
      <Stack.Screen options={{ headerLeft: () => <CancelButton onPress={() => router.back()} /> }} />
      {content()}
    </>
  );
}

function PlanForm({ members }: { members?: Crew["members"] }) {
  const keys = useKeys();
  const palette = usePalette();
  const router = useRouter();
  const navigation = useNavigation();
  const { height } = useWindowDimensions();
  const [sheetHeight, setSheetHeight] = useState(height);
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState<ResolvedLocation | null>(null);
  const large = useLargeText();

  const find = useMutation({ mutationFn: () => api.resolveLocation(query.trim()), onSuccess: setLocation });
  function findPlace() {
    if (find.isPending || query.trim().length < 2) return;
    Keyboard.dismiss();
    find.mutate();
  }
  const create = useMutation({
    mutationFn: (place: ResolvedLocation) => api.createPlan({
      title: title.trim() || "Dinner",
      location_label: place.label,
      location_place_id: place.place_id,
    }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: keys.plans });
      queryClient.invalidateQueries({ queryKey: keys.crews });
      queryClient.invalidateQueries({ queryKey: keys.stats });
      queryClient.setQueryData(keys.plan(created.plan.id), created.plan);
      // The sheet closes and the new plan opens on top of the list. If the sheet
      // was already closed, leave whatever screen is open alone.
      if (!navigation.isFocused()) return;
      router.dismiss();
      router.push(`/plan/${created.plan.id}`);
    },
  });
  const error = find.error ?? create.error;

  return (
    <KeyboardAvoidingView
      behavior={process.env.EXPO_OS === "ios" ? "padding" : undefined}
      // The top of an iOS sheet includes the gap above the modal as well as its header.
      keyboardVerticalOffset={Math.max(0, height - sheetHeight)}
      onLayout={({ nativeEvent }) => setSheetHeight(nativeEvent.layout.height)}
      style={{ flex: 1 }}
    >
      {/* Keep the sheet open while the plan is being made. */}
      <Stack.Screen options={{ gestureEnabled: !create.isPending, headerLeft: create.isPending ? () => null : () => <CancelButton onPress={() => router.back()} /> }} />
      <Screen
        footer={
          <Footer>
            {error ? <ErrorText>{errorMessage(error)}</ErrorText> : null}
            {location ? (
              <Button label="Start plan" icon="arrow.right" busy={create.isPending} onPress={() => create.mutate(location)} />
            ) : (
              <Button label="Find this place" icon="magnifyingglass" busy={find.isPending} disabled={query.trim().length < 2} onPress={findPlace} />
            )}
          </Footer>
        }
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          {/* Decoration; at large text sizes the words need the whole width. */}
          {large ? null : (
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: palette.sky, alignItems: "center", justifyContent: "center" }}>
              <Image source={ART} style={{ width: 46, height: 46 }} contentFit="contain" accessible={false} />
            </View>
          )}
          <Body muted style={{ flex: 1 }}>{members
            ? `${crewNames(members.map((person) => person.display_name))} can join with the invite link you'll share next.`
            : "Name the occasion and the area. You’ll share the link next."}</Body>
        </View>
        <Field label="What’s the occasion?" icon="fork.knife" placeholder="Friday dinner" maxLength={120} onChangeText={setTitle} />
        {location ? (
          <View style={{ gap: space.sm }}>
            <Text style={{ fontSize: 15, fontWeight: "600", color: palette.text }}>Where should we look?</Text>
            <Card>
              <View style={{ flexDirection: large ? "column" : "row", alignItems: large ? "flex-start" : "center", gap: space.sm + space.xs }}>
                <Icon name="checkmark.circle.fill" fallback="✓" size={22} color={palette.success} />
                <Text style={{ flex: large ? undefined : 1, fontSize: 17, fontWeight: "600", color: palette.text }}>{location.label}</Text>
                <Button kind="quiet" size="small" label="Change" onPress={() => setLocation(null)} />
              </View>
              {location.data_provider === "google_maps" ? (
                <Image source={GOOGLE_MAPS} style={{ width: 82, height: 15 }} contentFit="contain" accessibilityLabel="Google Maps" />
              ) : null}
            </Card>
          </View>
        ) : (
          <Field
            label="Where should we look?"
            icon="mappin.and.ellipse"
            placeholder="Neighborhood, city or ZIP code"
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
            onSubmitEditing={findPlace}
          />
        )}
        <Footnote>Picks come from real restaurants near this area.</Footnote>
      </Screen>
    </KeyboardAvoidingView>
  );
}
