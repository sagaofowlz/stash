import { CircleAlert, type LucideIcon } from "lucide-react-native";
import type { ReactNode, Ref } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  type PressableProps,
  Text as RNText,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  View,
} from "react-native";

import { Text } from "@/components/ui/Text";
import { fonts, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Tone = "primary" | "quiet" | "ghost" | "danger";

const toneBox: Record<Tone, string> = {
  primary: "bg-primary active:opacity-85",
  quiet: "bg-secondary active:opacity-80",
  ghost: "active:bg-secondary",
  danger: "bg-destructive/15 active:opacity-80",
};
const toneText: Record<Tone, string> = {
  primary: "text-primary-foreground",
  quiet: "text-foreground",
  ghost: "text-link",
  danger: "text-destructive",
};

interface BtnProps extends Omit<PressableProps, "children"> {
  label: string;
  tone?: Tone;
  icon?: LucideIcon;
  busy?: boolean;
  compact?: boolean;
}

/** The app's button: oxblood for the one main action, quiet for the rest. */
export function Btn({ label, tone = "primary", icon: Icon, busy, compact, disabled, className, ...props }: BtnProps) {
  const c = useThemeColors();
  const color =
    tone === "primary" ? c.primaryForeground : tone === "danger" ? c.destructive : tone === "ghost" ? c.link : c.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
      disabled={disabled || busy}
      className={cn(
        "flex-row items-center justify-center gap-stack rounded-control px-inset",
        compact ? "min-h-[44px]" : "min-h-[52px]",
        toneBox[tone],
        disabled && "opacity-50",
        className,
      )}
      {...props}
    >
      {busy ? <ActivityIndicator color={color} /> : Icon ? <Icon size={18} color={color} strokeWidth={1.9} /> : null}
      <Text className={cn("text-[15px] font-semibold", toneText[tone])}>{label}</Text>
    </Pressable>
  );
}

interface IconBtnProps extends Omit<PressableProps, "children"> {
  icon: LucideIcon;
  label: string;
  filled?: boolean;
  color?: string;
}

export function IconBtn({ icon: Icon, label, filled, color, className, ...props }: IconBtnProps) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn(
        "min-h-[44px] min-w-[44px] items-center justify-center rounded-full active:opacity-70",
        filled && "bg-secondary",
        className,
      )}
      {...props}
    >
      <Icon size={20} color={color ?? c.foreground} strokeWidth={1.8} />
    </Pressable>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  error?: string | undefined;
  hint?: string;
  ref?: Ref<TextInputInstance>;
}

/** A labelled text field; what is wrong is said under it, with what was typed left in place. */
export function Field({ label, error, hint, className, ref, ...props }: FieldProps) {
  const c = useThemeColors();
  return (
    <View className="gap-stack">
      <Text className="text-[13px] font-medium text-muted-foreground">{label}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={c.mutedForeground}
        className={cn(
          "min-h-[52px] rounded-control border-hairline bg-input px-inset py-item text-[17px] text-foreground",
          error ? "border-destructive" : "border-border",
          className,
        )}
        {...props}
      />
      {error ? (
        <Text className="text-[13px] text-destructive">{error}</Text>
      ) : hint ? (
        <Text className="text-[13px] text-muted-foreground">{hint}</Text>
      ) : null}
    </View>
  );
}

export function Display({ children, size = 28, className }: { children: ReactNode; size?: 22 | 28 | 34; className?: string }) {
  return (
    <RNText
      accessibilityRole="header"
      className={cn("text-foreground", className)}
      style={{ fontFamily: fonts.display, fontSize: size, lineHeight: Math.round(size * 1.22), letterSpacing: -0.3 }}
    >
      {children}
    </RNText>
  );
}

export function SectionTitle({ children, action }: { children: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View className="mb-item min-h-[44px] flex-row items-center justify-between px-margin">
      <RNText
        accessibilityRole="header"
        className="flex-1 text-foreground"
        style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 28 }}
      >
        {children}
      </RNText>
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          className="min-h-[44px] justify-center pl-inset active:opacity-70"
        >
          <Text className="text-[15px] text-link">{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Chip({ label, selected, onPress, icon: Icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: LucideIcon }) {
  const c = useThemeColors();
  const box = cn(
    "flex-row items-center gap-inline rounded-full border-hairline px-inset",
    selected ? "border-primary bg-primary" : "border-border bg-card",
  );
  const content = (
    <>
      {Icon ? <Icon size={15} color={selected ? c.primaryForeground : c.mutedForeground} strokeWidth={1.8} /> : null}
      <Text className={cn("text-[15px]", selected ? "font-semibold text-primary-foreground" : "text-foreground")}>{label}</Text>
    </>
  );
  // Without an action it is a plain label, not something to press.
  if (!onPress) return <View className={cn(box, "min-h-[36px]")}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      className={cn(box, "min-h-[44px] active:opacity-75")}
    >
      {content}
    </Pressable>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <View className={cn("rounded-control bg-muted", className)} />;
}

export function RowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <View className="gap-item px-margin" accessibilityLabel="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="flex-row items-center gap-item">
          <Skeleton className="h-[56px] w-[56px]" />
          <View className="flex-1 gap-stack">
            <Skeleton className="h-[16px] w-3/5" />
            <Skeleton className="h-[12px] w-2/5" />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ErrorState({ what, onRetry }: { what: string; onRetry: () => void }) {
  const c = useThemeColors();
  return (
    <View className="items-center gap-item px-margin py-pause">
      <CircleAlert size={28} color={c.mutedForeground} strokeWidth={1.6} />
      <Text className="text-center text-[17px] text-foreground">{`Couldn't load ${what}.`}</Text>
      <Text className="text-center text-[15px] text-muted-foreground">Check your connection and try again.</Text>
      <Btn label="Try again" tone="quiet" compact onPress={onRetry} />
    </View>
  );
}

export function Empty({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: LucideIcon;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void; icon?: LucideIcon };
}) {
  const c = useThemeColors();
  return (
    <View className="items-center gap-item px-group py-pause">
      <View className="h-[64px] w-[64px] items-center justify-center rounded-full bg-secondary">
        <Icon size={26} color={c.accent} strokeWidth={1.6} />
      </View>
      <Display size={22} className="text-center">
        {title}
      </Display>
      {body ? <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">{body}</Text> : null}
      {action ? (
        <Btn label={action.label} onPress={action.onPress} compact className="mt-stack" {...(action.icon ? { icon: action.icon } : {})} />
      ) : null}
    </View>
  );
}

export function Avatar({ text, size = 44 }: { text: string; size?: number }) {
  return (
    <View
      className="items-center justify-center rounded-full bg-primary"
      style={{ width: size, height: size }}
      accessibilityElementsHidden
    >
      <RNText className="text-primary-foreground" style={{ fontFamily: fonts.display, fontSize: size * 0.4, lineHeight: size * 0.52 }}>
        {text}
      </RNText>
    </View>
  );
}

export interface DialogAction {
  label: string;
  tone?: Tone;
  onPress: () => void;
  busy?: boolean;
}

/** A question the person has to answer before something that can't be undone. */
export function Dialog({
  visible,
  title,
  message,
  actions,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  message?: string;
  actions: DialogAction[];
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 items-center justify-center px-margin" style={{ backgroundColor: "rgba(8,6,7,0.72)" }}>
        <Pressable accessibilityLabel="Close" className="absolute bottom-0 left-0 right-0 top-0" onPress={onClose} />
        <View accessibilityViewIsModal className="w-full max-w-[420px] gap-item rounded-hero border-hairline border-border bg-card p-margin">
          <Display size={22}>{title}</Display>
          {message ? <Text className="text-[15px] leading-[22px] text-muted-foreground">{message}</Text> : null}
          {children}
          <View className="mt-stack gap-stack">
            {actions.map((action) => (
              <Btn
                key={action.label}
                label={action.label}
                tone={action.tone ?? "quiet"}
                onPress={action.onPress}
                compact
                {...(action.busy ? { busy: true } : {})}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function Notice({ children, tone = "error" }: { children: string; tone?: "error" | "info" }) {
  return (
    <View
      accessibilityRole="alert"
      className={cn("rounded-control px-inset py-item", tone === "error" ? "bg-destructive/15" : "bg-secondary")}
    >
      <Text className={cn("text-[15px] leading-[21px]", tone === "error" ? "text-destructive" : "text-foreground")}>{children}</Text>
    </View>
  );
}
