import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { EmptyList, TabHeader, TabList } from "@/components/tab-list";
import { AvatarStack, Body, Icon, useLargeText } from "@/components/ui";
import { crewKey, useCrews } from "@/lib/crews";
import { crewNames, crewTime } from "@/lib/format";
import { elevation, radius, space, usePalette } from "@/theme";

export default function Crews() {
  const palette = usePalette();
  const router = useRouter();
  const large = useLargeText();
  const { query, crews } = useCrews();

  return (
    <TabList
      query={query}
      header={<TabHeader title="Crews" />}
      empty={<EmptyList spot="invite">Everyone you plan with shows up here, so next time it&apos;s one tap.</EmptyList>}
      data={crews}
      keyExtractor={crewKey}
      renderItem={({ item }) => {
        const names = item.members.map((person) => person.display_name);
        const detail = `${item.plan_count} ${item.plan_count === 1 ? "dinner" : "dinners"} · ${item.last_plan.title}, ${crewTime(item.last_plan.updated_at)}`;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${crewNames(names)}. ${detail}. View crew`}
            onPress={() => router.push({ pathname: "/crew", params: { crew: crewKey(item) } })}
            style={({ pressed }) => ({
              flexDirection: "row", alignItems: "center", gap: space.sm, padding: space.md, boxShadow: elevation.card,
              borderRadius: radius.card, borderCurve: "continuous", backgroundColor: pressed ? palette.fill : palette.surface,
            })}
          >
            <View style={{ flex: 1, gap: space.sm }}>
              <AvatarStack names={names} size={40} max={5} />
              <Text numberOfLines={large ? undefined : 2} style={{ fontSize: 19, fontWeight: "700", color: palette.text }}>{crewNames(names, true)}</Text>
              <Body muted>{detail}</Body>
            </View>
            <Icon name="chevron.right" fallback="›" size={14} color={palette.secondary} weight="semibold" />
          </Pressable>
        );
      }}
    />
  );
}
