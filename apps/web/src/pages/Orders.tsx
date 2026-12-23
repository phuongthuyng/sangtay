import { ORDER_STATUS_LABEL, PAYMENT_METHODS, formatDate, formatPrice, type Conversation, type Order } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Package, Star } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Media } from '@/components/Media';
import { PageTitle } from '@/components/nav';
import { OrderSteps } from '@/components/OrderSteps';
import { listingHref } from '@/components/ProductCard';
import { toast, toastError } from '@/components/Toaster';
import { Avatar, Badge, Button, Card, EmptyState, Modal, Spinner, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useOrders } from '@/lib/queries';

const TONE: Record<Order['status'], 'warning' | 'info' | 'brand-subtle' | 'success' | 'danger' | 'neutral'> = {
  pending_payment: 'warning', paid: 'info', shipping: 'brand-subtle', disputed: 'danger', completed: 'success', cancelled: 'neutral',
};

function ReviewDialog({ o, onClose }: { o: Order; onClose: () => void }) {
  const qc = useQueryClient();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const send = useMutation({
    mutationFn: () => api(`/orders/${o.id}/review`, { body: { rating, comment: comment || undefined } }),
    onSuccess: () => { toast('Cảm ơn bạn đã đánh giá'); void qc.invalidateQueries(); onClose(); },
    onError: toastError,
  });
  return (
    <Modal title={`Đánh giá ${o.counterpart.name}`} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
        <div className="flex justify-center gap-2">
          {[1, 2, 3, 4, 5].map((i) => <button key={i} type="button" onClick={() => setRating(i)} aria-label={`${i} sao`} aria-pressed={i === rating}><Star className={cn('size-9', i <= rating ? 'fill-accent text-accent' : 'text-line-strong')} /></button>)}
        </div>
        <Textarea rows={3} maxLength={500} className="min-h-24" placeholder="Hàng có đúng mô tả không? Người bán phản hồi thế nào?" value={comment} onChange={(e) => setComment(e.target.value)} />
        <Button block size="lg" type="submit" loading={send.isPending}>Gửi đánh giá</Button>
      </form>
    </Modal>
  );
}

export function OrderCard({ o }: { o: Order }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [reviewing, setReviewing] = useState(false);
  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown }) => api(`/orders/${o.id}/${path}`, { method: 'POST', body }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['orders'] }); void qc.invalidateQueries({ queryKey: ['me'] }); },
  });
  const chat = useMutation({
    mutationFn: () => api<Conversation>('/conversations', { body: { listingId: o.listing.id } }),
    onSuccess: (c) => { void qc.invalidateQueries({ queryKey: ['conversations'] }); nav(`/chat/${c.id}`); },
    onError: toastError,
  });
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
          <p className="text-caption text-fg-3">{PAYMENT_METHODS.find((m) => m.value === o.paymentMethod)?.label ?? 'Ví Sang Tay'} · {o.deliveryMethod === 'meetup' ? '' : 'Giao đến: '}{o.shippingAddress}</p>
          <p className="text-body-s">Tổng: <b className="text-price">{formatPrice(o.total)}</b></p>
        </div>
      </div>
      {o.status !== 'cancelled' && <div className="px-5 pb-5"><OrderSteps order={o} /></div>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">
        {o.role === 'buyer' && o.status === 'pending_payment' && <Link to={`/don-hang/${o.id}`}><Button size="sm">Thanh toán</Button></Link>}
        {o.role === 'seller' && o.status === 'paid' && <Button size="sm" loading={act.isPending} onClick={() => act.mutate({ path: 'ship' })}>Xác nhận đã gửi hàng</Button>}
        {o.role === 'buyer' && (o.status === 'paid' || o.status === 'shipping') && <Button size="sm" loading={act.isPending} onClick={() => act.mutate({ path: 'complete' })}>Đã nhận hàng</Button>}
        {(o.status === 'pending_payment' || o.status === 'paid') && <Button size="sm" variant="outline" onClick={() => confirm('Huỷ đơn hàng này?') && act.mutate({ path: 'cancel' })}>Huỷ đơn</Button>}
        {o.role === 'buyer' && o.status === 'completed' && !o.reviewed && <Button size="sm" icon={<Star className="size-4" />} onClick={() => setReviewing(true)}>Đánh giá</Button>}
        {o.role === 'buyer' && <Button size="sm" variant="outline" loading={chat.isPending} icon={<MessageCircle className="size-4" />} onClick={() => chat.mutate()}>Nhắn người bán</Button>}
      </div>
      {act.error && <p className="px-5 pb-3 text-caption text-danger-fg">{(act.error as Error).message}</p>}
      {reviewing && <ReviewDialog o={o} onClose={() => setReviewing(false)} />}
    </Card>
  );
}

const FILTERS = [
  ['all', 'Tất cả', null], ['pay', 'Chờ thanh toán', 'pending_payment'], ['ship', 'Chờ giao', 'paid'], ['way', 'Đang giao', 'shipping'], ['done', 'Hoàn tất', 'completed'], ['cancel', 'Đã huỷ', 'cancelled'],
] as const;

export default function Orders() {
  const [params] = useSearchParams();
  const role = params.get('loai') === 'ban' ? 'seller' : 'buyer';
  const { data, isLoading } = useOrders(role);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const status = FILTERS.find(([k]) => k === filter)![2];
  const list = data?.filter((o) => !status || o.status === status) ?? [];
  return (
    <>
      <PageTitle sub="Theo dõi trạng thái thanh toán và giao hàng">{role === 'buyer' ? 'Đơn mua' : 'Đơn bán'}</PageTitle>
      <div className="mb-4 grid grid-cols-2 rounded-lg bg-muted/60 p-1 lg:hidden">
        {(['buyer', 'seller'] as const).map((r) => (
          <Link key={r} to={r === 'buyer' ? '/don-hang' : '/don-hang?loai=ban'} className={cn('flex h-9 items-center justify-center rounded-md text-label-m', role === r ? 'bg-surface shadow-sm' : 'text-fg-2')}>{r === 'buyer' ? 'Đơn mua' : 'Đơn bán'}</Link>
        ))}
      </div>
      <div className="mb-4 flex gap-6 overflow-x-auto border-b border-line scrollbar-none" role="tablist">
        {FILTERS.map(([k, label, st]) => {
          const n = st ? data?.filter((o) => o.status === st).length : data?.length;
          return <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={cn('shrink-0 border-b-[3px] pb-3 text-label-m', filter === k ? 'border-brand text-fg-brand' : 'border-transparent text-fg-2 hover:text-fg')}>{label}{Boolean(n) && ` (${n})`}</button>;
        })}
      </div>
      {isLoading ? <div className="flex justify-center py-12"><Spinner /></div> : !list.length ? (
        <Card><EmptyState icon={<Package className="size-7" />} title="Chưa có đơn hàng" desc={role === 'buyer' ? 'Chọn “Mua ngay” ở các tin có hỗ trợ Mua qua Sang Tay.' : 'Bật “Bán qua Sang Tay” khi đăng tin để nhận đơn.'} /></Card>
      ) : <div className="space-y-4">{list.map((o) => <OrderCard key={o.id} o={o} />)}</div>}
    </>
  );
}
