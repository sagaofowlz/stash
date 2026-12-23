import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { AuthShell } from "@/components/stash/AuthShell";
import { Btn, Field, Notice } from "@/components/stash/ui";
import { authMessage, EMAIL_PATTERN, sendPasswordReset } from "@/lib/session";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    setFormError(undefined);
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError("Enter the email address you signed up with.");
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (e) {
      setFormError(authMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthShell
        title="Check your email"
        lead={`If ${email.trim()} has a Stash account, a link to choose a new password is on its way. Then sign in here with the new password.`}
      >
        <Btn label="Back to sign in" onPress={() => router.replace("/sign-in")} />
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Reset your password" lead="Enter your email and we'll send a link to choose a new one.">
      <View className="gap-inset">
        {formError ? <Notice>{formError}</Notice> : null}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={error}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          returnKeyType="send"
          onSubmitEditing={submit}
        />
        <Btn label="Send reset link" onPress={submit} busy={busy} className="mt-stack" />
        <Btn label="Back to sign in" tone="ghost" compact onPress={() => router.back()} />
      </View>
    </AuthShell>
  );
}
