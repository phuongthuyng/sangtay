import { LISTING_STATUS_LABEL, PROMOTION, categoryBySlug, formatDate, formatMoney, formatPrice, formatTime, nextBumpAt, timeAgo } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Eye, EyeOff, Heart, MessageCircle, MoreHorizontal, Package, Pencil, Plus, Sparkles, Store, Trash2, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Media } from '@/components/Media';
import { listingHref } from '@/components/ProductCard';
import { SoldDialog } from '@/components/SoldDialog';
import { toast, toastError } from '@/components/Toaster';
import { Badge, Button, Card, EmptyState, Modal, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { clearDraft, readDraft, type Draft } from '@/lib/draft';
import { useMyListings, useMyStats, type MyListing } from '@/lib/queries';
import { useTitle } from '@/lib/title';

const TABS = [['active', 'Đang hiển thị'], ['reserved', 'Đang giao dịch'], ['expired', 'Hết hạn'], ['sold', 'Đã bán'], ['hidden', 'Đã ẩn'], ['draft', 'Tin nháp']] as const;
type Tab = (typeof TABS)[number][0];
type ListedTab = Exclude<Tab, 'draft'>;

function Row({ l, tab }: { l: MyListing; tab: ListedTab }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { user } = useAuth();
  const [menu, setMenu] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [selling, setSelling] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const canBump = tab === 'expired' || nextBumpAt(l) <= new Date();
  const act = useMutation({
    mutationFn: ({ path, method = 'POST', body }: { path: string; method?: string; body?: unknown; done: string }) => api(`/listings/${l.id}${path}`, { method, body }),
    onSuccess: (_r, v) => { toast(v.done); setDeleting(false); setPromoting(false); void qc.invalidateQueries(); },
    onError: toastError,
  });
  const setStatus = (status: string, done: string) => { setMenu(false); act.mutate({ path: '/status', method: 'PATCH', body: { status }, done }); };
  const canEdit = tab !== 'sold' && tab !== 'reserved';
  const daysLeft = Math.ceil((new Date(l.expiresAt).getTime() - Date.now()) / 864e5);
  const menuItem = 'flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left hover:bg-subtle';
  return (
    <Card className="flex flex-wrap items-center gap-4 p-4">
      <Link to={listingHref(l)} className="shrink-0"><Media src={l.image} category={l.category} alt={l.title} className="size-24 rounded-md" /></Link>
      <div className="min-w-0 flex-1 basis-48 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link to={listingHref(l)} className="line-clamp-2 text-label-l hover:underline">{l.title}</Link>
          {l.isPriority && <Badge tone="brand">Tin ưu tiên</Badge>}
        </div>
        <p className="text-price-s text-price">{formatPrice(l.price)}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-fg-2">
          <span className="flex items-center gap-1.5"><Eye className="size-4" />{l.views.toLocaleString('vi-VN')} lượt xem</span>
          <span className="flex items-center gap-1.5"><MessageCircle className="size-4" />{l.chatCount} chat</span>
          <span className="flex items-center gap-1.5"><Heart className="size-4" />{l.favoriteCount} lượt lưu</span>
          {tab === 'active' && daysLeft <= 60 && <span className={cn('flex items-center gap-1.5', daysLeft <= 7 && 'text-danger-fg')}><Clock className="size-4" />Hết hạn sau {daysLeft} ngày</span>}
        </div>
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        {(tab === 'active' || tab === 'expired') && <Button size="sm" className="h-9 flex-1 sm:flex-none" variant="secondary" disabled={act.isPending || !canBump} title={canBump ? undefined : `Đẩy tiếp được từ ${formatTime(nextBumpAt(l))} ${formatDate(nextBumpAt(l))}`} icon={<Zap className="size-4" />} onClick={() => act.mutate({ path: '/renew', done: tab === 'expired' ? 'Đã gia hạn 60 ngày' : 'Tin đã lên đầu danh mục' })}>{tab === 'expired' ? 'Gia hạn' : 'Đẩy tin'}</Button>}
        {tab === 'hidden' && <Button size="sm" className="h-9 flex-1 sm:flex-none" variant="secondary" disabled={act.isPending} icon={<Eye className="size-4" />} onClick={() => setStatus('active', 'Tin đã hiển thị lại')}>Hiện lại</Button>}
        {canEdit && <Button size="sm" className="h-9 flex-1 sm:flex-none" variant="outline" icon={<Pencil className="size-4" />} onClick={() => nav(`/dang-tin/${l.id}`)}>Sửa</Button>}
        {tab === 'reserved' && <Button size="sm" className="h-9 flex-1 sm:flex-none" variant="secondary" icon={<Package className="size-4" />} onClick={() => nav('/don-hang?loai=ban')}>Xem đơn</Button>}
        {canEdit && <Button size="sm" className="h-9 flex-1 sm:flex-none" variant="outline" disabled={act.isPending} icon={<Check className="size-4" />} onClick={() => setSelling(true)}>Đã bán</Button>}
        <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false); }}>
          <button type="button" onClick={() => setMenu((m) => !m)} aria-expanded={menu} className="flex size-9 items-center justify-center rounded-full hover:bg-subtle" aria-label="Thêm thao tác"><MoreHorizontal className="size-5" /></button>
          {menu && (
            <div className="absolute right-0 top-10 z-20 w-48 rounded-lg border border-line bg-surface p-1.5 shadow-lg">
              <Link to={listingHref(l)} className={menuItem}><Store className="size-4" />Xem tin</Link>
              {tab === 'active' && <button type="button" className={menuItem} onClick={() => { setMenu(false); setPromoting(true); }}><Sparkles className="size-4" />Mua tin ưu tiên</button>}
              {tab === 'active' && <button type="button" className={menuItem} onClick={() => setStatus('hidden', 'Đã ẩn tin')}><EyeOff className="size-4" />Ẩn tin</button>}
              {tab !== 'reserved' && <button type="button" className={cn(menuItem, 'text-danger-fg hover:bg-danger-subtle')} onClick={() => { setMenu(false); setDeleting(true); }}><Trash2 className="size-4" />Xoá tin</button>}
            </div>
          )}
        </div>
      </div>
      {selling && <SoldDialog id={l.id} onClose={() => setSelling(false)} />}
      {promoting && (
        <Modal title="Tin ưu tiên" onClose={() => setPromoting(false)}>
          <p className="text-fg-2">Tin có nhãn “Tin ưu tiên”, xuất hiện ở mục nổi bật trên trang chủ trong {PROMOTION.days} ngày và được đẩy lên đầu ngay bây giờ.</p>
          <p className="mt-4 flex justify-between rounded-md bg-subtle p-3"><span>Trừ vào ví (đang có {formatMoney(user?.walletBalance ?? 0)})</span><b>{formatMoney(PROMOTION.price)}</b></p>
          <Button block size="lg" className="mt-5" loading={act.isPending} disabled={(user?.walletBalance ?? 0) < PROMOTION.price} onClick={() => act.mutate({ path: '/promote', done: `Tin được ưu tiên ${PROMOTION.days} ngày` })}>Thanh toán {formatMoney(PROMOTION.price)}</Button>
        </Modal>
      )}
      {deleting && (
        <Modal title="Xoá tin đăng?" onClose={() => setDeleting(false)}>
          <p className="text-fg-2">Tin “{l.title}” sẽ bị xoá và không khôi phục được.</p>
          <div className="mt-5 flex justify-end gap-3">
            <Button variant="outline" onClick={() => setDeleting(false)}>Giữ lại</Button>
            <Button variant="danger" loading={act.isPending} onClick={() => act.mutate({ path: '', method: 'DELETE', done: 'Đã xoá tin' })}>Xoá tin</Button>
          </div>
        </Modal>
      )}
    </Card>
  );
}

function DraftRow({ draft, onDelete }: { draft: Draft; onDelete: () => void }) {
  const nav = useNavigate();
  const { form, savedAt } = draft;
  return (
    <Card className="flex flex-wrap items-center gap-4 p-4">
      <Media src={form.images[0]} category={form.category || 'dien-thoai'} alt="" className="size-24 rounded-md" />
      <div className="min-w-0 flex-1 basis-48 space-y-1">
        <p className="text-label-l">{form.title || 'Tin chưa có tiêu đề'}</p>
        <p className="text-body-s text-fg-2">{categoryBySlug(form.category)?.name ?? 'Chưa chọn danh mục'}{form.price && ` · ${formatPrice(Number(form.price))}`}</p>
        <p className="text-caption text-fg-3">Lưu lúc {formatTime(savedAt)}, {timeAgo(savedAt).toLowerCase()} trên trình duyệt này</p>
      </div>
      <Button size="sm" className="h-9" icon={<Pencil className="size-4" />} onClick={() => nav('/dang-tin')}>Viết tiếp</Button>
      <Button size="sm" className="h-9" variant="outline" icon={<Trash2 className="size-4" />} onClick={onDelete}>Xoá nháp</Button>
    </Card>
  );
}

export default function MyListings() {
  useTitle('Quản lý tin đăng');
  const { user } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>('active');
  const [draft, setDraft] = useState(() => readDraft(user!.id));
  const stats = useMyStats();
  const listed: ListedTab = tab === 'draft' ? 'active' : tab;
  const { data, isLoading } = useMyListings(listed);
  const bumpable = (useMyListings('active').data ?? []).filter((l) => nextBumpAt(l) <= new Date());
  const boostAll = useMutation({
    mutationFn: () => Promise.all(bumpable.map((l) => api(`/listings/${l.id}/renew`, { method: 'POST' }))),
    onSuccess: () => { toast(`Đã đẩy ${bumpable.length} tin lên đầu`); void qc.invalidateQueries(); },
    onError: toastError,
  });
  const count = (k: Tab) => (k === 'draft' ? (draft ? 1 : 0) : stats.data?.[k] ?? 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 rounded-lg bg-[#141925] p-5 text-white">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-accent text-[#141925]"><Zap className="size-6" /></span>
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-label-l">Tin của bạn đang bị trôi xuống?</p>
          <p className="text-body-s text-white/70">Đẩy tin để hiện lại ở đầu danh mục và gia hạn thêm 60 ngày. Miễn phí, mỗi tin 3 ngày một lần.</p>
        </div>
        <Button size="lg" disabled={!bumpable.length} loading={boostAll.isPending} onClick={() => boostAll.mutate()}>{bumpable.length ? `Đẩy ${bumpable.length} tin` : 'Đã đẩy hết'}</Button>
      </div>
      <div className="flex items-end gap-4 border-b border-line">
        <div className="flex min-w-0 flex-1 gap-6 overflow-x-auto scrollbar-none" role="tablist">
          {TABS.map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn('flex shrink-0 items-center gap-1.5 border-b-[3px] py-3 text-label-m', tab === k ? 'border-brand text-fg-brand' : 'border-transparent text-fg-2 hover:text-fg')}>
              {l} <span className={cn('rounded-full px-1.5 text-label-s', tab === k ? 'bg-brand text-white' : 'bg-muted/60')}>{count(k)}</span>
            </button>
          ))}
        </div>
        <div className="mb-2 hidden sm:block"><Button size="sm" className="h-9" icon={<Plus className="size-4" />} onClick={() => nav('/dang-tin')}>Đăng tin mới</Button></div>
      </div>
      {tab === 'draft' ? (
        draft ? <DraftRow draft={draft} onDelete={() => { clearDraft(user!.id); setDraft(null); }} />
          : <Card><EmptyState icon={<Pencil className="size-7" />} title="Không có tin nháp" desc="Tin đang soạn dở được tự động lưu trên trình duyệt này." /></Card>
      ) : isLoading ? <div className="flex justify-center py-12"><Spinner /></div> : !data?.length ? (
        <Card><EmptyState icon={<Store className="size-7" />} title={`Không có tin ${LISTING_STATUS_LABEL[tab].toLowerCase()}`} desc={tab === 'active' ? 'Đăng bán món đồ bạn không dùng nữa, miễn phí và chỉ mất 60 giây.' : undefined} action={tab === 'active' && <Button onClick={() => nav('/dang-tin')}>Đăng tin ngay</Button>} /></Card>
      ) : data.map((l) => <Row key={l.id} l={l} tab={tab} />)}
    </div>
  );
}
