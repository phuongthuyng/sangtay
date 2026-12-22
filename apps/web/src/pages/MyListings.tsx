import { LISTING_STATUS_LABEL, formatPrice } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Heart, MessageCircle, MoreHorizontal, Pencil, Plus, RefreshCw, Store, Trash2, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Media } from '@/components/Media';
import { PageTitle } from '@/components/nav';
import { listingHref } from '@/components/ProductCard';
import { Avatar, Badge, Button, Card, EmptyState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useMyListings, useMyStats, type MyListing } from '@/lib/queries';

const TABS = [['active', 'Đang hiển thị'], ['expired', 'Hết hạn'], ['sold', 'Đã bán'], ['hidden', 'Đã ẩn']] as const;
type Tab = (typeof TABS)[number][0];

function Row({ l, tab }: { l: MyListing; tab: Tab }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [menu, setMenu] = useState(false);
  const act = useMutation({
    mutationFn: ({ path, method = 'POST', body }: { path: string; method?: string; body?: unknown }) => api(`/listings/${l.id}${path}`, { method, body }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['my-listings'] }),
  });
  const daysLeft = Math.ceil((new Date(l.expiresAt).getTime() - Date.now()) / 864e5);
  return (
    <div className="flex gap-4 p-4">
      <Link to={listingHref(l)} className="shrink-0"><Media src={l.image} category={l.category} alt={l.title} className="size-24 rounded-md sm:size-28" /></Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start gap-2">
          <Link to={listingHref(l)} className="line-clamp-2 flex-1 text-label-l hover:underline">{l.title}</Link>
          <div className="relative">
            <button onClick={() => setMenu((m) => !m)} className="flex size-8 items-center justify-center rounded-full hover:bg-subtle" aria-label="Thêm thao tác"><MoreHorizontal className="size-4" /></button>
            {menu && (
              <div className="absolute right-0 top-9 z-20 w-48 rounded-md border border-line bg-surface p-1 shadow-lg" onMouseLeave={() => setMenu(false)}>
                {tab === 'active' && <button className="flex w-full items-center gap-2 rounded-sm px-3 py-2 hover:bg-subtle" onClick={() => act.mutate({ path: '/status', method: 'PATCH', body: { status: 'hidden' } })}><EyeOff className="size-4" />Ẩn tin</button>}
                {tab === 'hidden' && <button className="flex w-full items-center gap-2 rounded-sm px-3 py-2 hover:bg-subtle" onClick={() => act.mutate({ path: '/status', method: 'PATCH', body: { status: 'active' } })}><Eye className="size-4" />Hiện lại</button>}
                {tab !== 'sold' && <button className="flex w-full items-center gap-2 rounded-sm px-3 py-2 hover:bg-subtle" onClick={() => act.mutate({ path: '/status', method: 'PATCH', body: { status: 'sold' } })}><CheckCircle2 className="size-4" />Đã bán</button>}
                <button className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-danger-fg hover:bg-danger-subtle" onClick={() => confirm('Xoá tin này?') && act.mutate({ path: '', method: 'DELETE' })}><Trash2 className="size-4" />Xoá tin</button>
              </div>
            )}
          </div>
        </div>
        <p className="text-price-s text-price">{formatPrice(l.price)}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-fg-3">
          <span className="flex items-center gap-1"><Eye className="size-3.5" />{l.views} lượt xem</span>
          <span className="flex items-center gap-1"><Heart className="size-3.5" />{l.favoriteCount} lưu</span>
          <span className="flex items-center gap-1"><MessageCircle className="size-3.5" />{l.chatCount} chat</span>
          {tab === 'active' && <span className={cn(daysLeft <= 7 && 'font-semibold text-warning-fg')}>Còn {daysLeft} ngày</span>}
        </div>
        <div className="mt-auto flex flex-wrap gap-2 pt-2">
          {tab !== 'sold' && <Button size="sm" variant="outline" icon={<Pencil className="size-3.5" />} onClick={() => nav(`/dang-tin/${l.id}`)}>Sửa tin</Button>}
          {(tab === 'active' || tab === 'expired') && <Button size="sm" variant="secondary" loading={act.isPending} icon={<RefreshCw className="size-3.5" />} onClick={() => act.mutate({ path: '/renew' })}>{tab === 'expired' ? 'Gia hạn tin' : 'Đẩy tin lên đầu'}</Button>}
          {l.isPriority && <Badge tone="brand">Tin ưu tiên</Badge>}
        </div>
      </div>
    </div>
  );
}

export default function MyListings() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('active');
  const stats = useMyStats();
  const { data, isLoading } = useMyListings(tab);
  const nav = useNavigate();
  if (!user) return null;
  return (
    <div className="container-page py-6">
      <PageTitle action={<Button icon={<Plus className="size-4" />} onClick={() => nav('/dang-tin')}>Đăng tin mới</Button>}>Quản lý tin đăng</PageTitle>
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <Card className="space-y-4 self-start p-5">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} src={user.avatarUrl} size="lg" />
            <div><p className="text-label-l">{user.name}</p><Link to={`/nguoi-ban/${user.id}`} className="text-caption text-link">Xem trang cá nhân</Link></div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-md bg-subtle p-3"><p className="text-h3">{stats.data?.active ?? '–'}</p><p className="text-caption text-fg-3">Đang hiển thị</p></div>
            <div className="rounded-md bg-subtle p-3"><p className="text-h3">{stats.data?.totalViews.toLocaleString('vi-VN') ?? '–'}</p><p className="text-caption text-fg-3">Lượt xem</p></div>
          </div>
          <div className="rounded-md bg-brand-subtle p-4 text-body-s">
            <p className="font-semibold text-fg-brand">Ví Sang Tay</p>
            <p className="text-h3">{user.walletBalance.toLocaleString('vi-VN')} đ</p>
            <Link to="/don-hang" className="text-caption text-link">Xem đơn mua / bán →</Link>
          </div>
        </Card>
        <Card className="min-w-0">
          <div className="flex gap-1 overflow-x-auto border-b border-line px-2 scrollbar-none">
            {TABS.map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} className={cn('relative shrink-0 px-4 py-3.5 text-label-m', tab === k ? 'text-fg-brand' : 'text-fg-2 hover:text-fg')}>
                {l} <span className={cn('ml-1 rounded-full px-1.5 text-caption', tab === k ? 'bg-brand text-white' : 'bg-subtle')}>{stats.data?.[k] ?? 0}</span>
                {tab === k && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-brand" />}
              </button>
            ))}
          </div>
          {isLoading ? <div className="flex justify-center py-12"><Spinner /></div> : !data?.length ? (
            <EmptyState icon={<Store className="size-7" />} title={`Không có tin ${LISTING_STATUS_LABEL[tab === 'expired' ? 'expired' : tab].toLowerCase()}`} desc="Đăng bán món đồ bạn không dùng nữa — miễn phí và chỉ mất 60 giây." action={<Button onClick={() => nav('/dang-tin')}>Đăng tin ngay</Button>} />
          ) : (
            <div className="divide-y divide-line">{data.map((l) => <Row key={l.id} l={l} tab={tab} />)}</div>
          )}
        </Card>
      </div>
    </div>
  );
}
