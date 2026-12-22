import { formatDate, timeAgo } from '@sangtay/shared';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, CalendarDays, MapPin, Star, Store } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router';
import { ProductGrid, ProductGridSkeleton } from '@/components/ProductCard';
import { Avatar, Card, EmptyState, Skeleton, Stars } from '@/components/ui';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useReviews, useUser } from '@/lib/queries';
import type { ListingCard, Paginated } from '@sangtay/shared';

export default function SellerProfile() {
  const { id } = useParams();
  const user = useUser(id);
  const reviews = useReviews(id);
  const listings = useQuery({ queryKey: ['listings', { sellerId: id }], queryFn: () => api<Paginated<ListingCard>>('/listings', { query: { sellerId: id, pageSize: 60 } }), enabled: Boolean(id) });
  const [tab, setTab] = useState<'listings' | 'reviews'>('listings');
  const u = user.data;
  if (user.isLoading) return <div className="container-page py-6"><Skeleton className="h-48" /></div>;
  if (!u) return <div className="container-page"><EmptyState icon={<Store className="size-7" />} title="Không tìm thấy người dùng" /></div>;
  return (
    <div className="container-page py-6">
      <Card className="overflow-hidden">
        <div className="h-28 bg-gradient-to-r from-[#ff7a38] to-[#e8430a]" />
        <div className="flex flex-col gap-4 px-6 pb-6 sm:flex-row sm:items-end">
          <Avatar name={u.name} src={u.avatarUrl} size="xl" className="-mt-10 ring-4 ring-surface" />
          <div className="flex-1 space-y-1">
            <h1 className="flex items-center gap-2 text-h2">{u.name}{u.verified && <BadgeCheck className="size-5 text-link" />}</h1>
            <p className="flex items-center gap-2 text-body-s text-fg-2"><Stars value={u.ratingAvg} /> {u.ratingAvg || '—'} · {u.ratingCount} đánh giá</p>
            <p className="flex flex-wrap gap-x-4 text-caption text-fg-3">
              {u.province && <span className="flex items-center gap-1"><MapPin className="size-3.5" />{u.district}, {u.province}</span>}
              <span className="flex items-center gap-1"><CalendarDays className="size-3.5" />Tham gia {formatDate(u.joinedAt)}</span>
              <span>Hoạt động {timeAgo(u.lastActiveAt).toLowerCase()}</span>
            </p>
            {u.bio && <p className="pt-1 text-body-s">{u.bio}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-md bg-subtle px-5 py-2"><p className="text-h3">{u.activeListingCount}</p><p className="text-caption text-fg-3">Đang bán</p></div>
            <div className="rounded-md bg-subtle px-5 py-2"><p className="text-h3">{u.soldCount}</p><p className="text-caption text-fg-3">Đã bán</p></div>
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
          {reviews.data?.map((r) => (
            <Card key={r.id} className="flex gap-3 p-4">
              <Avatar name={r.reviewer.name} src={r.reviewer.avatarUrl} />
              <div className="space-y-1">
                <p className="text-label-m">{r.reviewer.name} <span className="ml-2 text-caption font-normal text-fg-3">{timeAgo(r.createdAt)}</span></p>
                <Stars value={r.rating} size={12} />
                {r.comment && <p className="text-body-s">{r.comment}</p>}
                {r.listingTitle && <p className="text-caption text-fg-3">Sản phẩm: {r.listingTitle}</p>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
