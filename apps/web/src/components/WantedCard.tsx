import { categoryBySlug, formatPrice, formatPriceShort, timeAgo, type WantedPost } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, HandHeart, MapPin, Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useMyListings } from '@/lib/queries';
import { CategoryIcon } from './CategoryIcon';
import { Media } from './Media';
import { toastError, toast } from './Toaster';
import { Avatar, Badge, Button, Card, EmptyState, Modal, Radio, Spinner, Textarea } from './ui';

function OfferListingDialog({ post, onClose }: { post: WantedPost; onClose: () => void }) {
  const nav = useNavigate();
  const mine = useMyListings('active');
  const [listingId, setListingId] = useState('');
  const [message, setMessage] = useState('');
  const send = useMutation({
    mutationFn: () => api<{ id: string }>(`/wanted/${post.id}/offers`, { body: { listingId, message: message.trim() || undefined } }),
    onSuccess: (c) => nav(`/chat/${c.id}`),
    onError: toastError,
  });
  const sorted = [...(mine.data ?? [])].sort((a, b) => Number(b.category === post.category) - Number(a.category === post.category));
  return (
    <Modal title="Chào món đồ của bạn" onClose={onClose}>
      <p className="mb-3 text-body-s text-fg-2">{post.user.name} đang tìm: <b>{post.title}</b></p>
      {mine.isLoading ? <div className="flex justify-center py-6"><Spinner /></div> : !sorted.length ? (
        <EmptyState icon={<Plus className="size-7" />} title="Bạn chưa có tin đang bán" desc="Đăng món đồ trước, rồi quay lại chào cho người cần." action={<Button onClick={() => nav(`/dang-tin?category=${post.category}`)}>Đăng tin</Button>} />
      ) : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
          <div role="radiogroup" aria-label="Chọn tin" className="max-h-64 space-y-1 overflow-y-auto">
            {sorted.map((l) => (
              <button key={l.id} type="button" role="radio" aria-checked={listingId === l.id} onClick={() => setListingId(l.id)} className="flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-subtle">
                <Radio checked={listingId === l.id} /><Media src={l.image} category={l.category} alt="" className="size-12 shrink-0 rounded-md" iconSize={16} />
                <span className="min-w-0 flex-1"><span className="block truncate text-label-m">{l.title}</span><span className="text-price-s text-price">{formatPrice(l.price)}</span></span>
              </button>
            ))}
          </div>
          <Textarea rows={2} maxLength={500} className="min-h-0" placeholder="Lời nhắn (không bắt buộc)" value={message} onChange={(e) => setMessage(e.target.value)} />
          <Button block size="lg" type="submit" disabled={!listingId} loading={send.isPending}>Gửi cho {post.user.name}</Button>
        </form>
      )}
    </Modal>
  );
}

export function WantedCard({ post: p, className }: { post: WantedPost; className?: string }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [offering, setOffering] = useState(false);
  const cat = categoryBySlug(p.category);
  const mine = user?.id === p.user.id;
  const act = useMutation({
    mutationFn: ({ path = '', method }: { path?: string; method: string }) => api(`/wanted/${p.id}${path}`, { method }),
    onSuccess: () => { toast('Đã cập nhật'); void qc.invalidateQueries({ queryKey: ['wanted'] }); },
    onError: toastError,
  });
  return (
    <Card className={cn('flex flex-col gap-3 p-5 transition hover:shadow-md', className)}>
      <div className="flex items-start gap-3">
        <span className="cat-tint flex size-11 shrink-0 items-center justify-center rounded-md" style={{ '--tint-a': cat?.tint[0], '--tint-b': cat?.tint[1] } as React.CSSProperties}><CategoryIcon name={cat?.icon ?? ''} className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-label-l">{p.title}</h3>
          <p className="text-body-s text-fg-2">{p.maxPrice ? <>Tối đa <b className="text-success-fg">{formatPriceShort(p.maxPrice)}</b></> : 'Giá thoả thuận'}</p>
        </div>
        {p.status === 'closed' && <Badge>Đã đóng</Badge>}
      </div>
      {p.description && <p className="line-clamp-2 text-body-s text-fg-2">{p.description}</p>}
      <p className="flex items-center gap-1.5 text-caption text-fg-3"><MapPin className="size-3.5 shrink-0" /><span className="truncate">{p.district ? `${p.district}, ${p.province}` : p.province}</span><span className="shrink-0">• {timeAgo(p.createdAt)}</span></p>
      <div className="mt-auto flex flex-wrap items-center justify-end gap-2 border-t border-line pt-3">
        <Avatar name={p.user.name} src={p.user.avatarUrl} size="sm" />
        <span className="flex min-w-0 flex-1 items-center gap-1 text-label-s"><span className="truncate">{mine ? 'Bạn' : p.user.name}</span>{p.user.verified && <BadgeCheck className="size-3.5 shrink-0 text-link" aria-label="Đã xác thực" />}</span>
        {mine ? (
          <>
            {p.offerCount > 0 && <span className="text-caption text-fg-2">{p.offerCount} người chào</span>}
            {p.status === 'open' && <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate({ path: '/close', method: 'POST' })}>Đã mua được</Button>}
            {p.status === 'closed' && <Button size="sm" variant="ghost" disabled={act.isPending} onClick={() => act.mutate({ method: 'DELETE' })}>Xoá</Button>}
          </>
        ) : <Button size="sm" variant="secondary" icon={<HandHeart className="size-4" />} onClick={() => (user ? setOffering(true) : nav('/dang-nhap', { state: { from: '/can-mua' } }))}>Tôi có món này</Button>}
      </div>
      {offering && <OfferListingDialog post={p} onClose={() => setOffering(false)} />}
    </Card>
  );
}
