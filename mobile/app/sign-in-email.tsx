import { useHeaderHeight } from "expo-router/react-navigation";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, View } from "react-native";

import { Body, Button, ErrorText, Field, Footer, Footnote, Screen, Title, useLargeText } from "@/components/ui";
import { api, DEMO_PEOPLE, errorMessage } from "@/lib/api";
import { pendingJoin, SIGN_IN_LIFETIME } from "@/lib/links";
import { usePendingJoin, useSession } from "@/lib/session";
import { cooldownSeconds, sendError, startCooldown, validCode } from "@/lib/sign-in-code";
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
  const [email, setEmail] = useState(invite?.signIn?.email ?? "");
  const [step, setStep] = useState(invite?.signIn);
  const sentTo = step?.email;
  const address = email.trim().toLowerCase();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"send" | "verify" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(() => cooldownSeconds(address, step?.email ? step.startedAt : undefined));

  useEffect(() => {
    if (step?.email) startCooldown(step.email, step.startedAt);
    if (!cooldownSeconds(address)) return;
    const timer = setInterval(() => {
      const left = cooldownSeconds(address);
      setSeconds(left);
      if (!left) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [address, step]);

  useEffect(() => {
    if (!step) return;
    const timer = setTimeout(() => {
      setStep(undefined);
      setEmail("");
      setCode("");
      setError(null);
      setSeconds(0);
    }, Math.max(0, step.startedAt + SIGN_IN_LIFETIME - Date.now()));
    return () => clearTimeout(timer);
  }, [step]);

  async function send() {
    if (busy || cooldownSeconds(address)) return;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) {
      setError("Couldn't send a code to that address. Check it and try again.");
      return;
    }
    setBusy("send");
    setError(null);
    let failureMessage: string | null = null;
    try {
      const result = await supabase.auth.signInWithOtp({ email: address, options: { shouldCreateUser: true } });
      if (result.error) failureMessage = sendError(result.error);
    } catch (failure) {
      failureMessage = sendError(failure);
    }
    // A previous code or the App Review code can still work when sending fails.
    const startedAt = Date.now();
    setSeconds(cooldownSeconds(address, startedAt));
    setStep({ email: address, startedAt });
    setError(failureMessage);
    if (invite) pendingJoin.start(invite, address, startedAt);
    if (!failureMessage) setCode("");
    setBusy(null);
  }

  async function verify() {
    if (busy || !sentTo || !validCode(code) || Date.now() - step.startedAt >= SIGN_IN_LIFETIME) return;
    setBusy("verify");
    setError(null);
    try {
      const { error: failure } = await supabase.auth.verifyOtp({ email: sentTo, token: code, type: "email" });
      if (failure && !(await signInForReview(sentTo, code))) {
        setError("That code didn't work. Check the latest email, or send a new code.");
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(null);
    }
  }

  function changeEmail() {
    const startedAt = Date.now();
    if (invite) pendingJoin.start(invite, undefined, startedAt);
    setStep({ startedAt });
    setCode("");
    setError(null);
  }

  return (
    <Screen footer={
      <Footer>
        {sentTo ? (
          <Button label="Sign in" busy={busy === "verify"} disabled={!!busy || !validCode(code)} onPress={verify} />
        ) : (
          <Button label="Email me a code" busy={busy === "send"} disabled={!email.includes("@") || seconds > 0} onPress={send} />
        )}
      </Footer>
    }>
      <View style={{ gap: space.sm }}>
        <Title size={42}>{sentTo ? "Check your email" : "What's your email?"}</Title>
        <Body muted>{sentTo ? `Enter the six-digit code for ${sentTo}.` : "We'll send you a code. No password needed."}</Body>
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
            maxLength={6}
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, ""))}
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
            onChangeText={(value) => {
              setEmail(value);
              setSeconds(cooldownSeconds(value.trim().toLowerCase()));
            }}
            onSubmitEditing={send}
            returnKeyType="send"
          />
        )}
        {error ? <ErrorText>{error}</ErrorText> : null}
        {!sentTo && seconds > 0 ? <Footnote>You can request another code in {seconds}s.</Footnote> : null}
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
