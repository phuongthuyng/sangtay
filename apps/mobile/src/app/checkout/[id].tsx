import { PAYMENT_METHODS, SHIPPING_FEE, formatPrice, serviceFee, type Order, type PaymentMethod } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Banknote, Wallet, CheckCircle2, CreditCard, QrCode, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthGate } from '@/components/AuthGate';
import { Media } from '@/components/Media';
import { Button, Divider, Input, Loading, Row, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFeatures, useListing } from '@/lib/queries';
import { radius, spacing, useColors } from '@/lib/theme';

const ICONS = { vnpay: CreditCard, bank: QrCode, cod: Banknote, Wallet, wallet: Wallet } as const;

export default function CheckoutScreen() {
  return <AuthGate><Checkout /></AuthGate>;
}

function Checkout() {
  const c = useColors();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const listing = useListing(id);
  const features = useFeatures();
  const [method, setMethod] = useState<PaymentMethod>('vnpay');
  const l = listing.data;
  const fee = serviceFee(l?.price ?? 0, method);
  const total = (l?.price ?? 0) + SHIPPING_FEE + fee;
  const available = (m: PaymentMethod) => m === 'wallet' ? (user?.walletBalance ?? 0) >= total : m === 'cod' || features.demoPayments || (m === 'vnpay' ? features.vnpay : features.vietqr);
  const [form, setForm] = useState({ shippingName: user?.name ?? '', shippingPhone: user?.phone ?? '', shippingAddress: '', note: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const order = useMutation({
    mutationFn: () => api<Order>('/orders', { body: { listingId: id, paymentMethod: method, ...form, note: form.note || undefined } }),
    onSuccess: (o) => {
      void qc.invalidateQueries();
      if (o.status === 'pending_payment') {
        // VNPay / VietQR: sang màn chi tiết đơn để thanh toán
        router.replace({ pathname: '/order/[id]', params: { id: o.id } });
        return;
      }
      Alert.alert('Đặt hàng thành công 🎉', `Mã đơn ${o.code}. Người bán sẽ sớm gửi hàng cho bạn.`);
      router.replace('/orders');
    },
    onError: (e) => {
      if (e instanceof ApiError) {
        setErrors(e.details ?? {});
        if (!e.details) Alert.alert('Không đặt được hàng', e.message);
      }
    },
  });

  if (listing.isLoading) return <Loading />;
  if (!l) return null;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
        <Row gap={12} style={{ backgroundColor: c.bgSurface, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: c.borderDefault }}>
          <Media url={l.image} category={l.category} style={{ width: 64, height: 64, borderRadius: radius.md }} iconSize={20} />
          <View style={{ flex: 1 }}>
            <T v="smallM" numberOfLines={2}>{l.title}</T>
            <T v="price" tone="price">{formatPrice(l.price)}</T>
            <T v="caption" tone="tertiary">Người bán: {l.seller.name}</T>
          </View>
        </Row>

        <View style={{ gap: spacing.md }}>
          <T v="h3">Thông tin nhận hàng</T>
          <Input label="Họ tên người nhận" value={form.shippingName} onChangeText={(t) => setForm({ ...form, shippingName: t })} error={errors.shippingName} />
          <Input label="Số điện thoại" keyboardType="phone-pad" value={form.shippingPhone} onChangeText={(t) => setForm({ ...form, shippingPhone: t })} error={errors.shippingPhone} />
          <Input label="Địa chỉ" placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh" value={form.shippingAddress} onChangeText={(t) => setForm({ ...form, shippingAddress: t })} error={errors.shippingAddress} />
          <Input label="Ghi chú (không bắt buộc)" value={form.note} onChangeText={(t) => setForm({ ...form, note: t })} />
        </View>

        <View style={{ gap: spacing.sm }}>
          <T v="h3">Phương thức thanh toán</T>
          {PAYMENT_METHODS.map((m) => {
            const Icon = ICONS[m.value];
            const active = method === m.value;
            const off = !available(m.value);
            return (
              <Pressable key={m.value} disabled={off} onPress={() => setMethod(m.value)} style={{ opacity: off ? 0.5 : 1,  flexDirection: 'row', alignItems: 'center', gap: 12, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1.5, borderColor: active ? c.borderBrand : c.borderDefault, backgroundColor: active ? c.bgBrandSubtle : c.bgSurface }}>
                <Icon size={22} color={active ? c.textBrand : c.textSecondary} />
                <View style={{ flex: 1 }}>
                  <T v="bodyM">{m.label}</T>
                  <T v="caption" tone="tertiary">{off ? 'Tạm chưa hỗ trợ' : m.hint}</T>
                </View>
                {active ? <CheckCircle2 size={20} color={c.textBrand} /> : null}
              </Pressable>
            );
          })}
        </View>

        <View style={{ backgroundColor: c.bgSurface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, borderWidth: 1, borderColor: c.borderDefault }}>
          {[['Giá sản phẩm', l.price], ['Phí giao hàng', SHIPPING_FEE], ['Phí đảm bảo (1%)', fee]].map(([k, v]) => (
            <Row key={k} style={{ justifyContent: 'space-between' }}><T v="small" tone="secondary">{k}</T><T v="smallM">{formatPrice(Number(v))}</T></Row>
          ))}
          <Divider />
          <Row style={{ justifyContent: 'space-between' }}><T v="h3">Tổng thanh toán</T><T v="priceL" tone="price">{formatPrice(total)}</T></Row>
        </View>
        <Row gap={8}>
          <ShieldCheck size={18} color={c.success} />
          <T v="caption" tone="secondary" style={{ flex: 1 }}>Sang Tay giữ tiền đến khi bạn bấm “Đã nhận hàng”. Hoàn tiền 100% nếu người bán không giao.</T>
        </Row>
      </ScrollView>
      <SafeAreaView edges={['bottom']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.bgSurface, borderTopWidth: 1, borderColor: c.borderDefault }}>
        <Row style={{ padding: spacing.md, justifyContent: 'space-between' }}>
          <View>
            <T v="caption" tone="tertiary">Tổng cộng</T>
            <T v="price" tone="price">{formatPrice(total)}</T>
          </View>
          <Button title="Đặt hàng" size="lg" loading={order.isPending} onPress={() => order.mutate()} style={{ minWidth: 160 }} />
        </Row>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}
