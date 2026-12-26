import { CATEGORIES, CONDITIONS, PROVINCES, PROVINCE_NAMES, SORTS, categoryBySlug, conditionLabel, formatPriceShort, type SearchFacets } from '@sangtay/shared';
import { ChevronDown, LayoutGrid, List, MapPin, Plus, SearchX, SlidersHorizontal, Tag, X } from 'lucide-react';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { LoadError } from '@/components/LoadError';
import { Breadcrumb, Pagination } from '@/components/nav';
import { ProductCard, ProductGridSkeleton } from '@/components/ProductCard';
import { SaveSearchButton } from '@/components/SaveSearchButton';
import { Button, Chip, EmptyState, Radio, Select, Toggle } from '@/components/ui';
import { cn } from '@/lib/cn';
import { usePosition } from '@/lib/geo';
import { useFacets, useSearch } from '@/lib/queries';
import { useTitle } from '@/lib/title';

type Patch = Record<string, string | undefined>;

const M = 1_000_000;
/** Các mốc của thanh trượt; mốc cuối nghĩa là không giới hạn */
const PRICE_STOPS = [0, 0.5 * M, M, 2 * M, 3 * M, 5 * M, 7 * M, 10 * M, 15 * M, 20 * M, 30 * M, 50 * M, 100 * M, 300 * M, 500 * M, 1000 * M, Infinity];
const LAST = PRICE_STOPS.length - 1;
const stopFor = (price: string | null, fallback: number) => {
  if (price == null) return fallback;
  const i = PRICE_STOPS.findIndex((s) => s >= Number(price));
  return i < 0 ? LAST : i;
};
const groupDigits = (s: string) => (s ? Number(s).toLocaleString('vi-VN') : '');

function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border-b border-line px-5 py-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between text-label-l">
        {title} <ChevronDown className={cn('size-4 text-fg-2 transition', !open && '-rotate-90')} />
      </button>
      {open && <div className="mt-3 space-y-3">{children}</div>}
    </div>
  );
}

function PriceFilter({ params, set }: { params: URLSearchParams; set: (p: Patch) => void }) {
  const minParam = params.get('minPrice');
  const maxParam = params.get('maxPrice');
  const [min, setMin] = useState(minParam ?? '');
  const [max, setMax] = useState(maxParam ?? '');
  const [range, setRange] = useState<[number, number]>([0, LAST]);
  useEffect(() => {
    setMin(minParam ?? '');
    setMax(maxParam ?? '');
    setRange([stopFor(minParam, 0), stopFor(maxParam, LAST)]);
  }, [minParam, maxParam]);

  const move = (i: 0 | 1, v: number) => {
    const next: [number, number] = i === 0 ? [Math.min(v, range[1] - 1), range[1]] : [range[0], Math.max(v, range[0] + 1)];
    setRange(next);
    setMin(next[0] === 0 ? '' : String(PRICE_STOPS[next[0]]));
    setMax(next[1] === LAST ? '' : String(PRICE_STOPS[next[1]]));
  };
  const commit = () => { if (min !== (minParam ?? '') || max !== (maxParam ?? '')) set({ minPrice: min || undefined, maxPrice: max || undefined }); };
  const input = 'h-10 w-full min-w-0 rounded-md border border-line bg-surface px-3 text-sm outline-none focus:border-brand';
  return (
    <>
      <form className="grid grid-cols-[1fr_auto_1fr] items-center gap-2" onSubmit={(e) => { e.preventDefault(); commit(); }}>
        <input inputMode="numeric" aria-label="Giá từ" value={groupDigits(min)} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} onBlur={commit} placeholder="Từ" className={input} />
        <span className="text-fg-3">–</span>
        <input inputMode="numeric" aria-label="Giá đến" value={groupDigits(max)} onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))} onBlur={commit} placeholder="Đến" className={input} />
        <button type="submit" hidden />
      </form>
      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-muted" />
        <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-brand" style={{ left: `${(range[0] / LAST) * 100}%`, right: `${100 - (range[1] / LAST) * 100}%` }} />
        {([0, 1] as const).map((i) => (
          <input key={i} type="range" min={0} max={LAST} value={range[i]} aria-label={i === 0 ? 'Kéo giá thấp nhất' : 'Kéo giá cao nhất'}
            aria-valuetext={PRICE_STOPS[range[i]] === Infinity ? 'Không giới hạn' : formatPriceShort(PRICE_STOPS[range[i]]!)}
            onChange={(e) => move(i, Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} className="range-thumb absolute inset-0 w-full" />
        ))}
      </div>
    </>
  );
}

function Filters({ params, set, clear, facets, total, onDone }: { params: URLSearchParams; set: (k: Patch) => void; clear: () => void; facets?: SearchFacets; total?: number; onDone: () => void }) {
  const cat = params.get('category') ?? '';
  const cond = params.get('condition') ?? '';
  const province = params.get('province') ?? '';
  const brands = (params.get('brand') ?? '').split(',').filter(Boolean);
  const districts = PROVINCES.find((p) => p.name === province)?.districts ?? [];
  const toggleBrand = (b: string) => set({ brand: (brands.includes(b) ? brands.filter((x) => x !== b) : [...brands, b]).join(',') || undefined });
  const flag = (k: string) => ({ checked: params.get(k) === 'true', onChange: (v: boolean) => set({ [k]: v ? 'true' : undefined }) });
  const catCount = (slug: string) => facets?.categories[slug] ?? 0;

  return (
    <div>
      <div className="flex items-center justify-between border-b border-line bg-subtle px-5 py-3.5">
        <p className="flex items-center gap-2 text-h4"><SlidersHorizontal className="size-4" /> Bộ lọc</p>
        <button type="button" onClick={clear} className="text-label-m text-fg-brand">Xoá tất cả</button>
      </div>
      <FilterSection title="Khu vực">
        <Select leading={<MapPin className="size-4" />} aria-label="Tỉnh, thành phố" value={province} onChange={(e) => set({ province: e.target.value || undefined, district: undefined })} className="h-11 text-sm">
          <option value="">Toàn quốc</option>
          {PROVINCE_NAMES.map((p) => <option key={p}>{p}</option>)}
        </Select>
        <Select aria-label="Quận, huyện" disabled={!province} value={params.get('district') ?? ''} onChange={(e) => set({ district: e.target.value || undefined })} className="h-11 text-sm">
          <option value="">Tất cả quận/huyện</option>
          {districts.map((d) => <option key={d}>{d}</option>)}
        </Select>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-body-s text-fg-2">Quanh tôi</span>
          {['5', '10', '30'].map((r) => {
            const on = params.get('radiusKm') === r;
            return <Chip key={r} selected={on} className="h-8 px-3" onClick={() => set({ radiusKm: on ? undefined : r })}>{r} km</Chip>;
          })}
        </div>
      </FilterSection>
      <FilterSection title="Danh mục">
        <div className="-mx-2 max-h-72 overflow-y-auto">
          {[{ slug: '', name: 'Tất cả' }, ...CATEGORIES].map((c) => (
            <button key={c.slug} type="button" onClick={() => set({ category: c.slug || undefined, brand: undefined })} className={cn('flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-subtle', cat === c.slug && 'font-semibold text-fg-brand')}>
              {c.name} {c.slug && <span className="text-caption font-normal text-fg-3">{catCount(c.slug)}</span>}
            </button>
          ))}
        </div>
      </FilterSection>
      <FilterSection title="Khoảng giá"><PriceFilter params={params} set={set} /></FilterSection>
      <FilterSection title="Tình trạng">
        <div role="radiogroup" aria-label="Tình trạng" className="space-y-2.5">
          {[{ value: '', label: 'Tất cả' }, ...CONDITIONS].map((c) => (
            <button key={c.value} type="button" role="radio" aria-checked={cond === c.value} onClick={() => set({ condition: c.value || undefined })} className="flex w-full items-center gap-2.5 text-left text-sm">
              <Radio checked={cond === c.value} /> {c.label}
            </button>
          ))}
        </div>
      </FilterSection>
      {(facets?.brands.length ?? 0) > 0 && (
        <FilterSection title="Thương hiệu">
          <div className="flex flex-wrap gap-2">
            {facets!.brands.map((b) => <Chip key={b.name} selected={brands.includes(b.name)} onClick={() => toggleBrand(b.name)}>{b.name}</Chip>)}
          </div>
        </FilterSection>
      )}
      <FilterSection title="Tuỳ chọn khác">
        <Toggle leading label="Đang giảm giá" {...flag('discount')} />
        <Toggle leading label="Còn bảo hành" {...flag('warranty')} />
        <Toggle leading label="Người bán xác thực" {...flag('verified')} />
        <Toggle leading label="Hỗ trợ giao hàng" {...flag('shipping')} />
      </FilterSection>
      <div className="p-5"><Button block size="lg" onClick={onDone}>Xem {total ?? 0} tin</Button></div>
    </div>
  );
}

const LAYOUT_KEY = 'sangtay.layout';

export default function Search() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const [layout, setLayout] = useState<'grid' | 'list'>(() => (localStorage.getItem(LAYOUT_KEY) === 'grid' ? 'grid' : 'list'));
  const [drawer, setDrawer] = useState(false);
  const page = Number(params.get('page') ?? 1);
  const query = Object.fromEntries(params.entries());
  const { data, isLoading, isFetching, error, refetch } = useSearch({ ...query, pageSize: '12' });
  const { page: _page, sort: _sort, ...facetQuery } = query;
  const facets = useFacets(facetQuery).data;

  const set = (patch: Patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { preventScrollReset: !('page' in patch) });
  };
  const q = params.get('q');
  const clear = () => setParams(q ? { q } : {}, { preventScrollReset: true });
  const changeLayout = (l: 'grid' | 'list') => { setLayout(l); localStorage.setItem(LAYOUT_KEY, l); };

  // "Gần tôi nhất" / bán kính cần toạ độ: lấy từ trình duyệt rồi gắn vào URL
  const geo = usePosition();
  const needsPos = (params.get('sort') === 'nearest' || params.get('radiusKm')) && !params.get('lat');
  useEffect(() => {
    if (!needsPos) return;
    if (geo.pos) set({ lat: String(geo.pos.lat), lng: String(geo.pos.lng), page: params.get('page') ?? undefined });
    else if (geo.status === 'idle') geo.request();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsPos, geo.pos, geo.status]);

  const cat = categoryBySlug(params.get('category') ?? '');
  const province = params.get('province');
  useTitle([q ? `Tìm “${q}”` : cat?.name ?? 'Tất cả tin đăng', province].filter(Boolean).join(' tại '));
  const district = params.get('district');
  const minP = params.get('minPrice');
  const maxP = params.get('maxPrice');
  const active: [string, Patch][] = [];
  if (province) active.push([district ? `${district}, ${province}` : province, { province: undefined, district: undefined }]);
  for (const b of (params.get('brand') ?? '').split(',').filter(Boolean)) {
    active.push([b, { brand: params.get('brand')!.split(',').filter((x) => x !== b).join(',') || undefined }]);
  }
  if (params.get('condition')) active.push([params.get('condition')!.split(',').map(conditionLabel).join(', '), { condition: undefined }]);
  if (maxP === '0') active.push(['Cho tặng', { maxPrice: undefined }]);
  else if (minP && maxP) active.push([`${formatPriceShort(+minP)} – ${formatPriceShort(+maxP)}`, { minPrice: undefined, maxPrice: undefined }]);
  else if (minP) active.push([`Từ ${formatPriceShort(+minP)}`, { minPrice: undefined }]);
  else if (maxP) active.push([`Đến ${formatPriceShort(+maxP)}`, { maxPrice: undefined }]);
  if (params.get('warranty')) active.push(['Còn bảo hành', { warranty: undefined }]);
  if (params.get('verified')) active.push(['Người bán xác thực', { verified: undefined }]);
  if (params.get('shipping')) active.push(['Hỗ trợ giao hàng', { shipping: undefined }]);
  if (params.get('discount')) active.push(['Đang giảm giá', { discount: undefined }]);
  if (params.get('radiusKm')) active.push([`Trong ${params.get('radiusKm')} km`, { radiusKm: undefined }]);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [page]);

  const sellerType = params.get('sellerType') ?? '';
  const tabs = [['', 'Tất cả', undefined], ['personal', 'Cá nhân', facets?.personal], ['shop', 'Cửa hàng', facets?.shop]] as const;
  const filters = (onDone: () => void) => <Filters params={params} set={set} clear={clear} facets={facets} total={data?.total} onDone={onDone} />;

  return (
    <div className="container-page py-6">
      <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, ...(cat ? [{ label: cat.name, to: q ? `/tim-kiem?category=${cat.slug}` : undefined }] : []), ...(q ? [{ label: `Kết quả cho "${q}"` }] : cat ? [] : [{ label: 'Tất cả tin đăng' }])]} />
      <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-h2 sm:text-h1">{cat?.name ?? (q ? 'Kết quả cho' : 'Tất cả tin đăng')}{q && ` "${q}"`}{province && ` tại ${province}`}</h1>
        <p className="flex-1 text-fg-2">{isLoading ? 'Đang tìm…' : `${data?.total ?? 0} tin đăng`}</p>
        <SaveSearchButton params={query} name={[q ? `“${q}”` : cat?.name ?? 'Tất cả tin', ...active.map(([label]) => label)].join(' · ').slice(0, 120)} />
      </div>
      <div className="mt-5 grid gap-6 lg:grid-cols-[272px_1fr]">
        <aside className="hidden self-start overflow-hidden rounded-lg border border-line bg-surface lg:block">{filters(() => window.scrollTo({ top: 0, behavior: 'smooth' }))}</aside>
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap-reverse items-center justify-between gap-x-4 gap-y-2 border-b border-line sm:flex-nowrap">
            <div className="flex gap-6 self-end px-1" role="tablist">
              {tabs.map(([v, label, n]) => (
                <button key={v} type="button" role="tab" aria-selected={sellerType === v} onClick={() => set({ sellerType: v || undefined })} className={cn('-mb-px whitespace-nowrap border-b-[3px] pb-3 text-label-m', sellerType === v ? 'border-brand text-fg-brand' : 'border-transparent text-fg-2 hover:text-fg')}>
                  {label}{n != null && <span className="ml-1 font-normal text-fg-3">({n})</span>}
                </button>
              ))}
            </div>
            <div className="flex w-full items-center gap-2 pb-2.5 sm:w-auto">
              <Button variant="outline" className="lg:hidden" icon={<SlidersHorizontal className="size-4" />} onClick={() => setDrawer(true)}>Bộ lọc{active.length > 0 && ` (${active.length})`}</Button>
              <span className="hidden whitespace-nowrap text-body-s text-fg-2 xl:block">Sắp xếp:</span>
              <div className="min-w-0 flex-1 sm:w-44 sm:flex-none">
                <Select value={params.get('sort') ?? (params.get('q') ? 'relevance' : 'newest')} onChange={(e) => set({ sort: e.target.value })} className="h-10 text-sm" aria-label="Sắp xếp">
                  {SORTS.filter((s) => s.value !== 'relevance' || params.get('q')).map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </Select>
              </div>
              {([['list', List, 'Dạng danh sách'], ['grid', LayoutGrid, 'Dạng lưới']] as const).map(([l, Icon, label]) => (
                <button key={l} type="button" onClick={() => changeLayout(l)} aria-label={label} aria-pressed={layout === l} className={cn('flex size-10 shrink-0 items-center justify-center rounded-md border', layout === l ? 'border-transparent bg-inverse text-[var(--bg-surface)]' : 'border-line bg-surface text-fg')}>
                  <Icon className="size-[18px]" />
                </button>
              ))}
            </div>
          </div>
          {active.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {active.map(([label, patch]) => <Chip key={label} selected onClick={() => set(patch)}>{label} <X className="size-3.5" /></Chip>)}
              <button type="button" onClick={clear} className="px-1 text-label-m text-link">Xoá bộ lọc</button>
            </div>
          )}
          <div className={cn('transition-opacity', isFetching && !isLoading && 'opacity-60')}>
            {isLoading ? <ProductGridSkeleton count={8} /> : error && !data ? <LoadError error={error} onRetry={() => void refetch()} /> : !data?.items.length ? (
              <div className="rounded-lg border border-line bg-surface">
                <EmptyState icon={<SearchX className="size-7" />} title="Không tìm thấy tin phù hợp" desc="Thử bỏ bớt bộ lọc, đổi từ khoá (có thể gõ không dấu) hoặc mở rộng khu vực." action={<Button variant="outline" onClick={() => setParams({})}>Xoá bộ lọc</Button>} />
              </div>
            ) : layout === 'grid' ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{data.items.map((l) => <ProductCard key={l.id} listing={l} />)}</div>
            ) : (
              <div className="space-y-3">
                {data.items.map((l, i) => (
                  <Fragment key={l.id}>
                    <ProductCard listing={l} layout="list" />
                    {page === 1 && i === Math.min(1, data.items.length - 1) && (
                      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-dashed border-brand bg-brand-subtle px-5 py-4">
                        <Tag className="size-6 shrink-0 -scale-x-100 text-fg-brand" />
                        <div className="min-w-0 flex-1 basis-52">
                          <p className="text-label-l">{cat ? `Có ${cat.name.toLowerCase()} muốn bán?` : 'Có đồ cũ muốn bán?'}</p>
                          <p className="text-body-s text-fg-2">Có gợi ý giá theo tin tương tự, đăng tin chỉ 60 giây.</p>
                        </div>
                        <Button icon={<Plus className="size-4" />} onClick={() => nav('/dang-tin')}>Đăng bán ngay</Button>
                      </div>
                    )}
                  </Fragment>
                ))}
              </div>
            )}
          </div>
          {data && <div className="pt-4"><Pagination page={page} totalPages={data.totalPages} onChange={(p) => set({ page: String(p) })} /></div>}
        </div>
      </div>
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 right-0 w-[88%] max-w-sm overflow-y-auto bg-surface">
            <button type="button" onClick={() => setDrawer(false)} className="flex w-full items-center justify-end gap-1 px-5 py-3 text-label-m text-fg-2">Đóng <X className="size-4" /></button>
            {filters(() => setDrawer(false))}
          </div>
        </div>
      )}
    </div>
  );
}
