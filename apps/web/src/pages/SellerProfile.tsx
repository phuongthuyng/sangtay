import { formatDate, timeAgo } from '@sangtay/shared';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Ban, CalendarDays, Flag, MapPin, Star, Store, UserCheck, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { LoadError } from '@/components/LoadError';
import { ProductGrid, ProductGridSkeleton } from '@/components/ProductCard';
import { ReportDialog } from '@/components/ReportDialog';
import { ReviewCard } from '@/components/ReviewCard';
import { toast } from '@/components/Toaster';
import { Avatar, Badge, Button, Card, EmptyState, Skeleton, Stars } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useReviews, useToggleBlock, useToggleFollow, useUser } from '@/lib/queries';
import { useTitle } from '@/lib/title';
import type { ListingCard, Paginated } from '@sangtay/shared';

export default function SellerProfile() {
  const { id } = useParams();
  const user = useUser(id);
  const me = useAuth().user;
  const nav = useNavigate();
  const follow = useToggleFollow();
  const reviews = useReviews(id);
  const listings = useQuery({ queryKey: ['listings', { sellerId: id }], queryFn: () => api<Paginated<ListingCard>>('/listings', { query: { sellerId: id, pageSize: 60 } }), enabled: Boolean(id) });
  const [tab, setTab] = useState<'listings' | 'reviews'>('listings');
  const [reporting, setReporting] = useState(false);
  const block = useToggleBlock();
  const u = user.data;
  useTitle(u?.name);
  if (user.isLoading) return <div className="container-page py-6"><Skeleton className="h-48" /></div>;
  if (user.error && !(user.error instanceof ApiError && user.error.status === 404)) return <LoadError error={user.error} onRetry={() => void user.refetch()} />;
  if (!u) return <div className="container-page"><EmptyState icon={<Store className="size-7" />} title="Không tìm thấy người dùng" /></div>;
  return (
    <div className="container-page py-6">
      {reporting && <ReportDialog id={u.id} kind="user" onClose={() => setReporting(false)} />}
      <Card className="overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-brand-subtle to-[#ffc7a3] md:h-32 dark:to-[#7a3110]" />
        <div className="flex flex-col gap-4 px-6 pb-6 sm:flex-row">
          <Avatar name={u.name} src={u.avatarUrl} size="xl" className="-mt-10 shrink-0 ring-4 ring-surface" />
          <div className="flex-1 space-y-1 sm:pt-4">
            <h1 className="flex items-center gap-2 text-h2">{u.name}{u.verified && <BadgeCheck className="size-5 text-link" aria-label="Đã xác thực" />}{u.isShop && <Badge tone="brand-subtle">Cửa hàng</Badge>}</h1>
            <p className="flex items-center gap-2 text-body-s text-fg-2"><Stars value={u.ratingAvg} /> {u.ratingAvg ? u.ratingAvg.toLocaleString('vi-VN') : '—'} · {u.ratingCount} đánh giá</p>
            <p className="flex flex-wrap gap-x-4 text-caption text-fg-3">
              {u.province && <span className="flex items-center gap-1"><MapPin className="size-3.5" />{[u.district, u.province].filter(Boolean).join(', ')}</span>}
              <span className="flex items-center gap-1"><CalendarDays className="size-3.5" />Tham gia {formatDate(u.joinedAt)}</span>
              <span>Hoạt động {timeAgo(u.lastActiveAt).toLowerCase()}</span>
            </p>
            {u.bio && <p className="pt-1 text-body-s">{u.bio}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-6 sm:pt-4">
            <dl className="flex gap-6 text-center">
              {[[u.activeListingCount, 'Đang bán'], [u.soldCount, 'Đã bán'], [u.followerCount, 'Người theo dõi']].map(([v, k]) => <div key={k} className="flex flex-col-reverse"><dt className="text-caption text-fg-2">{k}</dt><dd className="text-h3">{v}</dd></div>)}
            </dl>
            {me?.id !== u.id && (
              <Button variant={u.isFollowing ? 'outline' : 'primary'} loading={follow.isPending} icon={u.isFollowing ? <UserCheck className="size-4" /> : <UserPlus className="size-4" />}
                onClick={() => (me ? follow.mutate({ id: u.id, on: !u.isFollowing }, { onSuccess: () => toast(u.isFollowing ? 'Đã bỏ theo dõi' : 'Bạn sẽ nhận thông báo khi có tin mới') }) : nav('/dang-nhap', { state: { from: location.pathname } }))}>
                {u.isFollowing ? 'Đang theo dõi' : 'Theo dõi'}
              </Button>
            )}
            {me && me.id !== u.id && (
              <div className="flex gap-4 text-label-s text-fg-2">
                <button type="button" className="inline-flex items-center gap-1 hover:text-fg" onClick={() => setReporting(true)}><Flag className="size-3.5" />Báo cáo</button>
                <button type="button" className="inline-flex items-center gap-1 hover:text-fg" disabled={block.isPending} onClick={() => block.mutate({ id: u.id, on: !u.isBlocked })}><Ban className="size-3.5" />{u.isBlocked ? 'Bỏ chặn' : 'Chặn'}</button>
              </div>
            )}
          </div>
        </div>
      </Card>
      <div className="my-5 flex gap-6 border-b border-line">
        {([['listings', `Đang bán (${u.activeListingCount})`], ['reviews', `Đánh giá (${u.ratingCount})`]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn('-mb-px border-b-2 pb-3 text-label-m', tab === k ? 'border-brand text-fg-brand' : 'border-transparent text-fg-2')}>{l}</button>
        ))}
      </div>
      {tab === 'listings' ? (
        listings.isLoading ? <ProductGridSkeleton count={5} /> : listings.data?.items.length ? <ProductGrid items={listings.data.items} /> : <EmptyState icon={<Store className="size-7" />} title="Chưa có tin đang bán" />
      ) : (
        <div className="space-y-3">
          {!reviews.data?.length && <EmptyState icon={<Star className="size-7" />} title="Chưa có đánh giá" />}
          {reviews.data?.map((r) => <ReviewCard key={r.id} r={r} person={r.reviewer} />)}
        </div>
      )}
    </div>
  );
}
