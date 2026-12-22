import { CATEGORIES, PROVINCE_NAMES } from '@sangtay/shared';
import { ArrowRight, ChevronDown, LocateFixed, MapPin, MessageCircle, Plus, ShieldCheck, Sparkles, Truck, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { CategoryIcon } from '@/components/CategoryIcon';
import { ProductCard, ProductGrid, ProductGridSkeleton } from '@/components/ProductCard';
import { Button, Chip, SectionHeader } from '@/components/ui';
import { usePosition } from '@/lib/geo';
import { useHome, useSearch } from '@/lib/queries';

const quickFilters = [
  { key: 'newest', label: 'Mới đăng' },
  { key: 'cheap', label: 'Giá tốt' },
  { key: 'shipping', label: 'Giao hàng tận nơi' },
  { key: 'like_new', label: 'Như mới' },
] as const;

export default function Home() {
  const nav = useNavigate();
  const geo = usePosition();
  const home = useHome(geo.pos);
  const [province, setProvince] = useState('');
  const [filter, setFilter] = useState<(typeof quickFilters)[number]['key']>('newest');
  const feed = useSearch({
    province: province || undefined,
    sort: filter === 'cheap' ? 'price_asc' : 'newest',
    shipping: filter === 'shipping' ? 'true' : undefined,
    condition: filter === 'like_new' ? 'new,like_new' : undefined,
    pageSize: '20',
  });
  const catCount = Object.fromEntries((home.data?.categories ?? []).map((c) => [c.slug, c.count]));

  return (
    <div className="container-page space-y-10 py-6">
      {/* Hero */}
      <section className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-[#ff7a38] to-[#e8430a] p-8 text-white sm:p-10">
          <div className="absolute -right-16 -top-20 size-72 rounded-full bg-white/10" />
          <div className="absolute -bottom-24 right-24 size-56 rounded-full bg-white/10" />
          <div className="relative max-w-xl space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-label-s"><Sparkles className="size-3.5" /> Đồ cũ còn tốt — sang tay người cần</span>
            <h1 className="text-[32px] font-extrabold leading-[1.15] tracking-tight sm:text-[40px] xl:text-[44px]">Đồ cũ còn tốt,<br />bán nhanh – mua rẻ – gần bạn</h1>
            <p className="text-body-l text-white/90">Đăng tin miễn phí trong 60 giây. Chat trực tiếp với người bán, hẹn xem hàng ngay tại khu vực của bạn.</p>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" variant="white" icon={<Plus className="size-5" />} onClick={() => nav('/dang-tin')}>Đăng tin miễn phí</Button>
              <Button size="lg" variant="glass" icon={<MapPin className="size-5" />} onClick={() => nav('/tim-kiem')}>Khám phá tin gần bạn</Button>
            </div>
          </div>
        </div>
        <div className="grid gap-4">
          <Link to="/dang-tin" className="group rounded-xl bg-[#141925] p-6 text-white">
            <span className="mb-3 flex size-10 items-center justify-center rounded-md bg-white/10 text-accent"><Zap className="size-5" /></span>
            <p className="text-h3">Bán nhanh gấp 5 lần</p>
            <p className="mt-1 text-body-s text-white/70">Bật “Tin ưu tiên” để tin luôn nằm đầu danh mục và trang chủ.</p>
            <span className="mt-3 inline-flex items-center gap-1 text-label-m text-accent">Đăng tin ngay <ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
          </Link>
          <Link to="/an-toan" className="group rounded-xl border border-line bg-success-subtle p-6">
            <span className="mb-3 flex size-10 items-center justify-center rounded-md bg-surface text-success"><ShieldCheck className="size-5" /></span>
            <p className="text-h3">Mua bán an toàn</p>
            <p className="mt-1 text-body-s text-fg-2">Thanh toán qua VNPay hoặc chuyển khoản VietQR: tiền được giữ đến khi bạn nhận hàng.</p>
            <span className="mt-3 inline-flex items-center gap-1 text-label-m text-success-fg">Xem mẹo an toàn <ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
          </Link>
        </div>
      </section>

      {/* Danh mục */}
      <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="mb-5 text-h2">Khám phá danh mục</h2>
        <div className="grid grid-cols-4 gap-y-5 sm:grid-cols-5 lg:grid-cols-7 xl:grid-cols-[repeat(13,minmax(0,1fr))]">
          {CATEGORIES.map((c) => (
            <Link key={c.slug} to={`/tim-kiem?category=${c.slug}`} className="group flex flex-col items-center gap-2 text-center">
              <span className="flex size-14 items-center justify-center rounded-lg bg-brand-subtle text-fg-brand transition group-hover:-translate-y-0.5 group-hover:bg-brand group-hover:text-white">
                <CategoryIcon name={c.icon} className="size-6" strokeWidth={1.75} />
              </span>
              <span className="text-caption font-medium leading-tight text-fg sm:text-body-s">{c.name}</span>
              {catCount[c.slug] != null && <span className="-mt-1.5 text-[11px] text-fg-3">{catCount[c.slug]} tin</span>}
            </Link>
          ))}
        </div>
      </section>

      {/* Tin ưu tiên */}
      {(home.data?.priority.length ?? 0) > 0 && (
        <section>
          <SectionHeader title="Tin ưu tiên" action={<Link to="/tim-kiem" className="flex items-center gap-1 text-label-m text-fg-brand">Xem tất cả <ArrowRight className="size-4" /></Link>} />
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 scrollbar-none sm:gap-4">
            {home.data!.priority.map((l) => (
              <div key={l.id} className="w-[46%] shrink-0 snap-start sm:w-[30%] lg:w-[calc((100%-64px)/5)]"><ProductCard listing={l} /></div>
            ))}
          </div>
        </section>
      )}

      {/* Tin gần bạn (Goong / toạ độ quận huyện) */}
      <section>
        <SectionHeader title="Tin gần bạn" action={geo.pos ? <Link to={`/tim-kiem?sort=nearest&lat=${geo.pos.lat}&lng=${geo.pos.lng}`} className="flex items-center gap-1 text-label-m text-fg-brand">Xem tất cả <ArrowRight className="size-4" /></Link> : undefined} />
        {!geo.pos ? (
          <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-5 sm:flex-row sm:items-center">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-fg-brand"><LocateFixed className="size-5" /></span>
            <p className="flex-1 text-body-s text-fg-2">{geo.status === 'denied' ? 'Không lấy được vị trí. Hãy cho phép truy cập vị trí trong trình duyệt rồi thử lại.' : 'Cho phép truy cập vị trí để xem đồ cũ đang bán quanh bạn, sắp xếp theo khoảng cách.'}</p>
            <Button variant="outline" icon={<MapPin className="size-4" />} loading={geo.status === 'loading'} onClick={geo.request}>Dùng vị trí của tôi</Button>
          </div>
        ) : (home.data?.nearby.length ?? 0) > 0 ? (
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 scrollbar-none sm:gap-4">
            {home.data!.nearby.map((l) => (
              <div key={l.id} className="w-[46%] shrink-0 snap-start sm:w-[30%] lg:w-[calc((100%-64px)/5)]"><ProductCard listing={l} /></div>
            ))}
          </div>
        ) : <p className="text-body-s text-fg-3">Chưa có tin nào trong bán kính 30 km quanh bạn.</p>}
      </section>

      {/* Tin dành cho bạn */}
      <section>
        <SectionHeader title="Tin đăng dành cho bạn" action={<Link to="/tim-kiem" className="flex items-center gap-1 text-label-m text-fg-brand">Xem tất cả <ArrowRight className="size-4" /></Link>} />
        <div className="mb-4 flex gap-2 overflow-x-auto scrollbar-none">
          <label className="relative inline-flex h-8 shrink-0 items-center rounded-full border border-brand bg-brand-subtle pl-3 pr-7 text-label-s text-fg-brand">
            <MapPin className="mr-1 size-3.5" />
            <select value={province} onChange={(e) => setProvince(e.target.value)} className="appearance-none bg-transparent outline-none" aria-label="Khu vực">
              <option value="">Toàn quốc</option>
              {PROVINCE_NAMES.map((p) => <option key={p}>{p}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 size-3.5" />
          </label>
          {quickFilters.map((f) => <Chip key={f.key} selected={filter === f.key} onClick={() => setFilter(f.key)}>{f.label}</Chip>)}
        </div>
        {feed.isLoading ? <ProductGridSkeleton /> : feed.data && feed.data.items.length > 0 ? (
          <ProductGrid items={feed.data.items} />
        ) : (
          <p className="rounded-lg border border-dashed border-line py-12 text-center text-fg-3">Chưa có tin phù hợp ở khu vực này.</p>
        )}
        <div className="mt-6 flex justify-center">
          <Button variant="outline" size="lg" onClick={() => nav(`/tim-kiem${province ? `?province=${encodeURIComponent(province)}` : ''}`)}>Xem thêm tin đăng</Button>
        </div>
      </section>

      {/* Giá trị */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Plus, t: 'Đăng tin 60 giây', d: 'Chụp ảnh, nhập giá, chọn khu vực — xong. Miễn phí 100%.' },
          { icon: MessageCircle, t: 'Chat trực tiếp', d: 'Nhắn tin realtime, hẹn gặp ngay trên Sang Tay, không lộ số điện thoại.' },
          { icon: ShieldCheck, t: 'An toàn & minh bạch', d: 'Người bán xác thực, đánh giá công khai sau mỗi giao dịch.' },
          { icon: Truck, t: 'Giao hàng toàn quốc', d: 'Thanh toán qua Sang Tay, nhận hàng rồi mới chuyển tiền cho người bán.' },
        ].map((v) => (
          <div key={v.t} className="rounded-lg border border-line bg-surface p-5">
            <span className="mb-3 flex size-10 items-center justify-center rounded-md bg-brand-subtle text-fg-brand"><v.icon className="size-5" /></span>
            <p className="text-h4">{v.t}</p>
            <p className="mt-1 text-body-s text-fg-2">{v.d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
