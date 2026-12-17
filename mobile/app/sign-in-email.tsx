import { useHeaderHeight } from "expo-router/react-navigation";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, View } from "react-native";

import { Body, Button, ErrorText, Field, Footer, Footnote, Screen, Title, useLargeText } from "@/components/ui";
import { api, DEMO_PEOPLE, errorMessage } from "@/lib/api";
import { pendingJoin } from "@/lib/links";
import { usePendingJoin, useSession } from "@/lib/session";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { space } from "@/theme";

export default function SignInEmail() {
  const header = useHeaderHeight();
  return (
    <KeyboardAvoidingView behavior={process.env.EXPO_OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={header} style={{ flex: 1 }}>
      {isSupabaseConfigured ? <EmailCode /> : <Screen><DemoPicker /></Screen>}
    </KeyboardAvoidingView>
  );
}

function EmailCode() {
  const invite = usePendingJoin();
  const large = useLargeText();
  const [email, setEmail] = useState(invite?.email ?? "");
  const [sentTo, setSentTo] = useState<string | null>(invite?.email ?? null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"send" | "verify" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(invite?.resendAt ?? 0);
  const [seconds, setSeconds] = useState(() => secondsLeft(resendAt));

  useEffect(() => {
    if (!resendAt) return;
    const timer = setInterval(() => {
      const remaining = secondsLeft(resendAt);
      setSeconds(remaining);
      if (!remaining) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  async function send() {
    if (busy || (sentTo && seconds)) return;
    const address = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) {
      setError("Couldn't send a code to that address. Check it and try again.");
      return;
    }
    setBusy("send");
    setError(null);
    let failed = false;
    try {
      const result = await supabase.auth.signInWithOtp({ email: address, options: { shouldCreateUser: true } });
      failed = !!result.error;
    } catch {
      failed = true;
    }
    // A previous code or the App Review code can still work when sending fails.
    const until = Date.now() + 30_000;
    setResendAt(until);
    setSeconds(30);
    setSentTo(address);
    if (invite) pendingJoin.start(invite, address, until);
    if (failed) setError("Couldn't send a new code just now. Enter one you already have, or try again shortly.");
    setBusy(null);
  }

  async function verify() {
    if (busy || !sentTo || code.trim().length < 6) return;
    setBusy("verify");
    setError(null);
    try {
      const { error: failure } = await supabase.auth.verifyOtp({ email: sentTo, token: code.trim(), type: "email" });
      if (failure && !(await signInForReview(sentTo, code.trim()))) {
        setError("That code didn't work. Check the latest email, or send a new code.");
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(null);
    }
  }

  function changeEmail() {
    if (invite) pendingJoin.start(invite);
    setSentTo(null);
    setCode("");
    setError(null);
  }

  return (
    <Screen footer={
      <Footer>
        {sentTo ? (
          <Button label="Sign in" busy={busy === "verify"} disabled={!!busy || code.trim().length < 6} onPress={verify} />
        ) : (
          <Button label="Email me a code" busy={busy === "send"} disabled={!email.includes("@")} onPress={send} />
        )}
      </Footer>
    }>
      <View style={{ gap: space.sm }}>
        <Title size={42}>{sentTo ? "Check your email" : "What's your email?"}</Title>
        <Body muted>{sentTo ? `Enter the code we sent to ${sentTo}.` : "We'll send you a code. No password needed."}</Body>
      </View>
      <View style={{ gap: space.sm }}>
        {sentTo ? (
          <Field
            key="code"
            label="Code"
            icon="number"
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={10}
            value={code}
            onChangeText={setCode}
            onSubmitEditing={verify}
            style={{ fontSize: 24, letterSpacing: large ? 2 : 6, fontVariant: ["tabular-nums"] }}
            autoFocus
          />
        ) : (
          <Field
            key="email"
            label="Email"
            icon="envelope"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            autoFocus
            value={email}
            editable={!busy}
            onChangeText={setEmail}
            onSubmitEditing={send}
            returnKeyType="send"
          />
        )}
        {error ? <ErrorText>{error}</ErrorText> : null}
        {sentTo ? (
          <View style={{ flexDirection: large ? "column" : "row", flexWrap: "wrap", justifyContent: "space-between" }}>
            <Button kind="quiet" size="small" label={seconds ? `Resend code (${seconds}s)` : "Resend code"} disabled={!!busy || seconds > 0} busy={busy === "send"} onPress={send} />
            <Button kind="quiet" size="small" label="Change email" disabled={!!busy} onPress={changeEmail} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

function secondsLeft(until: number) {
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}

/**
 * Apple's reviewer can't read our email, so the API accepts one fixed address and code
 * while a build is in review. It's tried only after a normal code fails.
 */
async function signInForReview(email: string, code: string): Promise<boolean> {
  try {
    const { token_hash } = await api.reviewSignIn(email, code);
    const { error } = await supabase.auth.verifyOtp({ token_hash, type: "magiclink" });
    return !error;
  } catch {
    return false;
  }
}

function DemoPicker() {
  const { signInDemo } = useSession();
  return (
    <View style={{ gap: space.sm }}>
      <Footnote>Local development: pick a demo person.</Footnote>
      {DEMO_PEOPLE.map((person) => (
        <Button key={person.id} kind="secondary" icon="person.fill" label={`Continue as ${person.name}`} onPress={() => signInDemo(person.id)} />
      ))}
    </View>
  );
}
