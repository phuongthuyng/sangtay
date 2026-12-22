import { formatDistance, formatPrice, timeAgo, type ListingCard } from '@sangtay/shared';
import { Camera, Heart, MapPin, Truck } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useToggleFavorite } from '@/lib/queries';
import { Media } from './Media';
import { Badge } from './ui';

export const listingHref = (l: Pick<ListingCard, 'id' | 'slug'>) => `/tin/${l.slug}-${l.id}`;

function SaveButton({ listing, className }: { listing: ListingCard; className?: string }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const toggle = useToggleFavorite();
  const on = toggle.isPending ? !listing.isFavorite : Boolean(listing.isFavorite);
  return (
    <button
      type="button"
      aria-label={on ? 'Bỏ lưu tin' : 'Lưu tin'}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!user) return nav('/dang-nhap', { state: { from: location.pathname } });
        toggle.mutate({ id: listing.id, on: !listing.isFavorite });
      }}
      className={cn('flex size-8 items-center justify-center rounded-full bg-white/95 shadow-sm transition hover:scale-105', className)}
    >
      <Heart className={cn('size-4', on ? 'fill-danger text-danger' : 'text-fg')} />
    </button>
  );
}

export function ProductCard({ listing, layout = 'grid' }: { listing: ListingCard; layout?: 'grid' | 'list' }) {
  const area = listing.district ? `${listing.district}, ${listing.province}` : listing.province;
  const place = listing.distanceKm != null ? `${formatDistance(listing.distanceKm)} · ${listing.district ?? listing.province}` : area;
  if (layout === 'list') {
    return (
      <Link to={listingHref(listing)} className="group flex gap-4 rounded-lg border border-line bg-surface p-3 transition hover:shadow-md">
        <div className="relative aspect-[4/3] w-40 shrink-0 overflow-hidden rounded-md sm:w-52">
          <Media src={listing.image} category={listing.category} alt={listing.title} className="size-full transition duration-300 group-hover:scale-105" />
          {listing.isPriority && <Badge tone="brand" className="absolute left-2 top-2">Tin ưu tiên</Badge>}
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-xs bg-black/55 px-1.5 py-0.5 text-caption text-white"><Camera className="size-3" />{listing.imageCount}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="line-clamp-2 text-label-l">{listing.title}</h3>
            <SaveButton listing={listing} className="shrink-0 border border-line" />
          </div>
          <p className="text-price-m text-price">{formatPrice(listing.price)}</p>
          <div className="flex flex-wrap gap-1.5">
            {listing.allowShipping && <Badge tone="success" icon={<Truck className="size-3" />}>Mua qua Sang Tay</Badge>}
            {listing.negotiable && <Badge tone="neutral">Có thương lượng</Badge>}
          </div>
          <p className="mt-auto flex items-center gap-1 text-caption text-fg-3">
            <MapPin className="size-3.5" /> {place} · {timeAgo(listing.createdAt)}
            {listing.sellerName && <span className="hidden sm:inline"> · {listing.sellerName}</span>}
          </p>
        </div>
      </Link>
    );
  }
  return (
    <Link to={listingHref(listing)} className="group flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-square overflow-hidden">
        <Media src={listing.image} category={listing.category} alt={listing.title} className="size-full transition duration-300 group-hover:scale-105" />
        {listing.isPriority && <Badge tone="brand" className="absolute left-2 top-2">Tin ưu tiên</Badge>}
        {listing.status === 'sold' && <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-label-l text-white">Đã bán</span>}
        <SaveButton listing={listing} className="absolute right-2 top-2" />
        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-xs bg-black/55 px-1.5 py-0.5 text-caption text-white"><Camera className="size-3" />{listing.imageCount}</span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="line-clamp-2 min-h-[44px] text-body-s font-medium sm:text-sm">{listing.title}</h3>
        <p className="text-price-s text-price">{formatPrice(listing.price)}</p>
        <p className="mt-auto flex min-w-0 items-center gap-1 text-caption text-fg-3">
          <MapPin className="size-3 shrink-0" />
          <span className="truncate">{place}</span>
          <span className="shrink-0">· {timeAgo(listing.createdAt)}</span>
        </p>
      </div>
    </Link>
  );
}

export function ProductGrid({ items, cols = 5 }: { items: ListingCard[]; cols?: 4 | 5 }) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4', cols === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4')}>
      {items.map((l) => <ProductCard key={l.id} listing={l} />)}
    </div>
  );
}

export function ProductGridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="aspect-square animate-pulse bg-subtle" />
          <div className="space-y-2 p-3"><div className="h-4 animate-pulse rounded bg-subtle" /><div className="h-4 w-1/2 animate-pulse rounded bg-subtle" /></div>
        </div>
      ))}
    </div>
  );
}
