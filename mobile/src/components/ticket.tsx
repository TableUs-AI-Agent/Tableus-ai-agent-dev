import type { ReactNode } from "react";
import { View } from "react-native";

import { radius, space, usePalette } from "@/theme";

const HOLE = 20;

/** A paper ticket with real notches, so whatever it sits on shows through the tear line. */
export function Ticket({ children, stub }: { children: ReactNode; stub: ReactNode }) {
  const palette = usePalette();
  const corner = radius.card;
  return (
    <View style={{ flexGrow: 1 }}>
      <View style={{
        flexGrow: 1, padding: space.md, paddingBottom: space.sm, gap: space.sm, backgroundColor: palette.surface,
        borderTopLeftRadius: corner, borderTopRightRadius: corner, borderCurve: "continuous",
      }}>
        {children}
      </View>
      <View style={{ height: HOLE, marginVertical: -0.5, flexDirection: "row" }}>
        <Notch side="left" />
        <Notch side="right" />
        {/* iOS draws a one-sided dashed border solid, so the dashes are drawn one by one. */}
        <View style={{
          position: "absolute", left: HOLE, right: HOLE, top: HOLE / 2 - 1, height: 2,
          flexDirection: "row", justifyContent: "space-between", overflow: "hidden",
        }}>
          {Array.from({ length: 24 }, (_, index) => (
            <View key={index} style={{ width: 7, height: 2, borderRadius: 1, backgroundColor: palette.border }} />
          ))}
        </View>
      </View>
      <View style={{
        paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.sm + space.xs, backgroundColor: palette.surface,
        borderBottomLeftRadius: corner, borderBottomRightRadius: corner, borderCurve: "continuous",
      }}>
        {stub}
      </View>
    </View>
  );
}

/** Half the tear line: a spread shadow paints the paper around a hole that stays empty. */
function Notch({ side }: { side: "left" | "right" }) {
  const palette = usePalette();
  return (
    <View style={{ flex: 1, overflow: "hidden", marginLeft: side === "right" ? -0.5 : 0 }}>
      <View style={{
        position: "absolute", [side]: -HOLE / 2, width: HOLE, height: HOLE, borderRadius: HOLE / 2,
        boxShadow: `0 0 0 400px ${palette.surface}`,
      }} />
    </View>
  );
}
