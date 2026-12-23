import { orderStatusLabel, PAYMENT_METHODS, formatDate, formatPrice, type Order } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Check, Star } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Media } from '@/components/Media';
import { Avatar, Badge, Button, Row, T } from '@/components/ui';
import { api } from '@/lib/api';
import { radius, spacing, useColors } from '@/lib/theme';

const STEPS = ['paid', 'shipping', 'completed'];
const TONE = { pending_payment: 'warning', paid: 'info', shipping: 'info', disputed: 'warning', completed: 'success', cancelled: 'neutral' } as const;

export function OrderCard({ o }: { o: Order }) {
  const c = useColors();
  const qc = useQueryClient();
  const [rating, setRating] = useState(0);
  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown }) => api(`/orders/${o.id}/${path}`, { method: 'POST', body }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['orders'] }); void qc.invalidateQueries({ queryKey: ['me'] }); },
    onError: (e) => Alert.alert('Không thực hiện được', (e as Error).message),
  });
  const stepIdx = STEPS.indexOf(o.status === 'disputed' ? 'shipping' : o.status);
  return (
    <View style={{ backgroundColor: c.bgSurface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.borderDefault, overflow: 'hidden' }}>
      <Row style={{ justifyContent: 'space-between', padding: spacing.md, backgroundColor: c.bgSubtle }}>
        <Row gap={6}>
          <Avatar name={o.counterpart.name} url={o.counterpart.avatarUrl} size={22} />
          <T v="smallM">{o.counterpart.name}</T>
        </Row>
        <Badge label={orderStatusLabel(o)} tone={TONE[o.status]} />
      </Row>
      <Pressable onPress={() => router.push({ pathname: '/listing/[id]', params: { id: o.listing.id } })} style={{ flexDirection: 'row', gap: spacing.md, padding: spacing.md }}>
        <Media url={o.listing.image} style={{ width: 72, height: 72, borderRadius: radius.md }} iconSize={22} />
        <View style={{ flex: 1, gap: 2 }}>
          <T v="smallM" numberOfLines={2}>{o.listing.title}</T>
          <T v="caption" tone="tertiary" onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })}>{o.code} · {formatDate(o.createdAt)} · {PAYMENT_METHODS.find((m) => m.value === o.paymentMethod)?.label ?? 'Ví Sang Tay'}</T>
          <T v="small">Tổng: <T v="price" tone="price">{formatPrice(o.total)}</T></T>
        </View>
      </Pressable>
      {o.status !== 'cancelled' && o.status !== 'pending_payment' ? (
        <Row style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
          {[o.paymentMethod === 'cod' ? 'Đã xác nhận' : 'Đã thanh toán', 'Đang giao', 'Hoàn tất'].map((s, i) => (
            <Row key={s} gap={4} style={{ flex: 1 }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: i <= stepIdx ? c.success : c.bgSubtle, alignItems: 'center', justifyContent: 'center' }}>
                {i <= stepIdx ? <Check size={12} color="#fff" strokeWidth={3} /> : <T v="caption" tone="tertiary">{i + 1}</T>}
              </View>
              <T v="caption" tone={i <= stepIdx ? 'primary' : 'tertiary'} numberOfLines={1} style={{ flexShrink: 1 }}>{s}</T>
            </Row>
          ))}
        </Row>
      ) : null}
      <Row style={{ justifyContent: 'flex-end', flexWrap: 'wrap', padding: spacing.md, borderTopWidth: 1, borderColor: c.borderDefault }}>
        {o.role === 'buyer' && o.status === 'pending_payment' ? <Button title="Thanh toán" size="sm" onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })} /> : null}
        {o.role === 'seller' && o.status === 'paid' ? <Button title="Xác nhận đã gửi hàng" size="sm" loading={act.isPending} onPress={() => act.mutate({ path: 'ship' })} /> : null}
        {o.role === 'buyer' && (o.status === 'shipping' || (o.status === 'paid' && o.deliveryMethod === 'meetup')) ? <Button title="Đã nhận hàng" size="sm" loading={act.isPending} onPress={() => act.mutate({ path: 'complete' })} /> : null}
        {o.status === 'pending_payment' || o.status === 'paid' ? (
          <Button title="Huỷ đơn" size="sm" variant="outline" onPress={() => Alert.alert('Huỷ đơn hàng này?', undefined, [{ text: 'Không', style: 'cancel' }, { text: 'Huỷ đơn', style: 'destructive', onPress: () => act.mutate({ path: 'cancel' }) }])} />
        ) : null}
        {o.role === 'buyer' && o.status === 'completed' && !o.reviewed ? (
          <Row>
            {[1, 2, 3, 4, 5].map((i) => (
              <Pressable key={i} onPress={() => setRating(i)} hitSlop={4}><Star size={22} color="#fdb022" fill={i <= rating ? '#fdb022' : 'transparent'} /></Pressable>
            ))}
            <Button title="Đánh giá" size="sm" variant="secondary" disabled={!rating} loading={act.isPending} onPress={() => act.mutate({ path: 'review', body: { rating } })} />
          </Row>
        ) : null}
      </Row>
    </View>
  );
}
