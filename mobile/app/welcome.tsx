import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { KeyboardAvoidingView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Pip } from "@/components/pip";
import { Body, Button, ErrorText, Field, Footer, Screen, Title } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { usePendingJoin, useSession } from "@/lib/session";
import { space, usePalette } from "@/theme";

export default function Welcome() {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { signOut } = useSession();
  const [name, setName] = useState("");
  const invite = usePendingJoin();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await api.saveMe({ display_name: name.trim() });
      queryClient.setQueryData(["me", saved.id], saved);
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={process.env.EXPO_OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <Screen
        padded={false}
        footer={
          <Footer>
            {error ? <ErrorText>{error}</ErrorText> : null}
            <Button label={invite ? "Join the plan" : "Continue"} busy={busy} disabled={!name.trim()} onPress={save} />
            <Button label="Sign out" kind="quiet" disabled={busy} onPress={() => signOut({ keepInvite: true })} />
          </Footer>
        }
      >
        <View style={{ backgroundColor: palette.sky, paddingTop: insets.top + space.sm, paddingBottom: space.sm, alignItems: "center" }}>
          <Pip pose="wave" size={96} />
        </View>
        <View style={{ paddingHorizontal: space.lg, gap: space.lg }}>
          <View style={{ gap: space.sm }}>
            <Title size={42}>What should we call you?</Title>
            <Body muted>This is the name your friends see at the table.</Body>
          </View>
          <Field label="Your name" icon="person" placeholder="First name is fine" autoComplete="given-name" textContentType="givenName" maxLength={100} onChangeText={setName} returnKeyType="done" onSubmitEditing={save} />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
