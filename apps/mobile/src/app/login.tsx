import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Logo } from '@/components/Logo';
import { Button, Divider, Input, T } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { googleEnabled, googleSignIn } from '@/lib/google';
import { radius, spacing, useColors } from '@/lib/theme';

export default function LoginScreen() {
  const c = useColors();
  const { login, register, loginWithGoogle } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', identifier: '', phone: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const done = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const run = async (fn: () => Promise<unknown>) => {
    setLoading(true);
    setError('');
    setErrors({});
    try {
      await fn();
      done();
    } catch (e) {
      if (e instanceof ApiError) {
        setError(e.message);
        setErrors(e.details ?? {});
      } else setError('Có lỗi xảy ra');
    } finally {
      setLoading(false);
    }
  };
  const submit = () =>
    run(() => (mode === 'login'
      ? login({ identifier: form.identifier, password: form.password })
      : register({ name: form.name, phone: form.phone, password: form.password })));

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bgSurface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: spacing['2xl'], gap: spacing.lg }} keyboardShouldPersistTaps="handled">
        <Logo size={36} />
        <View>
          <T v="display">{mode === 'login' ? 'Chào mừng trở lại!' : 'Tạo tài khoản'}</T>
          <T v="body" tone="secondary">{mode === 'login' ? 'Đăng nhập để chat, đăng tin và mua hàng an toàn.' : 'Miễn phí – nhận ngay 5.000.000 đ vào ví demo.'}</T>
        </View>

        <View style={{ flexDirection: 'row', backgroundColor: c.bgSubtle, borderRadius: radius.md, padding: 4 }}>
          {(['login', 'register'] as const).map((m) => (
            <Pressable key={m} onPress={() => setMode(m)} style={{ flex: 1, height: 38, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: mode === m ? c.bgSurface : 'transparent' }}>
              <T v="smallM" tone={mode === m ? 'primary' : 'secondary'}>{m === 'login' ? 'Đăng nhập' : 'Đăng ký'}</T>
            </Pressable>
          ))}
        </View>

        {error ? (
          <View style={{ backgroundColor: c.bgDangerSubtle, borderRadius: radius.md, padding: spacing.md }}>
            <T v="small" tone="danger">{error}</T>
          </View>
        ) : null}

        {mode === 'register' ? (
          <>
            <Input label="Họ và tên" value={form.name} onChangeText={(t) => setForm({ ...form, name: t })} error={errors.name} autoCapitalize="words" />
            <Input label="Số điện thoại" value={form.phone} onChangeText={(t) => setForm({ ...form, phone: t })} error={errors.phone} keyboardType="phone-pad" />
          </>
        ) : (
          <Input label="Số điện thoại hoặc email" value={form.identifier} onChangeText={(t) => setForm({ ...form, identifier: t })} error={errors.identifier} autoCapitalize="none" keyboardType="email-address" />
        )}
        <Input label="Mật khẩu" value={form.password} onChangeText={(t) => setForm({ ...form, password: t })} error={errors.password} secureTextEntry onSubmitEditing={() => void submit()} />
        <Button title={mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'} size="lg" loading={loading} onPress={() => void submit()} />
        {googleEnabled ? (
          <Button title="Tiếp tục với Google" variant="outline" size="lg" disabled={loading} onPress={() => void run(async () => {
            const idToken = await googleSignIn().catch(() => { throw new ApiError(0, 'Không đăng nhập được bằng Google'); });
            if (!idToken) throw new ApiError(0, 'Bạn đã huỷ đăng nhập Google');
            return loginWithGoogle(idToken);
          })} />
        ) : null}

        {mode === 'login' ? (
          <>
            <Divider />
            <Button title="Dùng tài khoản demo" variant="secondary" onPress={() => void run(() => login({ identifier: '0909000001', password: 'sangtay123' }))} />
            <T v="caption" tone="tertiary" style={{ textAlign: 'center' }}>0909000001 / sangtay123 – tài khoản có sẵn tin đăng, đơn hàng và tin nhắn</T>
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
