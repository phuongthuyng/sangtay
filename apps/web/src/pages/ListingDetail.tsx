import { canShip, shippingQuotes, LISTING_STATUS_LABEL, categoryBySlug, conditionLabel, formatPhone, formatPrice, timeAgo, type Conversation } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle, BadgeCheck, Calendar, Check, ChevronLeft, ChevronRight, CircleCheck, Clock, Cog, Cpu, Eye, Flag, Fuel, Gauge, HardDrive,
  HandCoins, Heart, House, MapPin, MemoryStick, MessageCircle, Monitor, Package, Palette, Pencil, Phone, Ruler, Share2, ShieldCheck, Smartphone,
  Tag, UserPlus, UserCheck, Zap, type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { CompareButton } from '@/components/CompareBar';
import { LoadError } from '@/components/LoadError';
import { ListingMap } from '@/components/ListingMap';
import { Media } from '@/components/Media';
import { Breadcrumb } from '@/components/nav';
import { discountPercent, ProductCard } from '@/components/ProductCard';
import { Questions } from '@/components/Questions';
import { SoldDialog } from '@/components/SoldDialog';
import { ReportDialog } from '@/components/ReportDialog';
import { toast, toastError } from '@/components/Toaster';
import { Avatar, Badge, Button, Card, EmptyState, SectionHeader, Skeleton, Stars } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { recentListings } from '@/lib/local';
import { useListing, useSearch, useSimilar, useToggleFavorite, useToggleFollow } from '@/lib/queries';
import { useTitle } from '@/lib/title';

export const idFromSlug = (s?: string) => s?.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)?.[0];
const QUICK = ['Sản phẩm còn không ạ?', 'Có bảo hành không?', 'Có thương lượng không?', 'Xem hàng ở đâu?', 'Có giao hàng không?'];

const SPEC_ICON: Record<string, LucideIcon> = {
  'Tình trạng': CircleCheck, 'Hãng': Smartphone, 'Thương hiệu': Tag, 'Dòng máy': Tag, 'Dòng xe': Tag, 'Model': Tag, 'Dung lượng': HardDrive, 'Màu sắc': Palette,
  'Bảo hành': ShieldCheck, 'Pin': Zap, 'CPU': Cpu, 'RAM': MemoryStick, 'Ổ cứng': HardDrive, 'Màn hình': Monitor, 'Năm đăng ký': Calendar, 'Năm sản xuất': Calendar,
  'Số km đã đi': Gauge, 'Số km': Gauge, 'Hộp số': Cog, 'Nhiên liệu': Fuel, 'Loại hình': House, 'Diện tích': Ruler, 'Kích thước': Ruler, 'Size': Ruler,
  'Chất liệu': Package, 'Giờ giấc': Clock, 'Độ tuổi': Calendar,
};

function Gallery({ images, category, title, priority }: { images: string[]; category: string; title: string; priority: boolean }) {
  const [i, setI] = useState(0);
  const list = images.length ? images : [null];
  const go = (d: number) => setI((x) => (x + d + list.length) % list.length);
  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-[#141925] sm:aspect-[11/7]">
        <Media src={list[i]} category={category} alt={title} className="size-full object-contain" iconSize={96} />
        {priority && <Badge tone="brand" className="absolute left-3 top-3">Tin ưu tiên</Badge>}
        {list.length > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Ảnh trước" className="absolute left-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#141925] shadow-md"><ChevronLeft className="size-5" /></button>
            <button onClick={() => go(1)} aria-label="Ảnh sau" className="absolute right-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#141925] shadow-md"><ChevronRight className="size-5" /></button>
          </>
        )}
        <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-2.5 py-0.5 text-caption text-white">{i + 1} / {list.length}</span>
      </div>
      {list.length > 1 && (
        <div className="flex gap-2 overflow-x-auto scrollbar-none">
          {list.map((src, n) => (
            <button key={n} onClick={() => setI(n)} className={cn('size-20 shrink-0 overflow-hidden rounded-md border-2', n === i ? 'border-brand' : 'border-transparent opacity-80 hover:opacity-100')}>
              <Media src={src} category={category} alt="" className="size-full" iconSize={24} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Mở tin tương tự vẫn là trang này: đổi key để ảnh đang xem và số điện thoại của tin trước không sót lại */
export default function ListingDetail() {
  const id = idFromSlug(useParams().slugId);
  return <Detail key={id} id={id} />;
}

function Detail({ id }: { id?: string }) {
  const { data: l, isLoading, error, refetch } = useListing(id);
  useTitle(l && `${l.title} - ${formatPrice(l.price)}`);
  const similar = useSimilar(id);
  const others = useSearch(l ? { sellerId: l.seller.id, pageSize: '6' } : {}, Boolean(l));
  const fromSeller = (others.data?.items ?? []).filter((x) => x.id !== id).slice(0, 5);
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const fav = useToggleFavorite();
  const follow = useToggleFollow();
  const [selling, setSelling] = useState(false);
  const [reporting, setReporting] = useState(false);
  const phone = useMutation({ mutationFn: (sellerId: string) => api<{ phone: string }>(`/users/${sellerId}/phone`), onError: toastError });
  const loadedId = l?.id;
  useEffect(() => { if (loadedId) recentListings.add(loadedId); }, [loadedId]);

  const startChat = useMutation({
    mutationFn: ({ message }: { message?: string; offer?: boolean }) => api<Conversation>('/conversations', { body: { listingId: id, message } }),
    onSuccess: (c, { offer }) => { void qc.invalidateQueries({ queryKey: ['conversations'] }); nav(`/chat/${c.id}`, { state: { offer } }); },
    onError: toastError,
  });
  const requireLogin = (fn: () => void) => (user ? fn() : nav('/dang-nhap', { state: { from: location.pathname } }));

  if (isLoading) return <div className="container-page grid gap-6 py-6 lg:grid-cols-[1fr_380px]"><Skeleton className="aspect-[4/3]" /><Skeleton className="h-96" /></div>;
  if (error && !(error instanceof ApiError && error.status === 404)) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!l) return <div className="container-page"><EmptyState icon={<AlertTriangle className="size-7" />} title="Tin đăng không tồn tại" desc="Tin có thể đã bị xoá hoặc ẩn bởi người bán." action={<Button onClick={() => nav('/')}>Về trang chủ</Button>} /></div>;

  const share = async () => {
    if (navigator.share) return void navigator.share({ title: l.title, url: location.href }).catch(() => undefined);
    await navigator.clipboard?.writeText(location.href);
    toast('Đã sao chép liên kết');
  };
  const cat = categoryBySlug(l.category);
  const buyPrice = l.agreedPrice ?? l.price;
  const isOwner = user?.id === l.seller.id;
  const expired = l.status === 'active' && new Date(l.expiresAt) < new Date();
  const onSale = l.status === 'active' && !expired;
  const specs: [string, string][] = [['Tình trạng', conditionLabel(l.condition)], ...Object.entries(l.attributes)];
  const years = Math.max(1, Math.round((Date.now() - new Date(l.seller.joinedAt).getTime()) / (365 * 864e5)));
  const online = Date.now() - new Date(l.seller.lastActiveAt).getTime() < 15 * 60_000;

  return (
    <div className="container-page py-6">
      <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: cat?.name ?? 'Danh mục', to: `/tim-kiem?category=${l.category}` }, { label: l.title }]} />
      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-6">
          <Card className="p-3"><Gallery images={l.images} category={l.category} title={l.title} priority={l.isPriority} /></Card>
          <Card className="space-y-6 p-6">
            <div className="space-y-3">
              {expired && <Badge>Đã hết hạn</Badge>}
              {l.status !== 'active' && <Badge tone={l.status === 'sold' ? 'danger' : l.status === 'reserved' ? 'warning' : 'neutral'}>{LISTING_STATUS_LABEL[l.status]}</Badge>}
              <h1 className="text-h1">{l.title}</h1>
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-price-l text-price">{formatPrice(l.price)}</p>
                {l.oldPrice && <><span className="text-body-l text-fg-3 line-through">{formatPrice(l.oldPrice)}</span><Badge tone="danger-solid">−{discountPercent(l)}%</Badge></>}
                {l.negotiable && <Badge tone="success">Có thể thương lượng</Badge>}
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-body-s text-fg-2">
                <span className="flex items-center gap-1.5"><MapPin className="size-4" />{l.district}, {l.province}</span>
                <span className="flex items-center gap-1.5"><Clock className="size-4" />Đăng {timeAgo(l.createdAt).toLowerCase()}</span>
                <span className="flex items-center gap-1.5"><Eye className="size-4" />{l.views.toLocaleString('vi-VN')} lượt xem</span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="outline" size="sm" icon={<Heart className={cn('size-4', l.isFavorite && 'fill-danger text-danger')} />} onClick={() => requireLogin(() => fav.mutate({ id: l.id, on: !l.isFavorite }))}>{l.isFavorite ? 'Đã lưu' : 'Lưu tin'}</Button>
                <Button variant="outline" size="sm" icon={<Share2 className="size-4" />} onClick={() => void share()}>Chia sẻ</Button>
                {!isOwner && onSale && <CompareButton listing={l} />}
                {!isOwner && <Button variant="outline" size="sm" icon={<Flag className="size-4" />} onClick={() => requireLogin(() => setReporting(true))}>Báo cáo tin</Button>}
              </div>
            </div>
            <div className="border-t border-line pt-5">
              <h2 className="mb-2 text-h3">Thông số chi tiết</h2>
              <dl className="grid gap-x-8 sm:grid-cols-2">
                {specs.map(([k, v]) => {
                  const Icon = SPEC_ICON[k] ?? Tag;
                  return (
                    <div key={k} className="flex gap-3 border-b border-dashed border-line py-3">
                      <dt className="flex w-36 shrink-0 items-center gap-2.5 text-fg-2"><Icon className="size-4 text-fg-3" />{k}</dt>
                      <dd className="font-medium">{v}</dd>
                    </div>
                  );
                })}
              </dl>
            </div>
            <div>
              <h2 className="mb-2 text-h3">Mô tả</h2>
              <p className="whitespace-pre-line text-body-l text-fg-2">{l.description}</p>
            </div>
            {l.location && <ListingMap at={l.location} place={`${l.district}, ${l.province}`} />}
            <div className="flex gap-3 rounded-md bg-warning-subtle p-4 text-body-s">
              <AlertTriangle className="size-5 shrink-0 text-warning" />
              <div><p className="font-semibold text-warning-fg">Lưu ý an toàn</p><p className="text-fg-2">Không đặt cọc, chuyển khoản trước khi xem hàng. Kiểm tra kỹ sản phẩm trước khi thanh toán. Báo cáo ngay nếu thấy dấu hiệu lừa đảo.</p></div>
            </div>
          </Card>
          <Questions listingId={l.id} isOwner={isOwner} open={onSale} viewerId={user?.id} requireLogin={requireLogin} />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
          {isOwner ? (
            <Card className="space-y-3 p-5">
              <p className="text-h4">Đây là tin của bạn</p>
              <p className="text-body-s text-fg-2">{l.favoriteCount} người đã lưu · {l.chatCount} cuộc trò chuyện</p>
              {(l.status === 'active' || l.status === 'hidden') && <Button block icon={<Pencil className="size-4" />} onClick={() => nav(`/dang-tin/${l.id}`)}>Sửa tin</Button>}
              {l.status === 'active' && <Button block variant="outline" onClick={() => setSelling(true)}>Đánh dấu đã bán</Button>}
              <Button block variant="ghost" onClick={() => nav('/quan-ly-tin')}>Quản lý tin</Button>
            </Card>
          ) : l.allowShipping && onSale ? (
            <Card className="space-y-3 p-5">
              <p className="flex items-center gap-2 text-label-m text-success-fg"><ShieldCheck className="size-5" /> Mua qua Sang Tay – Thanh toán đảm bảo</p>
              <ul className="space-y-1.5 text-body-s text-fg-2">
                {['Tiền được giữ an toàn đến khi bạn nhận & kiểm tra hàng', canShip(l.category) ? `Giao hàng toàn quốc, phí từ ${formatPrice(shippingQuotes({ category: l.category, from: l.province, to: l.province })[0]!.fee)}` : 'Hẹn gặp xem hàng rồi mới nhận, không mất phí giao', 'Hoàn tiền 100% nếu hàng không đúng mô tả'].map((t) => (
                  <li key={t} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" />{t}</li>
                ))}
              </ul>
              {l.agreedPrice != null && <p className="rounded-md bg-success-subtle px-3 py-2 text-body-s text-success-fg">Người bán đã đồng ý giá <b>{formatPrice(l.agreedPrice)}</b> cho bạn.</p>}
              <Button block size="lg" onClick={() => requireLogin(() => nav(`/thanh-toan/${l.id}`))}>Mua ngay – {formatPrice(buyPrice)}</Button>
            </Card>
          ) : null}

          <Card className="space-y-4 p-5">
            <Link to={`/nguoi-ban/${l.seller.id}`} className="flex items-center gap-3">
              <Avatar name={l.seller.name} src={l.seller.avatarUrl} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-label-l">{l.seller.name}{l.seller.verified && <BadgeCheck className="size-4 text-link" />}</p>
                <p className="flex items-center gap-1.5 text-caption text-fg-2"><Stars value={l.seller.ratingAvg} size={12} /> {l.seller.ratingAvg ? l.seller.ratingAvg.toLocaleString('vi-VN') : '—'} ({l.seller.ratingCount} đánh giá)</p>
                <p className={cn('text-caption', online ? 'text-success-fg' : 'text-fg-3')}>{online ? '● Đang hoạt động' : `Hoạt động ${timeAgo(l.seller.lastActiveAt).toLowerCase()}`}</p>
              </div>
            </Link>
            <div className="grid grid-cols-3 rounded-md bg-subtle py-3 text-center">
              <div><p className="text-label-l">{l.seller.responseRate == null ? '—' : `${l.seller.responseRate}%`}</p><p className="text-caption text-fg-3">Phản hồi chat</p></div>
              <div><p className="text-label-l">{l.seller.soldCount}</p><p className="text-caption text-fg-3">Đã bán</p></div>
              <div><p className="text-label-l">{years} năm</p><p className="text-caption text-fg-3">Trên Sang Tay</p></div>
            </div>
            {!isOwner && (
              <>
                <Button block size="lg" icon={<MessageCircle className="size-5" />} loading={startChat.isPending} onClick={() => requireLogin(() => startChat.mutate({}))}>Chat với người bán</Button>
                {l.negotiable && l.price > 0 && onSale && <Button block size="lg" variant="secondary" icon={<HandCoins className="size-5" />} onClick={() => requireLogin(() => startChat.mutate({ offer: true }))}>Trả giá</Button>}
                {l.seller.showPhone && (phone.data
                  ? <a href={`tel:${phone.data.phone}`} className="flex h-12 items-center justify-center gap-2 rounded-md border border-line-strong text-label-l text-fg-brand"><Phone className="size-5" />{formatPhone(phone.data.phone)}</a>
                  : <Button block size="lg" variant="outline" icon={<Phone className="size-5" />} loading={phone.isPending} onClick={() => requireLogin(() => phone.mutate(l.seller.id))}>Hiện số {l.seller.phoneMasked}</Button>)}
                <Button block variant="ghost" loading={follow.isPending} icon={l.seller.isFollowing ? <UserCheck className="size-4" /> : <UserPlus className="size-4" />}
                  onClick={() => requireLogin(() => follow.mutate({ id: l.seller.id, on: !l.seller.isFollowing }, { onSuccess: () => toast(l.seller.isFollowing ? 'Đã bỏ theo dõi' : 'Bạn sẽ nhận thông báo khi người bán đăng tin mới') }))}>
                  {l.seller.isFollowing ? 'Đang theo dõi' : 'Theo dõi người bán'}
                </Button>
              </>
            )}
          </Card>

          {!isOwner && onSale && (
            <Card className="p-5">
              <p className="mb-3 text-label-m">Hỏi nhanh người bán</p>
              <div className="flex flex-wrap gap-2">
                {QUICK.map((q) => (
                  <button key={q} onClick={() => requireLogin(() => startChat.mutate({ message: q }))} className="rounded-full border border-line px-3 py-1.5 text-body-s hover:border-brand hover:text-fg-brand">{q}</button>
                ))}
              </div>
            </Card>
          )}
        </aside>
      </div>

      {l && fromSeller.length > 0 && (
        <section className="mt-10">
          <SectionHeader title={isOwner ? 'Tin khác của bạn' : `Tin khác của ${l.seller.name}`} action={<Link to={`/nguoi-ban/${l.seller.id}`} className="flex items-center gap-1 text-label-m text-fg-brand">Xem hồ sơ <ChevronRight className="size-4" /></Link>} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {fromSeller.map((s) => <ProductCard key={s.id} listing={s} />)}
          </div>
        </section>
      )}

      {(similar.data?.length ?? 0) > 0 && (
        <section className="mt-10">
          <SectionHeader title="Tin đăng tương tự" action={<Link to={`/tim-kiem?category=${l.category}`} className="flex items-center gap-1 text-label-m text-fg-brand">Xem tất cả <ChevronRight className="size-4" /></Link>} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {similar.data!.slice(0, 5).map((s) => <ProductCard key={s.id} listing={s} />)}
          </div>
        </section>
      )}
      {selling && <SoldDialog id={l.id} onClose={() => setSelling(false)} />}
      {reporting && <ReportDialog id={l.id} onClose={() => setReporting(false)} />}
      {/* Thanh hành động cố định trên mobile */}
      {!isOwner && onSale && (
        <div className="fixed inset-x-0 bottom-16 z-30 flex gap-2 border-t border-line bg-surface p-3 md:hidden">
          <Button variant="outline" className="flex-1" icon={<MessageCircle className="size-4" />} onClick={() => requireLogin(() => startChat.mutate({}))}>Chat</Button>
          {l.allowShipping && <Button className="flex-[2]" onClick={() => requireLogin(() => nav(`/thanh-toan/${l.id}`))}>Mua ngay</Button>}
        </div>
      )}
    </div>
  );
}
