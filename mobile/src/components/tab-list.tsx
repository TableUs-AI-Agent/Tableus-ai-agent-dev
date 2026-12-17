import { useState, type ReactElement, type ReactNode } from "react";
import { ActivityIndicator, FlatList, RefreshControl, View, type FlatListProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { errorMessage } from "@/lib/api";
import { space, usePalette } from "@/theme";

import { SpotTile, type Spot } from "./art";
import { Body, Button, Card, ErrorText, Title } from "./ui";

export function TabHeader({ title, action }: { title: string; action?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{
      flexDirection: "row", alignItems: "center", gap: space.sm,
      paddingTop: process.env.EXPO_OS === "android" ? insets.top : 0,
    }}>
      <View style={{ flex: 1 }}><Title size={48}>{title}</Title></View>
      {action}
    </View>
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
  header: ReactElement;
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
      ListHeaderComponent={
        <View style={{ gap: space.lg, marginBottom: space.lg }}>
          {header}
          {query.error ? <QueryError error={query.error} retry={() => query.refetch()} /> : null}
        </View>
      }
      ItemSeparatorComponent={Separator}
      ListEmptyComponent={query.isPending ? loading ?? <ActivityIndicator color={palette.text} /> : query.error ? null : empty}
    />
  );
}

function Separator() {
  return <View style={{ height: space.md }} />;
}
