import { formatPrice, type HomeData, type HomeSeller, type ListingCard } from '@sangtay/shared';
import { BadgeCheck, Camera, ChevronRight, LayoutGrid, MapPin, MessageCircle, PackageCheck, Plus, Star, Truck } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router';
import { cn } from '@/lib/cn';
import { CategoryIcon } from './CategoryIcon';
import { Media } from './Media';
import { listingHref, ProductCard, ProductRow } from './ProductCard';
import { Avatar, Badge, Button, SectionHeader } from './ui';

export const MoreLink = ({ to, className }: { to: string; className?: string }) => (
  <Link to={to} className={cn('flex shrink-0 items-center gap-1 text-label-m text-fg-brand', className)}>Xem tất cả <ChevronRight className="size-4" /></Link>
);

export function CategoryTiles({ categories }: { categories: HomeData['categories'] }) {
  const tiles = [...categories.map((c) => ({ ...c, to: `/tim-kiem?category=${c.slug}` })), { slug: 'all', name: 'Tất cả', icon: '', tint: ['#fff4ed', '#ffd6bd'] as [string, string], to: '/tim-kiem' }];
  return (
    <div className="grid grid-cols-4 gap-y-1 rounded-lg border border-line bg-surface p-2 sm:grid-cols-5 sm:p-3 lg:grid-cols-7">
      {tiles.map((c) => (
        <Link key={c.slug} to={c.to} className="flex flex-col items-center gap-2 rounded-md px-1 py-3 text-center transition-colors hover:bg-page">
          <span className="cat-tint flex size-14 items-center justify-center rounded-lg sm:size-16" style={{ '--tint-a': c.tint[0], '--tint-b': c.tint[1] } as CSSProperties}>
            {c.icon ? <CategoryIcon name={c.icon} className="size-7 sm:size-8" strokeWidth={1.5} /> : <LayoutGrid className="size-7 sm:size-8" strokeWidth={1.5} />}
          </span>
          <span className="text-caption leading-snug text-fg sm:text-body-s">{c.name}</span>
        </Link>
      ))}
    </div>
  );
}

/** Tin ưu tiên: một tin lớn, các tin còn lại xếp cạnh */
export function Featured({ items }: { items: ListingCard[] }) {
  if (items.length < 5) return null;
  // ô lớn dành cho tin có nhiều ảnh nhất
  const lead = items.reduce((a, b) => (b.imageCount > a.imageCount ? b : a));
  const rest = items.filter((l) => l !== lead);
  return (
    <section className="reveal">
      <SectionHeader title="Tin nổi bật" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link to={listingHref(lead)} className="group relative col-span-2 row-span-2 min-h-[340px] overflow-hidden rounded-xl">
          <Media src={lead.image} category={lead.category} alt={lead.title} className="absolute inset-0 size-full transition duration-500 group-hover:scale-105" iconSize={96} />
          <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
          <Badge tone="brand" className="absolute left-4 top-4">Tin ưu tiên</Badge>
          <span className="absolute inset-x-0 bottom-0 space-y-1 p-5 text-white sm:p-6">
            <span className="line-clamp-2 text-h2">{lead.title}</span>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1"><b className="text-[24px]">{formatPrice(lead.price)}</b><span className="flex items-center gap-1 text-body-s text-white/85"><MapPin className="size-4" />{lead.district}, {lead.province}</span></span>
          </span>
        </Link>
        {rest.slice(0, 4).map((l) => <ProductCard key={l.id} listing={l} />)}
      </div>
    </section>
  );
}

export function Deals({ items }: { items: ListingCard[] }) {
  if (items.length < 3) return null;
  return (
    <section className="reveal rounded-xl bg-[#ffe1cc] p-4 sm:p-6 dark:bg-[#4a2314]">
      <div className="mb-3 flex items-end justify-between gap-4">
        <div><h2 className="text-h2">Vừa giảm giá</h2><p className="text-body-s text-fg-2">Người bán đã hạ giá so với giá đăng ban đầu</p></div>
        <MoreLink to="/tim-kiem?discount=true" />
      </div>
      <ProductRow items={items} />
    </section>
  );
}

const BUDGETS = [
  { label: 'Đồ miễn phí', sub: 'Tặng lại cho người cần', to: '/tim-kiem?maxPrice=0' },
  { label: 'Dưới 500K', sub: 'Đồ nhỏ, dùng ngay', to: '/tim-kiem?minPrice=1000&maxPrice=500000' },
  { label: '500K – 2 triệu', sub: 'Gia dụng, thể thao', to: '/tim-kiem?minPrice=500000&maxPrice=2000000' },
  { label: '2 – 10 triệu', sub: 'Điện thoại, laptop, nội thất', to: '/tim-kiem?minPrice=2000000&maxPrice=10000000' },
];

export function Budgets() {
  return (
    <section className="reveal">
      <SectionHeader title="Mua theo túi tiền" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {BUDGETS.map((b) => (
          <Link key={b.label} to={b.to} className="group flex items-center justify-between gap-2 rounded-lg border border-line bg-surface p-4 transition-colors hover:border-brand sm:p-5">
            <span>
              <span className="block text-h4 group-hover:text-fg-brand">{b.label}</span>
              <span className="text-body-s text-fg-2">{b.sub}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-fg-3" />
          </Link>
        ))}
      </div>
    </section>
  );
}

function SellerCard({ s }: { s: HomeSeller }) {
  return (
    <Link to={`/nguoi-ban/${s.id}`} className="group w-[70%] shrink-0 snap-start overflow-hidden rounded-lg border border-line bg-surface transition hover:-translate-y-0.5 hover:shadow-md sm:w-[38%] lg:w-auto">
      <div className="grid h-24 grid-cols-3 gap-0.5 overflow-hidden bg-subtle">
        {s.images.map((src) => <Media key={src} src={src} category="" alt="" className="size-full" iconSize={20} />)}
      </div>
      <div className="px-4 pb-4 text-center">
        <Avatar name={s.name} src={s.avatarUrl} size="lg" className="mx-auto -mt-7 ring-4 ring-surface" />
        <p className="mt-2 flex items-center justify-center gap-1 text-label-l"><span className="truncate">{s.name}</span>{s.verified && <BadgeCheck className="size-4 shrink-0 text-link" aria-label="Đã xác thực" />}</p>
        <p className="mt-0.5 flex items-center justify-center gap-1 text-body-s text-fg-2"><Star className="size-3.5 fill-accent text-accent" /><b className="text-fg">{s.ratingAvg.toLocaleString('vi-VN')}</b> ({s.ratingCount}) · {s.activeListingCount} tin đang bán</p>
        <p className="text-caption text-fg-3">{[s.isShop && 'Cửa hàng', s.province].filter(Boolean).join(' · ')}</p>
      </div>
    </Link>
  );
}

export function Sellers({ items }: { items: HomeSeller[] }) {
  if (items.length < 3) return null;
  return (
    <section className="reveal">
      <SectionHeader title="Người bán được đánh giá tốt" />
      <div className="flex snap-x gap-3 overflow-x-auto pb-2 pt-1 scrollbar-none lg:grid lg:grid-cols-4">{items.slice(0, 4).map((s) => <SellerCard key={s.id} s={s} />)}</div>
    </section>
  );
}

const STEPS = [
  { icon: Camera, t: 'Chụp và đăng', d: 'Thêm ảnh, nhập giá, chọn khu vực. Có gợi ý giá theo tin tương tự.' },
  { icon: MessageCircle, t: 'Chat và chốt giá', d: 'Hỏi đáp, trả giá, gửi ảnh ngay trên Sang Tay, không cần lộ số.' },
  { icon: Truck, t: 'Gặp mặt hoặc giao hàng', d: 'Hẹn xem hàng gần nhà, hoặc gửi đi toàn quốc có mã vận đơn.' },
  { icon: PackageCheck, t: 'Nhận hàng rồi mới trả tiền', d: 'Tiền được giữ hộ tới khi người mua nhận và kiểm tra hàng.' },
];

export function HowItWorks() {
  const nav = useNavigate();
  return (
    <section className="reveal rounded-xl bg-[#141925] p-6 text-white sm:p-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-h1">Sang tay trong bốn bước</h2>
        <Button size="lg" icon={<Plus className="size-5" />} onClick={() => nav('/dang-tin')}>Đăng món đầu tiên</Button>
      </div>
      <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s.t}>
            <span className="mb-4 flex size-12 items-center justify-center rounded-lg bg-white/10 text-accent"><s.icon className="size-6" /></span>
            <p className="text-h4">{i + 1}. {s.t}</p>
            <p className="mt-1.5 text-body-s text-white/70">{s.d}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
