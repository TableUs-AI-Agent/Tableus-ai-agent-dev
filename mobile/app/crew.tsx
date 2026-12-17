import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, View } from "react-native";

import { QueryError } from "@/components/tab-list";
import { Avatar, Body, Button, Centered, Footer, ListSection, Screen } from "@/components/ui";
import { crewKey, useCrews } from "@/lib/crews";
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

  return (
    <Screen footer={me.data?.can_create_plans ? (
      <Footer>
        <Button label="Plan again with this crew" icon="plus" onPress={() => router.push({ pathname: "/new-plan", params: { crew } })} />
      </Footer>
    ) : null}>
      <ListSection title="At the table">
        {current.members.map((person) => (
          <View key={person.profile_id} style={{ flexDirection: "row", gap: space.sm + space.xs, alignItems: "center", padding: space.md }}>
            <Avatar name={person.display_name} size={40} />
            <Body style={{ flex: 1, fontWeight: "600" }}>{person.display_name}</Body>
          </View>
        ))}
      </ListSection>
      <ListSection title="Last plan">
        <View style={{ padding: space.md, gap: space.xs }}>
          <Body style={{ fontWeight: "600" }}>{current.last_plan.title}</Body>
          <Body muted>{current.last_plan.location_label}</Body>
        </View>
      </ListSection>
      {me.isError ? <QueryError error={me.error} retry={() => me.refetch()} /> : null}
    </Screen>
  );
}
