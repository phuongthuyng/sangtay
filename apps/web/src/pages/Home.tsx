import { CATEGORIES, PROVINCE_NAMES } from '@sangtay/shared';
import { ArrowRight, ChevronDown, Gift, LocateFixed, MapPin, ShieldCheck, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Budgets, CategoryTiles, Deals, Featured, Hero, HowItWorks, MoreLink, Sellers } from '@/components/HomeSections';
import { ProductGrid, ProductGridSkeleton, ProductRow } from '@/components/ProductCard';
import { Button, Chip, EmptyState, SectionHeader } from '@/components/ui';
import { WantedCard } from '@/components/WantedCard';
import { usePosition } from '@/lib/geo';
import { recentListings } from '@/lib/local';
import { useFollowingListings, useHome, useRecentListings, useSearch, useWanted } from '@/lib/queries';

const quickFilters: { key: string; label: string; query: Record<string, string> }[] = [
  { key: 'newest', label: 'Mới đăng', query: {} },
  { key: 'cheap', label: 'Giá tốt', query: { sort: 'price_asc' } },
  { key: 'warranty', label: 'Còn bảo hành', query: { warranty: 'true' } },
  { key: 'shipping', label: 'Giao hàng tận nơi', query: { shipping: 'true' } },
  { key: 'verified', label: 'Người bán xác thực', query: { verified: 'true' } },
  { key: 'free', label: 'Đồ miễn phí', query: { maxPrice: '0' } },
];

export default function Home() {
  const nav = useNavigate();
  const geo = usePosition();
  const home = useHome(geo.pos);
  const [province, setProvince] = useState('');
  const [filter, setFilter] = useState(quickFilters[0]!);
  const params = { ...(province && { province }), ...filter.query };
  const feed = useSearch({ ...params, pageSize: '30' });
  // danh sách mặc định bỏ các tin đã hiện ở "Tin nổi bật"
  const shown = new Set(filter.key === 'newest' && !province ? home.data?.priority.map((l) => l.id) : []);
  const feedItems = (feed.data?.items ?? []).filter((l) => !shown.has(l.id)).slice(0, 20);
  const wanted = useWanted({ pageSize: '3' });
  const following = useFollowingListings();
  const recentIds = recentListings.use();
  const recent = useRecentListings(recentIds);
  const allHref = `/tim-kiem?${new URLSearchParams(params)}`;

  return (
    <div className="container-page space-y-10 py-6">
      <section className="grid gap-4 lg:grid-cols-[1fr_384px]">
        <Hero photos={home.data?.priority ?? []} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Link to="/quan-ly-tin" className="group rounded-xl bg-[#141925] p-6 text-white">
            <span className="mb-3 flex size-10 items-center justify-center rounded-md bg-white/15 text-accent"><Zap className="size-5" /></span>
            <p className="text-h3">Tin của bạn bị trôi?</p>
            <p className="mt-1.5 text-body-s text-white/70">Đẩy tin để lên đầu danh mục và trang chủ.</p>
            <span className="mt-2.5 inline-flex items-center gap-1 text-label-m text-accent">Tìm hiểu Đẩy tin <ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
          </Link>
          <Link to="/an-toan" className="group rounded-xl bg-success-subtle p-6">
            <span className="mb-3 flex size-10 items-center justify-center rounded-md bg-surface text-success-fg"><ShieldCheck className="size-5" /></span>
            <p className="text-h3">Mua bán an toàn</p>
            <p className="mt-1.5 text-body-s text-fg-2">Không chuyển cọc trước khi xem hàng. Gặp mặt nơi công cộng.</p>
            <span className="mt-2.5 inline-flex items-center gap-1 text-label-m text-success-fg">Xem mẹo an toàn <ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
          </Link>
        </div>
      </section>

      <section>
        <SectionHeader title="Khám phá danh mục" action={<MoreLink to="/tim-kiem" />} />
        <CategoryTiles categories={home.data?.categories ?? CATEGORIES.map((c) => ({ ...c, count: 0 }))} />
      </section>

      <Featured items={home.data?.priority ?? []} />
      <Deals items={home.data?.deals ?? []} />

      <section>
        <SectionHeader title="Tin đăng dành cho bạn" action={<MoreLink to={allHref} />} />
        <div className="mb-4 flex gap-2 overflow-x-auto scrollbar-none">
          <label className="relative inline-flex h-9 shrink-0 items-center rounded-full border border-brand bg-brand-subtle pl-3 pr-8 text-body-s font-medium text-fg-brand">
            <MapPin className="mr-1.5 size-4" />
            <select value={province} onChange={(e) => setProvince(e.target.value)} className="cursor-pointer appearance-none bg-transparent outline-none" aria-label="Khu vực">
              <option value="">Toàn quốc</option>
              {PROVINCE_NAMES.map((p) => <option key={p}>{p}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 size-4" />
          </label>
          {quickFilters.map((f) => <Chip key={f.key} selected={filter.key === f.key} onClick={() => setFilter(f)}>{f.label}</Chip>)}
        </div>
        {feed.isLoading ? <ProductGridSkeleton /> : feedItems.length > 0 ? (
          <>
            <ProductGrid items={feedItems} />
            {(feed.data?.total ?? 0) > feedItems.length && <div className="mt-6 flex justify-center"><Button variant="outline" size="lg" onClick={() => nav(allHref)}>Xem thêm tin đăng</Button></div>}
          </>
        ) : (
          <div className="rounded-lg border border-dashed border-line-strong">
            {filter.key === 'free'
              ? <EmptyState icon={<Gift className="size-7" />} title="Chưa có ai tặng đồ ở đây" desc="Có món không dùng nữa? Đăng với giá 0 đ để tặng người cần." action={<Button onClick={() => nav('/dang-tin')}>Đăng đồ tặng</Button>} />
              : <EmptyState icon={<MapPin className="size-7" />} title="Chưa có tin phù hợp ở khu vực này" action={<Button variant="outline" onClick={() => { setProvince(''); setFilter(quickFilters[0]!); }}>Xem tin toàn quốc</Button>} />}
          </div>
        )}
      </section>

      <Budgets />

      {(wanted.data?.items.length ?? 0) > 0 && (
        <section className="reveal">
          <SectionHeader title="Người mua đang cần" action={<MoreLink to="/can-mua" />} />
          <div className="flex snap-x gap-3 overflow-x-auto pb-2 scrollbar-none lg:grid lg:grid-cols-3">
            {wanted.data!.items.map((p) => <WantedCard key={p.id} post={p} className="w-[82%] shrink-0 snap-start sm:w-[46%] lg:w-auto" />)}
          </div>
        </section>
      )}

      <Sellers items={home.data?.sellers ?? []} />

      <section>
        <SectionHeader title="Tin gần bạn" action={geo.pos ? <MoreLink to={`/tim-kiem?sort=nearest&lat=${geo.pos.lat}&lng=${geo.pos.lng}`} /> : undefined} />
        {!geo.pos ? (
          <div className="flex flex-col items-start gap-4 rounded-lg border border-dashed border-line-strong bg-surface p-5 sm:flex-row sm:items-center">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-fg-brand"><LocateFixed className="size-5" /></span>
            <p className="flex-1 text-body-s text-fg-2">{geo.status === 'denied' ? 'Không lấy được vị trí. Hãy cho phép truy cập vị trí trong trình duyệt rồi thử lại.' : 'Cho phép truy cập vị trí để xem đồ cũ đang bán quanh bạn, sắp xếp theo khoảng cách.'}</p>
            <Button variant="outline" icon={<MapPin className="size-4" />} loading={geo.status === 'loading'} onClick={geo.request}>Dùng vị trí của tôi</Button>
          </div>
        ) : (home.data?.nearby?.length ?? 0) > 0
          ? <ProductRow items={home.data!.nearby!} />
          : <p className="text-body-s text-fg-3">Chưa có tin nào trong bán kính 30 km quanh bạn.</p>}
      </section>

      {(following.data?.length ?? 0) > 0 && (
        <section>
          <SectionHeader title="Từ người bán bạn theo dõi" />
          <ProductRow items={following.data!} />
        </section>
      )}

      {(recent.data?.length ?? 0) > 0 && (
        <section>
          <SectionHeader title="Tin bạn vừa xem" action={<button type="button" onClick={() => recentListings.clear()} className="text-label-m text-fg-2 hover:text-fg">Xoá lịch sử</button>} />
          <ProductRow items={recent.data!} />
        </section>
      )}

      <HowItWorks />
    </div>
  );
}
