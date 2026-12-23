import { Link, router } from "expo-router";
import { MailCheck } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { AuthShell } from "@/components/stash/AuthShell";
import { Btn, Field, Notice } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { authMessage, EMAIL_PATTERN, signUpWithEmail } from "@/lib/session";
import { useThemeColors } from "@/lib/theme";

export default function SignUp() {
  const c = useThemeColors();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = "Tell us what to call you.";
    else if (name.trim().length > 60) next.name = "Keep your name under 60 characters.";
    if (!EMAIL_PATTERN.test(email.trim())) next.email = "Enter a valid email address.";
    if (password.length < 8) next.password = "Use at least 8 characters.";
    setErrors(next);
    if (next.name || next.email || next.password) return;
    setBusy(true);
    try {
      const needsConfirmation = await signUpWithEmail(name, email, password);
      if (needsConfirmation) setSent(true);
    } catch (error) {
      setErrors({ form: authMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthShell title="Check your email" lead={`We sent a confirmation link to ${email.trim()}. Open it, then come back and sign in.`}>
        <View className="items-start gap-inset">
          <MailCheck size={32} color={c.accent} strokeWidth={1.5} />
          <Btn label="Go to sign in" onPress={() => router.replace("/sign-in")} className="self-stretch" />
        </View>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" lead="Your inventory is private to you and follows you to every phone you sign in on.">
      <View className="gap-inset">
        {errors.form ? <Notice>{errors.form}</Notice> : null}
        <Field
          label="Name"
          value={name}
          onChangeText={setName}
          error={errors.name}
          textContentType="name"
          autoComplete="name"
          autoCapitalize="words"
          returnKeyType="next"
        />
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
          hint="At least 8 characters."
          secureTextEntry
          textContentType="newPassword"
          autoComplete="new-password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        <Btn label="Create account" onPress={submit} busy={busy} className="mt-stack" />
      </View>
      <View className="mt-group flex-row items-center justify-center gap-inline">
        <Text className="text-[15px] text-muted-foreground">Already have an account?</Text>
        <Link href="/sign-in" asChild>
          <Pressable accessibilityRole="link" className="min-h-[44px] justify-center px-stack active:opacity-70">
            <Text className="text-[15px] font-semibold text-link">Sign in</Text>
          </Pressable>
        </Link>
      </View>
    </AuthShell>
  );
}
