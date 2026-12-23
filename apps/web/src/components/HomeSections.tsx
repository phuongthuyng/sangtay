import { formatPrice, formatPriceShort, type HomeData, type HomeSeller, type ListingCard } from '@sangtay/shared';
import { BadgeCheck, Camera, ChevronRight, Gift, LayoutGrid, MapPin, MessageCircle, PackageCheck, Plus, Sparkles, Star, Truck } from 'lucide-react';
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

const POLAROIDS = ['left-0 top-0 -rotate-[8deg]', 'right-0 top-[72px] rotate-[6deg] z-10', 'left-[14px] top-[176px] -rotate-[3deg] z-20'];

/** Ảnh thật của các tin ưu tiên xếp như chồng ảnh, bấm vào mở tin */
export function Hero({ photos }: { photos: ListingCard[] }) {
  const nav = useNavigate();
  return (
    <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-[#ff7a38] to-[#e8430a] p-7 text-white sm:p-10 xl:pr-[300px]">
      <div className="absolute -top-20 right-[-90px] size-[320px] rounded-full bg-white/10" />
      <div className="absolute -bottom-28 right-24 size-[260px] rounded-full bg-[#ffb648]/25" />
      <div className="relative space-y-5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-label-s"><Sparkles className="size-3.5" /> Đồ cũ còn tốt, sang tay người cần</span>
        <h1 className="text-[28px] font-extrabold leading-[1.2] tracking-tight sm:text-[36px] xl:text-[40px]">Đồ cũ còn tốt,<br />bán nhanh – mua rẻ –<br className="hidden xl:block" /> gần bạn</h1>
        <p className="max-w-[460px] text-body-l text-white/90">Đăng tin miễn phí trong 60 giây. Chat trực tiếp với người bán, hẹn xem hàng ngay tại khu vực của bạn.</p>
        <div className="flex flex-wrap gap-3">
          <Button size="lg" variant="white" icon={<Plus className="size-5" />} onClick={() => nav('/dang-tin')}>Đăng tin miễn phí</Button>
          <Button size="lg" variant="glass" icon={<MapPin className="size-5" />} onClick={() => nav('/tim-kiem?sort=nearest')}>Khám phá tin gần bạn</Button>
        </div>
      </div>
      <div className="absolute right-8 top-1/2 hidden h-[352px] w-[256px] -translate-y-1/2 xl:block">
        {photos.slice(0, 3).map((l, i) => (
          <Link key={l.id} to={listingHref(l)} aria-label={l.title} className={cn('absolute w-[134px] rounded-md bg-white p-2 pb-2.5 shadow-lg transition duration-300 hover:z-30 hover:rotate-0 hover:scale-105', POLAROIDS[i])}>
            <Media src={l.image} category={l.category} alt="" className="aspect-square w-full rounded-xs" />
            <span className="mt-2 block text-center text-price-s text-[#d92d20]">{formatPriceShort(l.price)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function CategoryTiles({ categories }: { categories: HomeData['categories'] }) {
  const tiles = [...categories.map((c) => ({ ...c, to: `/tim-kiem?category=${c.slug}` })), { slug: 'all', name: 'Tất cả', icon: '', tint: ['#fff4ed', '#ffd6bd'] as [string, string], count: 0, to: '/tim-kiem' }];
  return (
    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 lg:grid-cols-7">
      {tiles.map((c) => (
        <Link key={c.slug} to={c.to} style={{ '--tint-a': c.tint[0], '--tint-b': c.tint[1] } as CSSProperties}
          className="cat-tint group relative flex h-[104px] flex-col justify-between overflow-hidden rounded-lg p-3 transition last:col-span-2 hover:-translate-y-1 hover:shadow-md sm:h-[116px] sm:last:col-span-1">
          <span className="relative z-10 text-label-s leading-snug text-fg sm:text-label-m">{c.name}</span>
          {c.count > 0 && <span className="relative z-10 text-caption text-fg-2">{c.count} tin</span>}
          <span className="absolute -bottom-2 -right-2 transition duration-300 group-hover:-rotate-6 group-hover:scale-110">
            {c.icon ? <CategoryIcon name={c.icon} className="size-16 opacity-80" strokeWidth={1.25} /> : <LayoutGrid className="size-16 opacity-80" strokeWidth={1.25} />}
          </span>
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
    <section className="reveal rounded-xl bg-gradient-to-r from-[#ffe1cc] to-[#ffd0d6] p-4 sm:p-6 dark:from-[#4a2314] dark:to-[#4a1a24]">
      <div className="mb-3 flex items-end justify-between gap-4">
        <div><h2 className="text-h2">Vừa giảm giá</h2><p className="text-body-s text-fg-2">Người bán đã hạ giá so với giá đăng ban đầu</p></div>
        <MoreLink to="/tim-kiem?discount=true" />
      </div>
      <ProductRow items={items} />
    </section>
  );
}

const BUDGETS = [
  { label: 'Đồ miễn phí', sub: 'Tặng lại cho người cần', to: '/tim-kiem?maxPrice=0', bg: 'from-[#0f9d6c] to-[#0b7a5b]', icon: Gift },
  { label: 'Dưới 500K', sub: 'Đồ nhỏ, dùng ngay', to: '/tim-kiem?minPrice=1000&maxPrice=500000', bg: 'from-[#5b5bd6] to-[#4338b8]' },
  { label: '500K – 2 triệu', sub: 'Gia dụng, thể thao', to: '/tim-kiem?minPrice=500000&maxPrice=2000000', bg: 'from-[#e0457b] to-[#b8255c]' },
  { label: '2 – 10 triệu', sub: 'Điện thoại, laptop, nội thất', to: '/tim-kiem?minPrice=2000000&maxPrice=10000000', bg: 'from-[#1f7ae0] to-[#1259b5]' },
];

export function Budgets() {
  return (
    <section className="reveal">
      <SectionHeader title="Mua theo túi tiền" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {BUDGETS.map((b) => (
          <Link key={b.label} to={b.to} className={cn('group relative overflow-hidden rounded-xl bg-gradient-to-br p-4 text-white transition hover:-translate-y-1 hover:shadow-lg sm:p-6', b.bg)}>
            <span className="absolute -right-8 -top-10 size-32 rounded-full bg-white/10 transition duration-500 group-hover:scale-125" />
            <p className="relative text-[18px] font-extrabold leading-tight sm:text-[22px]">{b.label}</p>
            <p className="relative mt-1 text-body-s text-white/85">{b.sub}</p>
            <ChevronRight className="relative mt-4 size-5 transition group-hover:translate-x-1" />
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
