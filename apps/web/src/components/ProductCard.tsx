import { LISTING_STATUS_LABEL, WARRANTY_FIELD, conditionLabel, formatDistance, formatPrice, timeAgo, type ListingCard } from '@sangtay/shared';
import { BadgeCheck, Camera, Heart, MapPin, Truck } from 'lucide-react';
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
      <Heart className={cn('size-4', on ? 'fill-danger text-danger' : 'text-[#141925]')} />
    </button>
  );
}

/** Dòng tóm tắt trên thẻ danh sách: tình trạng, bảo hành và một thông số nổi bật */
function specLine(l: ListingCard) {
  const attrs = l.attributes ?? {};
  const warranty = attrs[WARRANTY_FIELD];
  const spec = ['Dung lượng', 'RAM', 'Năm đăng ký', 'Năm sản xuất', 'Diện tích', 'Kích thước', 'Size', 'Model', 'Hãng', 'Thương hiệu'].map((k) => attrs[k]).find(Boolean);
  return [conditionLabel(l.condition), warranty && (/bảo hành/i.test(warranty) ? warranty : `Bảo hành ${warranty.charAt(0).toLowerCase()}${warranty.slice(1)}`), spec].filter(Boolean).join(' • ');
}

const PhotoCount = ({ n }: { n: number }) => (
  <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-xs bg-black/60 px-1.5 py-0.5 text-label-s text-white"><Camera className="size-3.5" />{n}</span>
);

export const discountPercent = (l: Pick<ListingCard, 'price' | 'oldPrice'>) => (l.oldPrice && l.price > 0 ? Math.round((1 - l.price / l.oldPrice) * 100) : 0);

function Price({ listing: l, className }: { listing: ListingCard; className: string }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className={cn(className, l.price ? 'text-price' : 'text-success-fg')}>{formatPrice(l.price)}</span>
      {l.oldPrice && <span className="text-caption text-fg-3 line-through">{formatPrice(l.oldPrice)}</span>}
    </p>
  );
}

const Tags = ({ listing: l }: { listing: ListingCard }) => (
  <span className="absolute left-2 top-2 flex flex-col items-start gap-1">
    {l.isPriority && <Badge tone="brand">Tin ưu tiên</Badge>}
    {discountPercent(l) >= 1 && <Badge tone="danger-solid">−{discountPercent(l)}%</Badge>}
  </span>
);

export function ProductCard({ listing, layout = 'grid' }: { listing: ListingCard; layout?: 'grid' | 'list' }) {
  const area = listing.district ? `${listing.district}, ${listing.province}` : listing.province;
  const place = listing.distanceKm != null ? `${formatDistance(listing.distanceKm)} · ${listing.district ?? listing.province}` : area;
  if (layout === 'list') {
    return (
      <Link to={listingHref(listing)} className="group flex gap-3 rounded-lg border border-line bg-surface p-3 transition hover:border-line-strong hover:shadow-md sm:gap-4">
        <div className="relative aspect-square w-32 shrink-0 self-start overflow-hidden rounded-md sm:aspect-[4/3] sm:w-[200px]">
          <Media src={listing.image} category={listing.category} alt={listing.title} className="size-full transition duration-300 group-hover:scale-105" />
          <Tags listing={listing} />
          <PhotoCount n={listing.imageCount} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1 py-0.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-label-l">{listing.title}</h3>
            <SaveButton listing={listing} className="-mr-1 -mt-1 shrink-0 bg-transparent shadow-none" />
          </div>
          <p className="line-clamp-1 text-body-s text-fg-2">{specLine(listing)}</p>
          <Price listing={listing} className="text-price-m" />
          <div className="hidden flex-wrap gap-1.5 sm:flex">
            {listing.allowShipping && <Badge tone="success" icon={<Truck className="size-3" />}>Mua qua Sang Tay</Badge>}
            {listing.negotiable && <Badge tone="neutral">Có thể trả giá</Badge>}
          </div>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-body-s">
            <span className="flex min-w-0 items-center gap-1.5 text-fg-2"><MapPin className="size-4 shrink-0" /> <span className="truncate">{place}</span> <span className="shrink-0 text-fg-3">• {timeAgo(listing.bumpedAt)}</span></span>
            {listing.sellerName && (
              <span className="hidden items-center gap-1.5 text-fg-2 sm:flex">
                {listing.sellerVerified && <BadgeCheck className="size-4 text-link" aria-label="Đã xác thực" />}{listing.sellerName}
              </span>
            )}
          </div>
        </div>
      </Link>
    );
  }
  return (
    <Link to={listingHref(listing)} className="group flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-square overflow-hidden">
        <Media src={listing.image} category={listing.category} alt={listing.title} className="size-full transition duration-300 group-hover:scale-105" />
        <Tags listing={listing} />
        {(listing.status === 'sold' || listing.status === 'reserved') && <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-label-l text-white">{LISTING_STATUS_LABEL[listing.status]}</span>}
        <SaveButton listing={listing} className="absolute right-2 top-2" />
        <PhotoCount n={listing.imageCount} />
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="truncate text-label-m">{listing.title}</h3>
        <Price listing={listing} className="text-price-s" />
        <p className="flex min-w-0 items-center gap-1 text-caption text-fg-2">
          <MapPin className="size-3.5 shrink-0" />
          <span className="truncate">{place}</span>
          <span className="shrink-0 text-fg-3">• {timeAgo(listing.bumpedAt)}</span>
        </p>
      </div>
    </Link>
  );
}

/** Hàng thẻ cuộn ngang (tin gần bạn, tin vừa xem) */
export function ProductRow({ items }: { items: ListingCard[] }) {
  return (
    <div className="flex snap-x gap-3 overflow-x-auto pb-2 pt-1 scrollbar-none">
      {items.map((l) => (
        <div key={l.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[calc((100%-48px)/5)]"><ProductCard listing={l} /></div>
      ))}
    </div>
  );
}

export function ProductGrid({ items, cols = 5 }: { items: ListingCard[]; cols?: 4 | 5 }) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3', cols === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4')}>
      {items.map((l) => <ProductCard key={l.id} listing={l} />)}
    </div>
  );
}

export function ProductGridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="aspect-square animate-pulse bg-subtle" />
          <div className="space-y-2 p-3"><div className="h-4 animate-pulse rounded bg-subtle" /><div className="h-4 w-1/2 animate-pulse rounded bg-subtle" /></div>
        </div>
      ))}
    </div>
  );
}
