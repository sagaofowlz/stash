import { Link } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { AuthShell } from "@/components/stash/AuthShell";
import { Btn, Field, Notice } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { authMessage, EMAIL_PATTERN, signInWithEmail } from "@/lib/session";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const next: typeof errors = {};
    if (!EMAIL_PATTERN.test(email.trim())) next.email = "Enter your email address.";
    if (!password) next.password = "Enter your password.";
    setErrors(next);
    if (next.email || next.password) return;
    setBusy(true);
    try {
      await signInWithEmail(email, password);
    } catch (error) {
      setErrors({ form: authMessage(error) });
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Welcome back" lead="Sign in to see where everything is.">
      <View className="gap-inset">
        {errors.form ? <Notice>{errors.form}</Notice> : null}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          returnKeyType="next"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          secureTextEntry
          textContentType="password"
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        <Btn label="Sign in" onPress={submit} busy={busy} className="mt-stack" />
        <Link href="/forgot-password" asChild>
          <Pressable accessibilityRole="link" className="min-h-[44px] items-center justify-center active:opacity-70">
            <Text className="text-[15px] text-link">Forgot your password?</Text>
          </Pressable>
        </Link>
      </View>
      <View className="mt-group flex-row items-center justify-center gap-inline">
        <Text className="text-[15px] text-muted-foreground">New to Stash?</Text>
        <Link href="/sign-up" asChild>
          <Pressable accessibilityRole="link" className="min-h-[44px] justify-center px-stack active:opacity-70">
            <Text className="text-[15px] font-semibold text-link">Create an account</Text>
          </Pressable>
        </Link>
      </View>
    </AuthShell>
  );
}
