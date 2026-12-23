import { orderStatusLabel, PAYMENT_METHODS, formatDate, formatPrice, type BankTransferInfo, type Order } from '@sangtay/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { CheckCircle2, Copy, CreditCard, XCircle } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { AuthGate } from '@/components/AuthGate';
import { OrderCard } from '@/components/OrderCard';
import { Button, Divider, Loading, Row, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useFeatures, useOrder } from '@/lib/queries';
import { radius, spacing, useColors } from '@/lib/theme';

export default function OrderScreen() {
  return <AuthGate><OrderDetail /></AuthGate>;
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [ok, setOk] = useState(false);
  return (
    <Pressable onPress={() => { void Clipboard.setStringAsync(value); setOk(true); setTimeout(() => setOk(false), 1500); }}>
      <Row style={{ justifyContent: 'space-between', paddingVertical: 8 }}>
        <T v="small" tone="tertiary">{label}</T>
        <Row gap={6}><T v="smallM">{value}</T>{ok ? <CheckCircle2 size={16} color="#12b76a" /> : <Copy size={16} color="#98a2b3" />}</Row>
      </Row>
    </Pressable>
  );
}

function BankTransfer({ o }: { o: Order }) {
  const c = useColors();
  const q = useQuery({ queryKey: ['bank-transfer', o.id], queryFn: () => api<BankTransferInfo>(`/orders/${o.id}/bank-transfer`), retry: false });
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <T v="small" tone="danger">{(q.error as Error)?.message ?? 'Không lấy được thông tin chuyển khoản'}</T>;
  const b = q.data;
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ alignItems: 'center', backgroundColor: '#fff', borderRadius: radius.lg, padding: spacing.sm, borderWidth: 1, borderColor: c.borderDefault }}>
        <Image source={{ uri: b.qrUrl }} style={{ width: 260, height: 300 }} contentFit="contain" />
      </View>
      <T v="caption" tone="tertiary" style={{ textAlign: 'center' }}>Mở app ngân hàng → Quét QR. Chạm vào từng dòng để sao chép.</T>
      <CopyRow label="Ngân hàng" value={b.bankId} />
      <CopyRow label="Số tài khoản" value={b.accountNo} />
      <Row style={{ justifyContent: 'space-between', paddingVertical: 8 }}><T v="small" tone="tertiary">Chủ tài khoản</T><T v="smallM">{b.accountName}</T></Row>
      <CopyRow label="Số tiền" value={String(b.amount)} />
      <CopyRow label="Nội dung" value={b.content} />
    </View>
  );
}

function OrderDetail() {
  const c = useColors();
  const qc = useQueryClient();
  const { id, payment, message } = useLocalSearchParams<{ id: string; payment?: string; message?: string }>();
  const features = useFeatures();
  const order = useOrder(id);
  const o = order.data;
  const waiting = o?.status === 'pending_payment' && o.role === 'buyer';
  const refresh = () => void qc.invalidateQueries({ queryKey: ['orders'] });

  // Đang chờ thanh toán: hỏi lại mỗi 5 giây (IPN VNPay / webhook ngân hàng cập nhật ở server)
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [waiting]); // eslint-disable-line react-hooks/exhaustive-deps

  const vnpay = useMutation({
    mutationFn: async () => {
      const returnTo = Linking.createURL(`order/${id}`);
      const { payUrl } = await api<{ payUrl: string }>(`/orders/${id}/vnpay`, { body: { client: 'app', returnTo } });
      const r = await WebBrowser.openAuthSessionAsync(payUrl, returnTo);
      if (r.type === 'success') {
        const { queryParams } = Linking.parse(r.url);
        if (queryParams?.payment === 'success') Alert.alert('Thanh toán thành công', 'Người bán sẽ sớm gửi hàng cho bạn.');
        else Alert.alert('Thanh toán chưa thành công', String(queryParams?.message ?? 'Vui lòng thử lại.'));
      }
    },
    onSettled: refresh,
    onError: (e) => Alert.alert('Không mở được VNPay', e instanceof ApiError ? e.message : 'Có lỗi xảy ra'),
  });
  const demoPay = useMutation({ mutationFn: () => api(`/orders/${id}/pay`, { method: 'POST' }), onSettled: refresh });

  if (order.isLoading || !o) return <Loading />;
  const method = PAYMENT_METHODS.find((m) => m.value === o.paymentMethod)?.label ?? 'Ví Sang Tay';
  const box = { backgroundColor: c.bgSurface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.borderDefault, padding: spacing.lg, gap: spacing.sm } as const;

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 48 }}>
      {payment ? (
        <Row style={{ padding: spacing.md, borderRadius: radius.md, backgroundColor: payment === 'success' ? c.bgSuccessSubtle : c.bgDangerSubtle }}>
          {payment === 'success' ? <CheckCircle2 size={20} color={c.success} /> : <XCircle size={20} color={c.textDanger} />}
          <T v="smallM" style={{ flex: 1 }}>{payment === 'success' ? 'Thanh toán thành công' : message || 'Thanh toán chưa thành công'}</T>
        </Row>
      ) : null}

      {waiting ? (
        <View style={box}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="h3">Thanh toán đơn {o.code}</T>
            <T v="price" tone="price">{formatPrice(o.total)}</T>
          </Row>
          <T v="caption" tone="tertiary">Đơn tự huỷ nếu chưa thanh toán sau 30 phút ({formatDate(o.createdAt)}).</T>
          {o.paymentMethod === 'vnpay' && features.vnpay ? (
            <Button title="Thanh toán qua VNPay" icon={<CreditCard size={18} color={c.textOnBrand} />} size="lg" loading={vnpay.isPending} onPress={() => vnpay.mutate()} />
          ) : null}
          {o.paymentMethod === 'bank' && features.vietqr ? <BankTransfer o={o} /> : null}
          {features.demoPayments ? (
            <>
              <Divider />
              <T v="caption" tone="tertiary">Chế độ demo: mô phỏng thanh toán thành công.</T>
              <Button title="Mô phỏng đã thanh toán" variant="outline" size="sm" loading={demoPay.isPending} onPress={() => demoPay.mutate()} />
            </>
          ) : null}
        </View>
      ) : null}

      <OrderCard o={o} />

      <View style={box}>
        {[
          ['Trạng thái', orderStatusLabel(o)],
          ['Thanh toán', method],
          ['Người nhận', `${o.shippingName} · ${o.shippingPhone}`],
          ['Địa chỉ', o.shippingAddress],
          ...(o.trackingCode ? [['Mã vận đơn', [o.carrier, o.trackingCode].filter(Boolean).join(' · ')]] : []),
          ...(o.cancelReason ? [['Lý do huỷ', o.cancelReason]] : []),
          ...(o.paidAt ? [['Thanh toán lúc', formatDate(o.paidAt)]] : []),
          ...(o.paymentRef ? [['Mã giao dịch', o.paymentRef]] : []),
        ].map(([k, v]) => (
          <Row key={k} style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <T v="small" tone="tertiary">{k}</T>
            <T v="small" style={{ flex: 1, textAlign: 'right' }}>{v}</T>
          </Row>
        ))}
      </View>
    </ScrollView>
  );
}
