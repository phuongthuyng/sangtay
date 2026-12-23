import { CATEGORIES, PROVINCE_NAMES } from '@sangtay/shared';
import { Camera, ChevronDown, ChevronRight, ArrowRight, Gift, LayoutGrid, LocateFixed, MapPin, MessageCircle, Plus, ShieldCheck, Sparkles, Truck, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { CategoryIcon } from '@/components/CategoryIcon';
import { ProductGrid, ProductGridSkeleton, ProductRow } from '@/components/ProductCard';
import { Button, Chip, EmptyState, SectionHeader } from '@/components/ui';
import { usePosition } from '@/lib/geo';
import { recentListings } from '@/lib/local';
import { useFollowingListings, useHome, useRecentListings, useSearch } from '@/lib/queries';

const quickFilters: { key: string; label: string; query: Record<string, string> }[] = [
  { key: 'newest', label: 'Mới đăng', query: {} },
  { key: 'cheap', label: 'Giá tốt', query: { sort: 'price_asc' } },
  { key: 'warranty', label: 'Còn bảo hành', query: { warranty: 'true' } },
  { key: 'shipping', label: 'Giao hàng tận nơi', query: { shipping: 'true' } },
  { key: 'verified', label: 'Người bán xác thực', query: { verified: 'true' } },
  { key: 'free', label: 'Đồ miễn phí', query: { maxPrice: '0' } },
];

const VALUES = [
  { icon: Camera, t: 'Đăng tin 60 giây', d: 'Chụp ảnh, nhập giá, chọn khu vực — xong. Miễn phí 100%.' },
  { icon: MessageCircle, t: 'Chat trực tiếp', d: 'Nhắn tin, gửi ảnh, trả giá ngay trên Sang Tay, không lộ số.' },
  { icon: ShieldCheck, t: 'An toàn & minh bạch', d: 'Người bán xác thực, đánh giá công khai sau mỗi giao dịch.' },
  { icon: Truck, t: 'Giao hàng toàn quốc', d: 'Thanh toán qua Sang Tay, nhận hàng rồi mới chuyển tiền cho người bán.' },
];

const MoreLink = ({ to }: { to: string }) => (
  <Link to={to} className="flex shrink-0 items-center gap-1 text-label-m text-fg-brand">Xem tất cả <ChevronRight className="size-4" /></Link>
);

export default function Home() {
  const nav = useNavigate();
  const geo = usePosition();
  const home = useHome(geo.pos);
  const [province, setProvince] = useState('');
  const [filter, setFilter] = useState(quickFilters[0]!);
  const params = { ...(province && { province }), ...filter.query };
  const feed = useSearch({ ...params, pageSize: '20' });
  const following = useFollowingListings();
  const recentIds = recentListings.use();
  const recent = useRecentListings(recentIds);
  const allHref = `/tim-kiem?${new URLSearchParams(params)}`;

  return (
    <div className="container-page space-y-8 py-6">
      <section className="grid gap-4 lg:grid-cols-[1fr_384px]">
        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-[#ff7a38] to-[#e8430a] p-7 text-white sm:p-12">
          <div className="absolute -top-20 right-[-90px] size-[320px] rounded-full bg-white/10" />
          <div className="absolute -bottom-28 -right-10 size-[230px] rounded-full bg-white/10" />
          <div className="absolute bottom-4 right-[210px] hidden size-[120px] rounded-full bg-white/10 sm:block" />
          <div className="relative space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-label-s"><Sparkles className="size-3.5" /> Đồ cũ còn tốt, sang tay người cần</span>
            <h1 className="text-[28px] font-extrabold leading-[1.2] tracking-tight sm:text-[36px] xl:text-[42px]">Đồ cũ còn tốt,<br /><span className="xl:whitespace-nowrap">bán nhanh – mua rẻ – gần bạn</span></h1>
            <p className="max-w-[500px] text-body-l text-white/90">Đăng tin miễn phí trong 60 giây. Chat trực tiếp với người bán, hẹn xem hàng ngay tại khu vực của bạn.</p>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" variant="white" icon={<Plus className="size-5" />} onClick={() => nav('/dang-tin')}>Đăng tin miễn phí</Button>
              <Button size="lg" variant="glass" icon={<MapPin className="size-5" />} onClick={() => nav('/tim-kiem?sort=nearest')}>Khám phá tin gần bạn</Button>
            </div>
          </div>
        </div>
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

      <section className="rounded-xl bg-surface p-5 sm:p-6">
        <h2 className="mb-5 text-h2">Khám phá danh mục</h2>
        <div className="grid grid-cols-4 gap-x-2 gap-y-6 lg:grid-cols-7">
          {[...CATEGORIES, { slug: '', name: 'Tất cả', icon: '' }].map((c) => (
            <Link key={c.slug} to={c.slug ? `/tim-kiem?category=${c.slug}` : '/tim-kiem'} className="group flex flex-col items-center gap-2.5 text-center">
              <span className="flex size-14 items-center justify-center rounded-lg bg-brand-subtle text-fg-brand transition group-hover:-translate-y-0.5 group-hover:bg-brand group-hover:text-white sm:size-[72px] sm:rounded-xl">
                {c.slug ? <CategoryIcon name={c.icon} className="size-6 sm:size-8" strokeWidth={1.75} /> : <LayoutGrid className="size-6 sm:size-8" strokeWidth={1.75} />}
              </span>
              <span className="text-caption font-medium leading-tight sm:text-label-m">{c.name}</span>
            </Link>
          ))}
        </div>
      </section>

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
        {feed.isLoading ? <ProductGridSkeleton /> : feed.data && feed.data.items.length > 0 ? (
          <>
            <ProductGrid items={feed.data.items} />
            {feed.data.totalPages > 1 && <div className="mt-6 flex justify-center"><Button variant="outline" size="lg" onClick={() => nav(allHref)}>Xem thêm tin đăng</Button></div>}
          </>
        ) : (
          <div className="rounded-lg border border-dashed border-line-strong">
            {filter.key === 'free'
              ? <EmptyState icon={<Gift className="size-7" />} title="Chưa có ai tặng đồ ở đây" desc="Có món không dùng nữa? Đăng với giá 0 đ để tặng người cần." action={<Button onClick={() => nav('/dang-tin')}>Đăng đồ tặng</Button>} />
              : <EmptyState icon={<MapPin className="size-7" />} title="Chưa có tin phù hợp ở khu vực này" action={<Button variant="outline" onClick={() => { setProvince(''); setFilter(quickFilters[0]!); }}>Xem tin toàn quốc</Button>} />}
          </div>
        )}
      </section>

      <section>
        <SectionHeader title="Tin gần bạn" action={geo.pos ? <MoreLink to={`/tim-kiem?sort=nearest&lat=${geo.pos.lat}&lng=${geo.pos.lng}`} /> : undefined} />
        {!geo.pos ? (
          <div className="flex flex-col items-start gap-4 rounded-lg border border-dashed border-line-strong bg-surface p-5 sm:flex-row sm:items-center">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-fg-brand"><LocateFixed className="size-5" /></span>
            <p className="flex-1 text-body-s text-fg-2">{geo.status === 'denied' ? 'Không lấy được vị trí. Hãy cho phép truy cập vị trí trong trình duyệt rồi thử lại.' : 'Cho phép truy cập vị trí để xem đồ cũ đang bán quanh bạn, sắp xếp theo khoảng cách.'}</p>
            <Button variant="outline" icon={<MapPin className="size-4" />} loading={geo.status === 'loading'} onClick={geo.request}>Dùng vị trí của tôi</Button>
          </div>
        ) : (home.data?.nearby.length ?? 0) > 0
          ? <ProductRow items={home.data!.nearby} />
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

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {VALUES.map((v) => (
          <div key={v.t} className="rounded-xl bg-surface p-6">
            <span className="mb-3 flex size-12 items-center justify-center rounded-md bg-brand-subtle text-fg-brand"><v.icon className="size-6" /></span>
            <p className="text-h4">{v.t}</p>
            <p className="mt-1.5 text-body-s text-fg-2">{v.d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
