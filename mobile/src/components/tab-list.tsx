import { Stack } from "expo-router";
import { useState, type ReactElement, type ReactNode } from "react";
import { ActivityIndicator, FlatList, Platform, RefreshControl, View, type FlatListProps } from "react-native";

import { errorMessage } from "@/lib/api";
import { fonts, space, usePalette } from "@/theme";

import { SpotTile, type Spot } from "./art";
import { Body, Button, Card, ErrorText } from "./ui";

/** Native bars own the status area and keep their actions as the title collapses. */
export function TabStack({ title }: { title: string }) {
  const palette = usePalette();
  // On iOS 26 an opaque navigation bar can hide the native large title.
  // Let the scroll edge provide the backdrop on that system.
  const nativeEdge = Platform.OS === "ios" && parseInt(Platform.Version, 10) >= 26;
  const background = nativeEdge ? undefined : { backgroundColor: palette.background };
  return (
    <Stack screenOptions={{
      title,
      headerLargeTitleEnabled: Platform.OS === "ios",
      headerLargeTitleStyle: { fontFamily: fonts.display, fontSize: 44, color: palette.text },
      headerLargeStyle: background,
      headerLargeTitleShadowVisible: false,
      headerTintColor: palette.text,
      headerStyle: background,
      scrollEdgeEffects: { top: "hard" },
      contentStyle: { backgroundColor: palette.background },
    }} />
  );
}

export function QueryError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Card>
      <ErrorText>{errorMessage(error)}</ErrorText>
      <Button kind="secondary" icon="arrow.clockwise" label="Try again" onPress={retry} />
    </Card>
  );
}

export function EmptyList({ spot, children }: { spot: Spot; children: ReactNode }) {
  return (
    <View style={{ alignItems: "center", gap: space.md, paddingVertical: space.xxl, paddingHorizontal: space.md }}>
      <SpotTile spot={spot} size={112} />
      <Body muted style={{ textAlign: "center", maxWidth: 320 }}>{children}</Body>
    </View>
  );
}

type TabListProps<T> = Pick<FlatListProps<T>, "data" | "keyExtractor" | "renderItem"> & {
  header?: ReactElement | null;
  empty: ReactElement;
  loading?: ReactElement;
  query: { isPending: boolean; error: unknown; refetch: () => Promise<unknown> };
};

/** Leave existing rows in place if a refresh fails. */
export function TabList<T>({ header, query, empty, loading, ...list }: TabListProps<T>) {
  const palette = usePalette();
  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    setRefreshing(true);
    try {
      await query.refetch();
    } finally {
      setRefreshing(false);
    }
  }
  return (
    <FlatList
      {...list}
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={{ padding: space.md, paddingBottom: space.xxl }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.accent} />}
      ListHeaderComponent={header || query.error ? (
        <View style={{ gap: space.md, marginBottom: space.md }}>
          {header}
          {query.error ? <QueryError error={query.error} retry={() => query.refetch()} /> : null}
        </View>
      ) : null}
      ItemSeparatorComponent={Separator}
      ListEmptyComponent={query.isPending ? loading ?? <ActivityIndicator color={palette.text} /> : query.error ? null : empty}
    />
  );
}

function Separator() {
  return <View style={{ height: space.md }} />;
}
