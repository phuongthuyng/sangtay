import { ORDER_STATUS_LABEL, PAYMENT_METHODS, formatDate, formatPrice, type Order } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Package, Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Media } from '@/components/Media';
import { PageTitle } from '@/components/nav';
import { listingHref } from '@/components/ProductCard';
import { Avatar, Badge, Button, Card, EmptyState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useOrders } from '@/lib/queries';

const TONE: Record<Order['status'], 'warning' | 'info' | 'brand-subtle' | 'success' | 'neutral'> = {
  pending_payment: 'warning', paid: 'info', shipping: 'brand-subtle', completed: 'success', cancelled: 'neutral',
};
const STEPS: Order['status'][] = ['paid', 'shipping', 'completed'];

export function OrderCard({ o }: { o: Order }) {
  const qc = useQueryClient();
  const [rating, setRating] = useState(0);
  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown }) => api(`/orders/${o.id}/${path}`, { method: 'POST', body }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['orders'] }); void qc.invalidateQueries({ queryKey: ['me'] }); },
  });
  const stepIdx = STEPS.indexOf(o.status);
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-subtle/50 px-5 py-3 text-body-s">
        <span className="flex items-center gap-2"><Avatar name={o.counterpart.name} src={o.counterpart.avatarUrl} size="xs" />{o.role === 'buyer' ? 'Người bán' : 'Người mua'}: <b>{o.counterpart.name}</b></span>
        <Link to={`/don-hang/${o.id}`} className="text-fg-3 hover:underline">Mã đơn <b className="text-fg">{o.code}</b> · {formatDate(o.createdAt)}</Link>
        <Badge tone={TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
      </div>
      <div className="flex gap-4 p-5">
        <Link to={listingHref(o.listing)}><Media src={o.listing.image} category="dien-thoai" alt="" className="size-20 rounded-md" /></Link>
        <div className="min-w-0 flex-1 space-y-1">
          <Link to={listingHref(o.listing)} className="line-clamp-2 text-label-m hover:underline">{o.listing.title}</Link>
          <p className="text-caption text-fg-3">{PAYMENT_METHODS.find((m) => m.value === o.paymentMethod)?.label ?? 'Ví Sang Tay'} · Giao đến: {o.shippingAddress}</p>
          <p className="text-body-s">Tổng: <b className="text-price">{formatPrice(o.total)}</b></p>
        </div>
      </div>
      {o.status !== 'cancelled' && o.status !== 'pending_payment' && (
        <div className="mx-5 mb-4 flex items-center gap-2">
          {['Đã thanh toán', 'Đang giao', 'Hoàn tất'].map((s, i) => (
            <div key={s} className="flex flex-1 items-center gap-2">
              <span className={cn('flex size-6 items-center justify-center rounded-full text-[11px] font-bold', i <= stepIdx ? 'bg-success text-white' : 'bg-subtle text-fg-3')}>{i <= stepIdx ? <CheckCircle2 className="size-4" /> : i + 1}</span>
              <span className={cn('text-caption', i <= stepIdx ? 'text-fg' : 'text-fg-3')}>{s}</span>
              {i < 2 && <span className={cn('h-0.5 flex-1 rounded', i < stepIdx ? 'bg-success' : 'bg-subtle')} />}
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">
        {o.role === 'buyer' && o.status === 'pending_payment' && <Link to={`/don-hang/${o.id}`}><Button size="sm">Thanh toán</Button></Link>}
        {o.role === 'seller' && o.status === 'paid' && <Button size="sm" loading={act.isPending} onClick={() => act.mutate({ path: 'ship' })}>Xác nhận đã gửi hàng</Button>}
        {o.role === 'buyer' && (o.status === 'paid' || o.status === 'shipping') && <Button size="sm" loading={act.isPending} onClick={() => act.mutate({ path: 'complete' })}>Đã nhận hàng</Button>}
        {(o.status === 'pending_payment' || o.status === 'paid') && <Button size="sm" variant="outline" onClick={() => confirm('Huỷ đơn hàng này?') && act.mutate({ path: 'cancel' })}>Huỷ đơn</Button>}
        {o.role === 'buyer' && o.status === 'completed' && (
          <div className="flex items-center gap-2">
            <span className="text-caption text-fg-3">Đánh giá người bán:</span>
            {[1, 2, 3, 4, 5].map((i) => <button key={i} onClick={() => setRating(i)} aria-label={`${i} sao`}><Star className={cn('size-5', i <= rating ? 'fill-accent text-accent' : 'text-muted')} /></button>)}
            <Button size="sm" variant="secondary" disabled={!rating} loading={act.isPending} onClick={() => act.mutate({ path: 'review', body: { rating } })}>Gửi</Button>
          </div>
        )}
      </div>
      {act.error && <p className="px-5 pb-3 text-caption text-danger-fg">{(act.error as Error).message}</p>}
    </Card>
  );
}

export default function Orders() {
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');
  const { data, isLoading } = useOrders(role);
  return (
    <div className="container-page max-w-4xl py-6">
      <PageTitle sub="Theo dõi trạng thái thanh toán và giao hàng">Đơn hàng của tôi</PageTitle>
      <div className="mb-4 inline-grid grid-cols-2 rounded-md bg-subtle p-1">
        {(['buyer', 'seller'] as const).map((r) => (
          <button key={r} onClick={() => setRole(r)} className={cn('h-9 rounded-sm px-6 text-label-m', role === r ? 'bg-surface shadow-sm' : 'text-fg-2')}>{r === 'buyer' ? 'Đơn mua' : 'Đơn bán'}</button>
        ))}
      </div>
      {isLoading ? <div className="flex justify-center py-12"><Spinner /></div> : !data?.length ? (
        <Card><EmptyState icon={<Package className="size-7" />} title="Chưa có đơn hàng" desc={role === 'buyer' ? 'Chọn “Mua ngay” ở các tin có biểu tượng Mua qua Sang Tay.' : 'Bật “Mua ngay” khi đăng tin để nhận đơn qua Sang Tay.'} /></Card>
      ) : <div className="space-y-4">{data.map((o) => <OrderCard key={o.id} o={o} />)}</div>}
    </div>
  );
}
