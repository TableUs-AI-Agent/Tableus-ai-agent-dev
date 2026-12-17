import type { PlanSummary } from "@tableus/api-client";
import { useQuery } from "@tanstack/react-query";
import { Stack, useIsFocused, useRouter } from "expo-router";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { SpotArt, SpotTile } from "@/components/art";
import { Pip } from "@/components/pip";
import { QueryError, TabList } from "@/components/tab-list";
import { Body, Button, Card, Centered, Footnote, Heading, Icon, Meta, Pill, PressScale, Title, useLargeText } from "@/components/ui";
import { api } from "@/lib/api";
import { since } from "@/lib/format";
import { useKeys, useMe, usePendingJoin } from "@/lib/session";
import { elevation, fonts, radius, space, textScale, tiles, usePalette } from "@/theme";

const STATUS = {
  collecting: { label: "Collecting wishes", icon: "text.bubble.fill", tone: "accent" },
  voting: { label: "Voting", icon: "hand.raised.fill", tone: "butter" },
  finalized: { label: "Decided", icon: "checkmark.seal.fill", tone: "success" },
} as const;

export default function Plans() {
  const keys = useKeys();
  const palette = usePalette();
  const router = useRouter();
  const me = useMe();
  const invite = usePendingJoin();
  const focused = useIsFocused();
  const plans = useQuery({ queryKey: keys.plans, queryFn: api.listPlans, subscribed: focused && !invite });
  const canCreate = !!me.data?.can_create_plans;
  const start = () => router.push("/new-plan");
  const large = useLargeText();
  if (invite) return (
    <Centered>
      <Stack.Screen options={{ headerShown: false }} />
      <ActivityIndicator color={palette.text} />
    </Centered>
  );

  const list = [...(plans.data ?? [])].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  const active = list.filter((plan) => plan.status !== "finalized");
  const decided = list.filter((plan) => plan.status === "finalized");
  const historyOnly = !active.length && decided.length > 0;
  return (
    <>
      <Stack.Screen options={{
        headerShown: true,
        headerRight: canCreate ? () => (
          <Pressable accessibilityRole="button" accessibilityLabel="Start a plan" onPress={start}
            style={({ pressed }) => ({ width: 44, height: 44, justifyContent: "center", alignItems: "center", opacity: pressed ? 0.5 : 1 })}>
            <Icon name="plus" fallback="+" size={24} color={palette.accent} weight="semibold" />
          </Pressable>
        ) : undefined,
      }} />
      <TabList
        query={plans}
        header={me.isError ? <QueryError error={me.error} retry={() => me.refetch()} /> : historyOnly && me.data ? (
          <Card style={{ flexDirection: large ? "column" : "row", alignItems: large ? "stretch" : "center" }}>
            {large ? null : <SpotTile spot={canCreate ? "wishes" : "invite"} size={64} />}
            <View style={{ flex: large ? undefined : 1, gap: space.sm }}>
              {canCreate ? (
                <>
                  <Body style={{ fontWeight: "600" }}>Ready for the next one?</Body>
                  <Button size="small" label="Start a plan" icon="plus" onPress={start} />
                </>
              ) : <Body muted>Got an invite? Open the link your friend sent you.</Body>}
            </View>
          </Card>
        ) : null}
        empty={me.data ? <Empty canCreate={canCreate} onStart={start} /> : <View />}
        loading={<SkeletonCard />}
        data={[...active, ...decided]}
        keyExtractor={(plan) => plan.id}
        renderItem={({ item, index }) => item.status !== "finalized" ? <PlanCard plan={item} /> : (
          <View style={{ gap: space.sm + space.xs }}>
            {index === active.length ? <Heading>Decided</Heading> : null}
            <PlanRow plan={item} />
          </View>
        )}
      />
    </>
  );
}

// The chip on the art is white in both themes, so its icon takes the fixed tile colors.
const STATUS_INK = { accent: tiles.radicchio, butter: tiles.butter, success: tiles.bottle } as const;

/**
 * A plan still in play gets a poster card, the way invite apps lead with the picture:
 * the plush art for its stage on the table's sky, the stage as a chip on the art,
 * then the title in the display face and the facts on one icon row.
 */
function PlanCard({ plan }: { plan: PlanSummary }) {
  const palette = usePalette();
  const large = useLargeText();
  const router = useRouter();
  const status = STATUS[plan.status];
  const next = plan.status === "voting" ? "See the picks" : plan.participant_count === 1 ? "Invite friends, or get picks now" : "Open the plan";
  const people = `${plan.participant_count} ${plan.participant_count === 1 ? "person" : "people"}`;
  return (
    <PressScale
      haptic={false}
      accessibilityLabel={`${plan.title}, ${status.label}, ${people}, ${plan.location_label}, ${next}`}
      onPress={() => router.push(`/plan/${plan.id}`)}
      style={{ borderRadius: radius.card, borderCurve: "continuous", backgroundColor: palette.surface, boxShadow: elevation.card, overflow: "hidden" }}
    >
      <View style={{ minHeight: large ? undefined : 128, backgroundColor: palette.sky, flexDirection: "row", justifyContent: "space-between", padding: space.sm + space.xs }}>
        <View style={{ flex: 1, gap: space.sm }}>
          <Pill tone="onArt" icon={status.icon} iconColor={STATUS_INK[status.tone]} label={status.label} />
          {plan.viewer_is_organizer ? <Pill tone="onArt" icon="crown.fill" iconColor={STATUS_INK.butter} label="You're organizing" /> : null}
        </View>
        {/* At large text sizes the chips need the band's full width. */}
        {large ? null : (
          <View style={{ alignSelf: "flex-end", marginBottom: -space.lg, marginRight: space.xs }}>
            <SpotArt spot={plan.status === "voting" ? "vote" : "wishes"} size={108} />
          </View>
        )}
      </View>
      <View style={{ padding: space.md, gap: space.sm }}>
        <Text maxFontSizeMultiplier={textScale.display} style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 29, color: palette.text }}>{plan.title}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.md, rowGap: space.xs }}>
          <Meta icon="mappin.and.ellipse" label={plan.location_label} />
          <Meta icon="person.2.fill" label={String(plan.participant_count)} />
          <Meta icon="clock" label={since(plan.updated_at)} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingTop: space.xs }}>
          <Text maxFontSizeMultiplier={textScale.label} style={{ flexShrink: 1, fontSize: 15, fontWeight: "600", color: palette.accent }}>{next}</Text>
          <Icon name="chevron.right" fallback="›" size={12} color={palette.accent} weight="semibold" />
        </View>
      </View>
    </PressScale>
  );
}

function PlanRow({ plan }: { plan: PlanSummary }) {
  const palette = usePalette();
  const router = useRouter();
  const large = useLargeText();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${plan.title}, decided, ${plan.location_label}. See the chosen place`}
      onPress={() => router.push(`/plan/${plan.id}`)}
    >
      {({ pressed }) => (
        <View style={{
          flexDirection: "row", gap: space.sm + space.xs, alignItems: "center", padding: space.sm + space.xs,
          borderRadius: radius.card, borderCurve: "continuous", boxShadow: elevation.card,
          backgroundColor: pressed ? palette.fill : palette.surface,
        }}>
          {large ? null : <SpotTile spot="lock" size={56} />}
          <View style={{ flex: 1, gap: space.xs }}>
            <Text numberOfLines={large ? undefined : 2} style={{ fontSize: 17, fontWeight: "700", color: palette.text }}>{plan.title}</Text>
            <Meta icon="mappin.and.ellipse" label={plan.location_label} />
          </View>
          <Icon name="chevron.right" fallback="›" size={13} color={palette.secondary} weight="semibold" />
        </View>
      )}
    </Pressable>
  );
}

function SkeletonCard() {
  const palette = usePalette();
  return (
    <View accessible accessibilityLabel="Loading plans" style={{ borderRadius: radius.card, borderCurve: "continuous", backgroundColor: palette.surface, overflow: "hidden" }}>
      <View style={{ height: 128, backgroundColor: palette.fill }} />
      <View style={{ padding: space.md, gap: space.sm }}>
        <View style={{ width: "60%", height: 22, borderRadius: 8, backgroundColor: palette.fill }} />
        <View style={{ width: "80%", height: 12, borderRadius: 6, backgroundColor: palette.fill }} />
        <View style={{ width: "40%", height: 14, borderRadius: 7, backgroundColor: palette.fill }} />
      </View>
    </View>
  );
}

function Empty({ canCreate, onStart }: { canCreate: boolean; onStart: () => void }) {
  const palette = usePalette();
  return (
    <View style={{ gap: space.md }}>
      <Card style={{ overflow: "hidden", padding: 0, gap: 0 }}>
        <View style={{ backgroundColor: palette.sky, alignItems: "center", paddingTop: space.sm }}>
          <Pip pose={canCreate ? "empty" : "invite"} size={168} />
        </View>
        <View style={{ padding: space.lg, gap: space.md }}>
          <Title size={36}>{canCreate ? "Who's coming to dinner?" : "Got an invite?"}</Title>
          <Body muted>{canCreate
            ? "Pick a neighborhood and get four places that fit. Invite friends by link so Pip plans for everyone."
            : "Open the link your friend sent you to join their plan."}</Body>
          {canCreate ? <Button label="Start a plan" icon="plus" onPress={onStart} /> : null}
        </View>
      </Card>
      {canCreate ? <Footnote style={{ textAlign: "center" }}>Got an invite? Open the link your friend sent you.</Footnote> : null}
    </View>
  );
}
