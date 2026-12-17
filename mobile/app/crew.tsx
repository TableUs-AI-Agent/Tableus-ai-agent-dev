import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, Pressable, View } from "react-native";

import { QueryError } from "@/components/tab-list";
import { Avatar, AvatarStack, Body, Button, Centered, Footer, Icon, ListSection, Screen, Title } from "@/components/ui";
import { crewKey, useCrews } from "@/lib/crews";
import { crewNames, crewTime } from "@/lib/format";
import { useMe } from "@/lib/session";
import { space, usePalette } from "@/theme";

export default function CrewDetail() {
  const palette = usePalette();
  const router = useRouter();
  const { crew } = useLocalSearchParams<{ crew: string }>();
  const { query, crews } = useCrews();
  const current = crews?.find((item) => crewKey(item) === crew);
  const me = useMe();
  if (query.isPending) return <Centered><ActivityIndicator color={palette.text} /></Centered>;
  if (query.isError) return <Screen><QueryError error={query.error} retry={() => query.refetch()} /></Screen>;
  if (!current) return <Screen><Body muted>This crew is no longer available.</Body></Screen>;

  const names = current.members.map((person) => person.display_name);
  const last = current.last_plan;
  return (
    <Screen footer={me.data?.can_create_plans ? (
      <Footer>
        <Button label="Plan again with this crew" icon="plus" onPress={() => router.push({ pathname: "/new-plan", params: { crew } })} />
      </Footer>
    ) : null}>
      <View style={{ gap: space.sm }}>
        <AvatarStack names={names} size={48} max={7} />
        <Title size={36}>{crewNames(names, true)}</Title>
        <Body muted>{current.plan_count} {current.plan_count === 1 ? "dinner" : "dinners"} together</Body>
      </View>
      <ListSection title="At the table">
        {current.members.map((person) => (
          <View key={person.profile_id} style={{ flexDirection: "row", gap: space.sm + space.xs, alignItems: "center", paddingHorizontal: space.md, paddingVertical: space.sm + space.xs }}>
            <Avatar name={person.display_name} size={32} />
            <Body style={{ flex: 1, fontWeight: "600" }}>{person.display_name}</Body>
          </View>
        ))}
      </ListSection>
      <ListSection title="Last plan">
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${last.title}, ${last.location_label}`}
          onPress={() => router.push(`/plan/${last.id}`)}
          style={({ pressed }) => ({ padding: space.md, flexDirection: "row", gap: space.sm, alignItems: "center", backgroundColor: pressed ? palette.fill : palette.surface })}>
          <View style={{ flex: 1, gap: space.xs }}>
            <Body style={{ fontWeight: "600" }}>{last.title}</Body>
            <Body muted>{last.location_label} · {crewTime(last.updated_at)}</Body>
          </View>
          <Icon name="chevron.right" fallback="›" size={14} color={palette.secondary} weight="semibold" />
        </Pressable>
      </ListSection>
      {me.isError ? <QueryError error={me.error} retry={() => me.refetch()} /> : null}
    </Screen>
  );
}
