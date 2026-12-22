import { CATEGORIES, CONDITIONS, PROVINCE_NAMES, SORTS, categoryBySlug, formatPriceShort } from '@sangtay/shared';
import { LayoutGrid, List, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { CategoryIcon } from '@/components/CategoryIcon';
import { Breadcrumb, Pagination } from '@/components/nav';
import { ProductCard, ProductGridSkeleton } from '@/components/ProductCard';
import { Button, Chip, EmptyState, Select, Toggle } from '@/components/ui';
import { cn } from '@/lib/cn';
import { usePosition } from '@/lib/geo';
import { useSearch } from '@/lib/queries';

const PRICE_PRESETS: [string, number | undefined, number | undefined][] = [
  ['Dưới 1 triệu', undefined, 1_000_000],
  ['1 – 5 triệu', 1_000_000, 5_000_000],
  ['5 – 15 triệu', 5_000_000, 15_000_000],
  ['15 – 50 triệu', 15_000_000, 50_000_000],
  ['Trên 50 triệu', 50_000_000, undefined],
];

function Filters({ params, set }: { params: URLSearchParams; set: (k: Record<string, string | undefined>) => void }) {
  const [min, setMin] = useState(params.get('minPrice') ?? '');
  const [max, setMax] = useState(params.get('maxPrice') ?? '');
  useEffect(() => { setMin(params.get('minPrice') ?? ''); setMax(params.get('maxPrice') ?? ''); }, [params]);
  const cat = params.get('category') ?? '';
  const conds = (params.get('condition') ?? '').split(',').filter(Boolean);
  const box = 'space-y-3 border-b border-line pb-5';
  return (
    <div className="space-y-5">
      <div className={box}>
        <p className="text-label-m">Danh mục</p>
        <div className="space-y-0.5">
          <button onClick={() => set({ category: undefined })} className={cn('flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left', !cat ? 'bg-brand-subtle font-semibold text-fg-brand' : 'hover:bg-subtle')}>
            <LayoutGrid className="size-4" /> Tất cả
          </button>
          {CATEGORIES.map((c) => (
            <button key={c.slug} onClick={() => set({ category: c.slug })} className={cn('flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left', cat === c.slug ? 'bg-brand-subtle font-semibold text-fg-brand' : 'text-fg-2 hover:bg-subtle')}>
              <CategoryIcon name={c.icon} className="size-4" /> {c.name}
            </button>
          ))}
        </div>
      </div>
      <div className={box}>
        <p className="text-label-m">Khu vực</p>
        <Select value={params.get('province') ?? ''} onChange={(e) => set({ province: e.target.value || undefined })} className="h-10 text-sm">
          <option value="">Toàn quốc</option>
          {PROVINCE_NAMES.map((p) => <option key={p}>{p}</option>)}
        </Select>
        <p className="pt-1 text-caption text-fg-3">Quanh vị trí của tôi</p>
        <div className="flex flex-wrap gap-1.5">
          {['2', '5', '10', '30'].map((r) => {
            const on = params.get('radiusKm') === r;
            return <Chip key={r} selected={on} onClick={() => set({ radiusKm: on ? undefined : r })}>{r} km</Chip>;
          })}
        </div>
      </div>
      <div className={box}>
        <p className="text-label-m">Khoảng giá</p>
        <div className="flex flex-wrap gap-1.5">
          {PRICE_PRESETS.map(([l, a, b]) => {
            const on = (params.get('minPrice') ?? '') === String(a ?? '') && (params.get('maxPrice') ?? '') === String(b ?? '');
            return <Chip key={l} selected={on} onClick={() => set(on ? { minPrice: undefined, maxPrice: undefined } : { minPrice: a?.toString(), maxPrice: b?.toString() })}>{l}</Chip>;
          })}
        </div>
        <form className="grid grid-cols-[1fr_auto_1fr] items-center gap-2" onSubmit={(e) => { e.preventDefault(); set({ minPrice: min || undefined, maxPrice: max || undefined }); }}>
          <input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} placeholder="Từ (đ)" className="h-10 w-full min-w-0 rounded-md border border-line bg-surface px-3 text-sm" />
          <span className="text-fg-3">–</span>
          <input inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))} placeholder="Đến (đ)" className="h-10 w-full min-w-0 rounded-md border border-line bg-surface px-3 text-sm" />
          <Button size="sm" variant="secondary" className="col-span-3 h-9" type="submit">Áp dụng</Button>
        </form>
      </div>
      <div className={box}>
        <p className="text-label-m">Tình trạng</p>
        {CONDITIONS.map((c) => (
          <label key={c.value} className="flex cursor-pointer items-center gap-2.5 text-fg-2">
            <input type="checkbox" className="size-4 accent-[#ff5a1f]" checked={conds.includes(c.value)}
              onChange={(e) => {
                const next = e.target.checked ? [...conds, c.value] : conds.filter((x) => x !== c.value);
                set({ condition: next.join(',') || undefined });
              }} />
            {c.label}
          </label>
        ))}
      </div>
      <Toggle checked={params.get('shipping') === 'true'} onChange={(v) => set({ shipping: v ? 'true' : undefined })} label="Mua qua Sang Tay" hint="Thanh toán đảm bảo, giao hàng tận nơi" />
    </div>
  );
}

export default function Search() {
  const [params, setParams] = useSearchParams();
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [drawer, setDrawer] = useState(false);
  const page = Number(params.get('page') ?? 1);
  const query = Object.fromEntries(params.entries());
  const { data, isLoading, isFetching } = useSearch({ ...query, pageSize: '20' });
  const set = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    if (!('page' in patch)) next.delete('page');
    setParams(next);
    setDrawer(false);
  };
  // "Gần tôi nhất" / bán kính cần toạ độ: lấy từ trình duyệt rồi gắn vào URL
  const geo = usePosition();
  const needsPos = (params.get('sort') === 'nearest' || params.get('radiusKm')) && !params.get('lat');
  useEffect(() => {
    if (!needsPos) return;
    if (geo.pos) set({ lat: String(geo.pos.lat), lng: String(geo.pos.lng), page: params.get('page') ?? undefined });
    else if (geo.status === 'idle') geo.request();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsPos, geo.pos, geo.status]);
  const q = params.get('q');
  const cat = categoryBySlug(params.get('category') ?? '');
  const minP = params.get('minPrice'); const maxP = params.get('maxPrice');
  const active: [string, string, Record<string, undefined>][] = [];
  if (q) active.push(['q', `“${q}”`, { q: undefined }]);
  if (cat) active.push(['category', cat.name, { category: undefined }]);
  if (params.get('province')) active.push(['province', params.get('province')!, { province: undefined }]);
  if (minP || maxP) active.push(['price', `${minP ? formatPriceShort(+minP) : '0'} – ${maxP ? formatPriceShort(+maxP) : '∞'}`, { minPrice: undefined, maxPrice: undefined }]);
  if (params.get('condition')) active.push(['condition', 'Tình trạng', { condition: undefined }]);
  if (params.get('shipping')) active.push(['shipping', 'Mua qua Sang Tay', { shipping: undefined }]);
  if (params.get('radiusKm')) active.push(['radius', `Trong ${params.get('radiusKm')} km`, { radiusKm: undefined }]);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [page]);

  return (
    <div className="container-page py-6">
      <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, ...(cat ? [{ label: cat.name }] : [{ label: 'Tìm kiếm' }])]} />
      <div className="mt-4 grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="hidden self-start rounded-lg border border-line bg-surface p-5 lg:sticky lg:top-32 lg:block">
          <Filters params={params} set={set} />
        </aside>
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-h2">{q ? <>Kết quả cho “{q}”</> : cat ? cat.name : 'Tất cả tin đăng'}</h1>
              <p className="text-fg-3">{isLoading ? 'Đang tìm…' : `${data?.total ?? 0} tin đăng`}{params.get('province') ? ` tại ${params.get('province')}` : ' trên toàn quốc'}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" className="lg:hidden" icon={<SlidersHorizontal className="size-4" />} onClick={() => setDrawer(true)}>Bộ lọc</Button>
              <Select value={params.get('sort') ?? 'newest'} onChange={(e) => set({ sort: e.target.value })} className="h-10 w-auto text-sm" aria-label="Sắp xếp">
                {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
              <div className="hidden rounded-md border border-line bg-surface p-0.5 sm:flex">
                {(['grid', 'list'] as const).map((l) => (
                  <button key={l} onClick={() => setLayout(l)} aria-label={l === 'grid' ? 'Dạng lưới' : 'Dạng danh sách'} className={cn('flex size-9 items-center justify-center rounded-sm', layout === l ? 'bg-brand-subtle text-fg-brand' : 'text-fg-3')}>
                    {l === 'grid' ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {active.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {active.map(([k, label, patch]) => (
                <Chip key={k} selected onClick={() => set(patch)}>{label} <X className="size-3.5" /></Chip>
              ))}
              <button onClick={() => setParams(new URLSearchParams())} className="text-label-s text-link">Xoá tất cả</button>
            </div>
          )}
          <div className={cn('transition-opacity', isFetching && !isLoading && 'opacity-60')}>
            {isLoading ? <ProductGridSkeleton count={8} /> : !data?.items.length ? (
              <EmptyState icon={<SearchX className="size-7" />} title="Không tìm thấy tin phù hợp" desc="Thử bỏ bớt bộ lọc, đổi từ khoá (có thể gõ không dấu) hoặc mở rộng khu vực." action={<Button variant="outline" onClick={() => setParams(new URLSearchParams())}>Xoá bộ lọc</Button>} />
            ) : layout === 'grid' ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">{data.items.map((l) => <ProductCard key={l.id} listing={l} />)}</div>
            ) : (
              <div className="space-y-3">{data.items.map((l) => <ProductCard key={l.id} listing={l} layout="list" />)}</div>
            )}
          </div>
          {data && <div className="pt-4"><Pagination page={page} totalPages={data.totalPages} onChange={(p) => set({ page: String(p) })} /></div>}
        </div>
      </div>
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 right-0 w-[88%] max-w-sm overflow-y-auto bg-surface p-5">
            <div className="mb-4 flex items-center justify-between"><p className="text-h3">Bộ lọc</p><button onClick={() => setDrawer(false)} aria-label="Đóng"><X className="size-5" /></button></div>
            <Filters params={params} set={set} />
          </div>
        </div>
      )}
    </div>
  );
}
