import { conditionLabel, formatPrice, timeAgo, type ListingDetail } from '@sangtay/shared';
import { useQueries } from '@tanstack/react-query';
import { BadgeCheck, Scale, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Media } from '@/components/Media';
import { PageTitle } from '@/components/nav';
import { listingHref } from '@/components/ProductCard';
import { Button, EmptyState, Spinner, Stars } from '@/components/ui';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { compareItems } from '@/lib/local';

type Row = [label: string, cell: (l: ListingDetail) => ReactNode];

export default function Compare() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const ids = [...new Set((params.get('ids') ?? '').split(',').filter(Boolean))].slice(0, 4);
  const results = useQueries({ queries: ids.map((id) => ({ queryKey: ['listing', id], queryFn: () => api<ListingDetail>(`/listings/${id}`), retry: false })) });
  const items = results.flatMap((r) => r.data ?? []);

  if (results.some((r) => r.isLoading)) return <div className="flex justify-center py-24"><Spinner /></div>;
  if (items.length < 2) {
    return <div className="container-page py-10"><EmptyState icon={<Scale className="size-7" />} title="Chọn ít nhất 2 tin để so sánh" desc="Mở một tin rồi bấm “So sánh”, sau đó làm lại với tin khác cùng danh mục." action={<Button onClick={() => nav('/tim-kiem')}>Tìm tin đăng</Button>} /></div>;
  }

  const lowest = Math.min(...items.map((l) => l.price));
  const attributes = [...new Set(items.flatMap((l) => Object.keys(l.attributes)))];
  const rows: Row[] = [
    ['Giá', (l) => <><b className="text-price-m text-price">{formatPrice(l.price)}</b>{l.price === lowest && items.some((x) => x.price > lowest) && <span className="block text-label-s text-success-fg">Rẻ nhất</span>}</>],
    ['Tình trạng', (l) => conditionLabel(l.condition)],
    ...attributes.map((k): Row => [k, (l) => l.attributes[k]]),
    ['Khu vực', (l) => `${l.district}, ${l.province}`],
    ['Trả giá', (l) => (l.negotiable ? 'Có thể thương lượng' : 'Không')],
    ['Giao hàng', (l) => (l.allowShipping ? 'Có, qua Sang Tay' : 'Chỉ gặp trực tiếp')],
    ['Người bán', (l) => (
      <Link to={`/nguoi-ban/${l.seller.id}`} className="hover:underline">
        <span className="flex items-center gap-1 font-semibold">{l.seller.name}{l.seller.verified && <BadgeCheck className="size-4 shrink-0 text-link" aria-label="Đã xác thực" />}</span>
        {l.seller.ratingCount > 0 ? <span className="flex items-center gap-1 text-caption text-fg-2"><Stars value={l.seller.ratingAvg} size={12} /> ({l.seller.ratingCount})</span> : <span className="text-caption text-fg-3">Chưa có đánh giá</span>}
      </Link>
    )],
    ['Đăng', (l) => timeAgo(l.createdAt)],
  ];
  const remove = (l: ListingDetail) => {
    compareItems.remove(`${l.category}:${l.id}`);
    setParams({ ids: ids.filter((id) => id !== l.id).join(',') }, { replace: true });
  };

  return (
    <div className="container-page py-6">
      <PageTitle>So sánh {items.length} tin</PageTitle>
      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full table-fixed border-collapse text-left" style={{ minWidth: 112 + items.length * 168 }}>
          <thead>
            <tr>
              <td className="sticky left-0 z-10 w-28 bg-surface sm:w-40" />
              {items.map((l) => (
                <th key={l.id} scope="col" className="relative p-3 align-top font-normal">
                  <Link to={listingHref(l)} className="group block">
                    <Media src={l.image} category={l.category} alt="" className="aspect-[4/3] w-full rounded-md" />
                    <span className="mt-2 line-clamp-2 text-label-m group-hover:underline">{l.title}</span>
                  </Link>
                  <button type="button" aria-label={`Bỏ ${l.title}`} onClick={() => remove(l)} className="absolute right-5 top-5 flex size-7 items-center justify-center rounded-full bg-white/95 text-[#141925] shadow-sm"><X className="size-4" /></button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, cell]) => (
              <tr key={label} className="border-t border-line">
                <th scope="row" className="sticky left-0 z-10 bg-surface p-3 align-top text-body-s font-normal text-fg-2">{label}</th>
                {items.map((l) => { const v = cell(l); return <td key={l.id} className={cn('p-3 align-top', !v && 'text-fg-3')}>{v || '—'}</td>; })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
