import { Image } from 'expo-image';
import { Search } from 'lucide-react-native';
import type { ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, Text, TextInput, View,
  type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { img } from '@/lib/api';
import { fonts, radius, spacing, type, useColors, type TypeVariant } from '@/lib/theme';

type Tone = 'primary' | 'secondary' | 'tertiary' | 'brand' | 'price' | 'onBrand' | 'success' | 'danger' | 'link';

export function T({ v = 'body', tone = 'primary', style, ...rest }: TextProps & { v?: TypeVariant; tone?: Tone }) {
  const c = useColors();
  const color = {
    primary: c.textPrimary, secondary: c.textSecondary, tertiary: c.textTertiary, brand: c.textBrand,
    price: c.textPrice, onBrand: c.textOnBrand, success: c.textSuccess, danger: c.textDanger, link: c.textLink,
  }[tone];
  return <Text {...rest} style={[type[v], { color }, style]} />;
}

type BtnVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export function Button({
  title, onPress, variant = 'primary', size = 'md', icon, loading, disabled, style, full,
}: {
  title: string; onPress?: () => void; variant?: BtnVariant; size?: 'sm' | 'md' | 'lg'; icon?: ReactNode;
  loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; full?: boolean;
}) {
  const c = useColors();
  const bg = { primary: c.bgBrand, secondary: c.bgBrandSubtle, outline: c.bgSurface, ghost: 'transparent', danger: c.bgDangerSubtle }[variant];
  const fg = { primary: c.textOnBrand, secondary: c.textBrand, outline: c.textPrimary, ghost: c.textSecondary, danger: c.textDanger }[variant];
  const h = { sm: 36, md: 44, lg: 52 }[size];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          height: h, paddingHorizontal: size === 'sm' ? 12 : 18, borderRadius: radius.md, backgroundColor: bg,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
          borderWidth: variant === 'outline' ? 1 : 0, borderColor: c.borderDefault,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        full && { alignSelf: 'stretch', flexGrow: 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon}
      <Text style={{ fontFamily: fonts.semibold, fontSize: size === 'sm' ? 13 : 15, color: fg }}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: ReactNode }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 14, borderRadius: radius.full,
        backgroundColor: active ? c.bgInverse : c.bgSurface, borderWidth: 1, borderColor: active ? c.bgInverse : c.borderDefault,
      }}
    >
      {icon}
      <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: active ? c.textInverse : c.textPrimary }}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'brand' }: { label: string; tone?: 'brand' | 'success' | 'warning' | 'neutral' | 'danger' | 'info' }) {
  const c = useColors();
  const m = {
    brand: [c.bgBrand, c.textOnBrand], success: [c.bgSuccessSubtle, c.textSuccess], warning: [c.bgWarningSubtle, c.textWarning],
    neutral: [c.bgSubtle, c.textSecondary], danger: [c.bgDangerSubtle, c.textDanger], info: [c.bgInfoSubtle, c.textLink],
  }[tone];
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: m[0], borderRadius: radius.xs, paddingHorizontal: 6, paddingVertical: 2 }}>
      <Text style={{ fontFamily: fonts.semibold, fontSize: 11, color: m[1] }}>{label}</Text>
    </View>
  );
}

export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  const c = useColors();
  const src = img(url);
  const initials = name.split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: c.bgBrandSubtle, alignItems: 'center', justifyContent: 'center' }}>
      {src ? (
        <Image source={src} style={{ width: size, height: size }} contentFit="cover" />
      ) : (
        <Text style={{ fontFamily: fonts.bold, fontSize: size * 0.38, color: c.textBrand }}>{initials}</Text>
      )}
    </View>
  );
}

export function Input({ label, error, style, ...rest }: TextInputProps & { label?: string; error?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      {label ? <T v="smallM" tone="secondary">{label}</T> : null}
      <TextInput
        placeholderTextColor={c.textTertiary}
        {...rest}
        style={[
          {
            minHeight: 46, borderRadius: radius.md, borderWidth: 1, borderColor: error ? c.danger : c.borderDefault,
            backgroundColor: c.bgSurface, paddingHorizontal: 14, paddingVertical: rest.multiline ? 12 : 0,
            fontFamily: fonts.regular, fontSize: 15, color: c.textPrimary,
            textAlignVertical: rest.multiline ? 'top' : 'center',
          },
          style as StyleProp<TextStyle>,
        ]}
      />
      {error ? <T v="small" tone="danger">{error}</T> : null}
    </View>
  );
}

export function SearchField({ value, onChangeText, onSubmit, placeholder = 'Tìm iPhone, xe máy, phòng trọ…', onPress, autoFocus }: {
  value?: string; onChangeText?: (s: string) => void; onSubmit?: () => void; placeholder?: string; onPress?: () => void; autoFocus?: boolean;
}) {
  const c = useColors();
  const box: ViewStyle = {
    flexGrow: 1, flexShrink: 1, height: 44, borderRadius: radius.md, backgroundColor: c.bgSurface, flexDirection: 'row', alignItems: 'center',
    gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: c.borderDefault,
  };
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={box}>
        <Search size={18} color={c.textTertiary} />
        <T v="body" tone="tertiary" numberOfLines={1}>{value || placeholder}</T>
      </Pressable>
    );
  }
  return (
    <View style={box}>
      <Search size={18} color={c.textTertiary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={c.textTertiary}
        returnKeyType="search"
        autoFocus={autoFocus}
        style={{ flex: 1, height: 44, fontFamily: fonts.regular, fontSize: 15, color: c.textPrimary }}
      />
    </View>
  );
}

export function Card({ children, style, ...rest }: PressableProps & { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <Pressable {...rest} style={[{ backgroundColor: c.bgSurface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.borderDefault, padding: spacing.lg }, style]}>
      {children}
    </Pressable>
  );
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', padding: spacing['3xl'], gap: spacing.md }}>
      {icon ? (
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.bgBrandSubtle, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
      ) : null}
      <T v="h3" style={{ textAlign: 'center' }}>{title}</T>
      {text ? <T v="small" tone="secondary" style={{ textAlign: 'center' }}>{text}</T> : null}
      {action}
    </View>
  );
}

export function Loading() {
  const c = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 }}>
      <ActivityIndicator color={c.bgBrand} size="large" />
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[{ height: 1, backgroundColor: c.borderDefault }, style]} />;
}

export function Row({ children, gap = 8, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.md }}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: spacing.lg }}>
        <T v="h2">{title}</T>
        {action}
      </Row>
      {children}
    </View>
  );
}
