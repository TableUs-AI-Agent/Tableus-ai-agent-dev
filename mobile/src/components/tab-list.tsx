import { Stack, useScrollToTop } from "expo-router";
import { useRef, useState, type ReactElement, type ReactNode } from "react";
import { ActivityIndicator, FlatList, RefreshControl, View, type FlatListProps, type ScrollView } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { errorMessage } from "@/lib/api";
import { space, usePalette } from "@/theme";

import { SpotTile, type Spot } from "./art";
import { useTabBarPadding } from "./tab-bar";
import { Body, Button, Card, ErrorText, Title } from "./ui";

/** Each tab draws its own compact title in the page, so there's no empty bar above it. */
export function TabStack({ title }: { title: string }) {
  const palette = usePalette();
  return (
    <Stack screenOptions={{
      title,
      headerShown: false,
      contentStyle: { backgroundColor: palette.background },
    }} />
  );
}

/** The page title, scrolling with the content. */
export function PageTitle({ children }: { children: string }) {
  return <Title size={40}>{children}</Title>;
}

/** Keeps scrolled content from showing behind the status bar. */
export function StatusScrim() {
  const palette = usePalette();
  const { top } = useSafeAreaInsets();
  return <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: top, backgroundColor: palette.background }} />;
}

export function useTabScroll<T extends FlatList | ScrollView>(gap?: number) {
  const ref = useRef<T>(null);
  const { top } = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const target = useRef({
    scrollToTop() {
      const view = ref.current;
      if (!view) return;
      if ("scrollToOffset" in view) view.scrollToOffset({ offset: 0, animated: !reduced });
      else view.scrollTo({ y: 0, animated: !reduced });
    },
  });
  useScrollToTop(target);

  const paddingBottom = useTabBarPadding();
  return {
    ref,
    contentInsetAdjustmentBehavior: "never" as const,
    contentContainerStyle: { gap, padding: space.md, paddingTop: top + space.md, paddingBottom },
  };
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
  title: string;
  header?: ReactElement | null;
  empty: ReactElement;
  loading?: ReactElement;
  query: { isPending: boolean; error: unknown; refetch: () => Promise<unknown> };
};

/** Leave existing rows in place if a refresh fails. */
export function TabList<T>({ title, header, query, empty, loading, ...list }: TabListProps<T>) {
  const palette = usePalette();
  const scroll = useTabScroll<FlatList<T>>();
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
    <View style={{ flex: 1, backgroundColor: palette.background }}>
    <FlatList
      {...list}
      {...scroll}
      style={{ flex: 1, backgroundColor: palette.background }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.accent} />}
      ListHeaderComponent={
        <View style={{ gap: space.md, marginBottom: space.md }}>
          <PageTitle>{title}</PageTitle>
          {header}
          {query.error ? <QueryError error={query.error} retry={() => query.refetch()} /> : null}
        </View>
      }
      ItemSeparatorComponent={Separator}
      ListEmptyComponent={query.isPending ? loading ?? <ActivityIndicator color={palette.text} /> : query.error ? null : empty}
    />
    <StatusScrim />
    </View>
  );
}

function Separator() {
  return <View style={{ height: space.md }} />;
}
