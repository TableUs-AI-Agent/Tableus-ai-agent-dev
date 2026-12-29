import type { PlanSummary } from "@tableus/api-client";
import { useQuery } from "@tanstack/react-query";
import { Stack, useIsFocused, useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, useWindowDimensions, View } from "react-native";

import { SpotTile } from "@/components/art";
import type { PipPose } from "@/components/pip";
import { PlanWorld } from "@/components/plan-world";
import { QueryError, StatusScrim, useTabScroll } from "@/components/tab-list";
import { Ticket } from "@/components/ticket";
import { Body, Button, Centered, Footnote, Heading, Icon, Meta, Pill, PressScale, useLargeText } from "@/components/ui";
import { api } from "@/lib/api";
import { since } from "@/lib/format";
import { arrangePlans } from "@/lib/plans";
import { useKeys, useMe, usePendingJoin } from "@/lib/session";
import { elevation, fonts, radius, space, textScale, usePalette } from "@/theme";

const STATUS = {
  collecting: { label: "Collecting wishes", icon: "text.bubble.fill", tone: "accent", spot: "wishes" },
  voting: { label: "Voting", icon: "hand.raised.fill", tone: "butter", spot: "vote" },
  finalized: { label: "Decided", icon: "checkmark.seal.fill", tone: "success", spot: "lock" },
} as const;

export default function Plans() {
  const keys = useKeys();
  const palette = usePalette();
  const router = useRouter();
  const me = useMe();
  const invite = usePendingJoin();
  const focused = useIsFocused();
  const { height } = useWindowDimensions();
  const plans = useQuery({ queryKey: keys.plans, queryFn: api.listPlans, subscribed: focused && !invite });
  const { contentContainerStyle, ...scroll } = useTabScroll<FlatList<PlanSummary>>();
  const [refreshing, setRefreshing] = useState(false);
  if (invite) return (
    <Centered>
      <Stack.Screen options={{ headerShown: false }} />
      <ActivityIndicator color={palette.text} />
    </Centered>
  );

  async function refresh() {
    setRefreshing(true);
    try {
      await plans.refetch();
    } finally {
      setRefreshing(false);
    }
  }

  const open = (plan: PlanSummary) => router.push(`/plan/${plan.id}`);
  const { active, decided } = arrangePlans(plans.data ?? []);
  // One plan in play already has the page to itself.
  const listed = active.length > 1 ? active : [];
  const rows = [...listed, ...decided];
  const error = plans.error ?? me.error;
  const retry = () => Promise.all([plans.error ? plans.refetch() : null, me.error ? me.refetch() : null]);

  let pose: PipPose = "think";
  let ticket: ReactNode = <LoadingTicket />;
  if (error && !active.length) {
    pose = "sleepy";
    ticket = <QueryError error={error} retry={retry} />;
  } else if (plans.data && me.data) {
    const canCreate = me.data.can_create_plans;
    pose = !canCreate ? "invite" : decided.length ? "sleepy" : "empty";
    ticket = <StartTicket canCreate={canCreate} again={decided.length > 0} onStart={() => router.push("/new-plan")} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.sky }}>
      <FlatList
        {...scroll}
        data={rows}
        keyExtractor={(plan) => plan.id}
        style={{ flex: 1, backgroundColor: rows.length ? palette.background : palette.sky }}
        contentContainerStyle={{ paddingBottom: rows.length ? contentContainerStyle.paddingBottom : 0 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.text} />}
        ListHeaderComponent={
          <View>
            {/* Pulling down shows more sky, not the page color. */}
            <View style={{ position: "absolute", bottom: "100%", left: 0, right: 0, height: 1000, backgroundColor: palette.sky }} />
            <PlanWorld
              note={active.length ? `${active.length} ${active.length === 1 ? "dinner" : "dinners"} in play` : undefined}
              plans={active}
              onOpen={open}
              renderTicket={(plan, move) => <PlanTicket plan={plan} onOpen={() => open(plan)} onMove={move} />}
              pose={pose}
              awake={focused}
              minHeight={rows.length ? undefined : height}
              bottom={rows.length ? radius.card : contentContainerStyle.paddingBottom}
            >
              {ticket}
            </PlanWorld>
            {rows.length ? (
              // The list is a sheet of the page color pulled up over the planet.
              <View style={{
                height: radius.card, marginTop: -radius.card, backgroundColor: palette.background,
                borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, borderCurve: "continuous",
              }} />
            ) : null}
            {error && active.length ? (
              <View style={{ paddingHorizontal: space.md, paddingBottom: space.md, backgroundColor: rows.length ? palette.background : palette.sky }}>
                <QueryError error={error} retry={retry} />
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item, index }) => (
          <View style={{ paddingHorizontal: space.md, paddingBottom: space.sm + space.xs, gap: space.sm + space.xs }}>
            {index === 0 && listed.length ? <Heading>In play</Heading> : null}
            {index === listed.length ? (
              <View style={{ paddingTop: listed.length ? space.md : 0 }}><Heading>Decided</Heading></View>
            ) : null}
            <PlanRow plan={item} onOpen={() => open(item)} />
          </View>
        )}
      />
      <StatusScrim color={palette.sky} />
    </View>
  );
}

function PlanTicket({ plan, onOpen, onMove }: { plan: PlanSummary; onOpen: () => void; onMove: (by: number) => void }) {
  const palette = usePalette();
  const status = STATUS[plan.status];
  const next = plan.status === "voting" ? "See the picks" : plan.participant_count === 1 ? "Invite friends, or get picks" : "Open the plan";
  const people = `${plan.participant_count} ${plan.participant_count === 1 ? "person" : "people"}`;
  return (
    <PressScale
      haptic={false}
      accessibilityLabel={`${plan.title}, ${status.label}, ${people}, ${plan.location_label}, ${next}`}
      accessibilityActions={[{ name: "next", label: "Next dinner" }, { name: "previous", label: "Previous dinner" }]}
      onAccessibilityAction={(name) => onMove(name === "next" ? 1 : -1)}
      onPress={onOpen}
      fill
    >
      <Ticket stub={
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <Text maxFontSizeMultiplier={textScale.label} style={{ flex: 1, fontSize: 17, fontWeight: "700", color: palette.accent }}>{next}</Text>
          <View style={{ width: 36, height: 36, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: palette.accent }}>
            <Icon name="arrow.right" fallback="→" size={16} color={palette.onAccent} weight="bold" />
          </View>
        </View>
      }>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <Pill tone={status.tone} icon={status.icon} label={status.label} />
          {plan.viewer_is_organizer ? <Pill icon="crown.fill" label="Organizer" /> : null}
        </View>
        <Text numberOfLines={2} maxFontSizeMultiplier={textScale.display} style={{ fontFamily: fonts.display, fontSize: 32, lineHeight: 31, color: palette.text }}>{plan.title}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.md, rowGap: space.xs }}>
          <Meta icon="mappin.and.ellipse" label={plan.location_label} />
          <Meta icon="person.2.fill" label={String(plan.participant_count)} />
          <Meta icon="clock" label={since(plan.updated_at)} />
        </View>
      </Ticket>
    </PressScale>
  );
}

/** Nothing is in play: how to get the first dinner, or the next one, onto the planet. */
function StartTicket({ canCreate, again, onStart }: { canCreate: boolean; again: boolean; onStart: () => void }) {
  const palette = usePalette();
  const title = !canCreate ? "Got an invite?" : again ? "Ready for the next one?" : "Who's coming to dinner?";
  return (
    <Ticket stub={canCreate
      ? <Button label="Start a plan" icon="plus" onPress={onStart} />
      : <Footnote>Your dinners will stand on this planet.</Footnote>}
    >
      <Text accessibilityRole="header" maxFontSizeMultiplier={textScale.display} style={{ fontFamily: fonts.display, fontSize: 32, lineHeight: 31, color: palette.text }}>{title}</Text>
      <Body muted>{!canCreate
        ? "Open the link your friend sent you to join their plan."
        : again ? "Pip is napping until you start another plan."
          : "Pick a neighborhood and get four places that fit. Invite friends by link so Pip plans for everyone."}</Body>
      {canCreate && !again ? <Footnote>Got an invite? Open the link your friend sent you.</Footnote> : null}
    </Ticket>
  );
}

function LoadingTicket() {
  const palette = usePalette();
  const bar = { borderRadius: radius.pill, backgroundColor: palette.fill };
  return (
    <View accessible accessibilityLabel="Loading plans">
      <Ticket stub={<View style={{ height: 36, justifyContent: "center" }}><View style={[bar, { width: "45%", height: 16 }]} /></View>}>
        <View style={[bar, { width: "40%", height: 24 }]} />
        <View style={[bar, { width: "75%", height: 26 }]} />
        <View style={[bar, { width: "60%", height: 14 }]} />
      </Ticket>
    </View>
  );
}

function PlanRow({ plan, onOpen }: { plan: PlanSummary; onOpen: () => void }) {
  const palette = usePalette();
  const large = useLargeText();
  const status = STATUS[plan.status];
  const decided = plan.status === "finalized";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${plan.title}, ${status.label}, ${plan.location_label}${decided ? ". See the chosen place" : ""}`}
      onPress={onOpen}
    >
      {({ pressed }) => (
        <View style={{
          flexDirection: "row", gap: space.sm + space.xs, alignItems: "center", padding: space.sm + space.xs,
          borderRadius: radius.card, borderCurve: "continuous", boxShadow: elevation.card,
          backgroundColor: pressed ? palette.fill : palette.surface,
        }}>
          {large ? null : <SpotTile spot={status.spot} size={56} />}
          <View style={{ flex: 1, gap: space.xs }}>
            <Text numberOfLines={large ? undefined : 2} style={{ fontSize: 17, fontWeight: "700", color: palette.text }}>{plan.title}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space.md, rowGap: space.xs }}>
              {decided ? null : <Meta icon={status.icon} label={status.label} />}
              <Meta icon="mappin.and.ellipse" label={plan.location_label} />
            </View>
          </View>
          <Icon name="chevron.right" fallback="›" size={13} color={palette.secondary} weight="semibold" />
        </View>
      )}
    </Pressable>
  );
}
