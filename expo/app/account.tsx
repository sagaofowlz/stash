import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Btn, Dialog, Display, Field, Notice } from "@/components/stash/ui";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { deleteAccount, getProfile, updateProfile } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { failureMessage, invalidate, useQuery } from "@/lib/query";
import { authMessage, changePassword, signOutEverywhere, useAuth } from "@/lib/session";
import { space } from "@/lib/theme";

export default function Account() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { session } = useAuth();
  const profile = useQuery("profile", getProfile);
  const [name, setName] = useState("");
  const [nameReady, setNameReady] = useState(false);
  const [nameError, setNameError] = useState<string>();
  const [savingName, setSavingName] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [passwordErrors, setPasswordErrors] = useState<{ current?: string; next?: string; confirm?: string; form?: string }>({});
  const [savingPassword, setSavingPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();

  const loadedName = profile.data?.displayName;
  useEffect(() => {
    if (loadedName !== undefined && !nameReady) {
      setName(loadedName);
      setNameReady(true);
    }
  }, [loadedName, nameReady]);

  const saveName = async () => {
    if (!name.trim()) {
      setNameError("Enter the name you'd like Stash to use.");
      return;
    }
    setNameError(undefined);
    setSavingName(true);
    try {
      await updateProfile({ displayName: name.trim() });
      invalidate("profile", "home");
      toast.show({ message: "Name saved" });
    } catch (error) {
      setNameError(failureMessage(error, "Couldn't save your name. Try again."));
    } finally {
      setSavingName(false);
    }
  };

  const savePassword = async () => {
    const errors: typeof passwordErrors = {};
    if (!current) errors.current = "Enter your current password.";
    if (next.length < 8) errors.next = "Use at least 8 characters.";
    else if (next === current) errors.next = "Choose a password you haven't been using.";
    if (confirm !== next) errors.confirm = "The two new passwords don't match.";
    setPasswordErrors(errors);
    if (errors.current || errors.next || errors.confirm) return;
    setSavingPassword(true);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      toast.show({ message: "Password changed" });
    } catch (error) {
      setPasswordErrors({ form: authMessage(error) });
    } finally {
      setSavingPassword(false);
    }
  };

  const removeAccount = async () => {
    setDeleteBusy(true);
    setDeleteError(undefined);
    try {
      await deleteAccount();
      await signOutEverywhere();
    } catch (error) {
      setDeleteError(failureMessage(error, "Couldn't delete your account. Check your connection and try again."));
      setDeleteBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, padding: space.margin, paddingBottom: insets.bottom + space.pause, gap: space.group }}
      >
        <View className="gap-inset">
          <Display size={22}>Profile</Display>
          <Field
            label="Name"
            value={name}
            onChangeText={setName}
            error={nameError}
            maxLength={60}
            autoCapitalize="words"
            textContentType="name"
          />
          <View className="gap-stack">
            <Text className="text-[13px] font-medium text-muted-foreground">Email</Text>
            <Text className="text-[17px] text-foreground">{session?.user.email ?? ""}</Text>
          </View>
          <Btn label="Save name" tone="quiet" onPress={saveName} busy={savingName} disabled={!nameReady} />
        </View>

        <View className="gap-inset">
          <Display size={22}>Password</Display>
          {passwordErrors.form ? <Notice>{passwordErrors.form}</Notice> : null}
          <Field
            label="Current password"
            value={current}
            onChangeText={setCurrent}
            error={passwordErrors.current}
            secureTextEntry
            textContentType="password"
            autoComplete="current-password"
          />
          <Field
            label="New password"
            value={next}
            onChangeText={setNext}
            error={passwordErrors.next}
            hint="At least 8 characters."
            secureTextEntry
            textContentType="newPassword"
            autoComplete="new-password"
          />
          <Field
            label="Repeat new password"
            value={confirm}
            onChangeText={setConfirm}
            error={passwordErrors.confirm}
            secureTextEntry
            textContentType="newPassword"
            autoComplete="new-password"
          />
          <Btn label="Change password" tone="quiet" onPress={savePassword} busy={savingPassword} />
        </View>

        <View className="gap-item">
          <Display size={22}>Delete account</Display>
          <Text className="text-[15px] leading-[22px] text-muted-foreground">
            Removes your account and every item, photo and location in it. This can't be undone.
          </Text>
          <Btn label="Delete my account" tone="danger" onPress={() => setDeleting(true)} />
        </View>
      </ScrollView>

      <Dialog
        visible={deleting}
        title="Delete your account?"
        message="Everything in your stash will be erased for good: items, photos, locations and labels. Export your data first if you want a copy."
        onClose={() => (deleteBusy ? undefined : setDeleting(false))}
        actions={[
          { label: "Delete everything", tone: "danger", onPress: removeAccount, busy: deleteBusy },
          { label: "Keep my account", onPress: () => setDeleting(false) },
        ]}
      >
        {deleteError ? <Notice>{deleteError}</Notice> : null}
      </Dialog>
    </KeyboardAvoidingView>
  );
}
