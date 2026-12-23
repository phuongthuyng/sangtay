import { categoryBySlug, type ListingCard } from '@sangtay/shared';
import { Scale, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { Media } from '@/components/Media';
import { toast } from '@/components/Toaster';
import { Button } from '@/components/ui';
import { compareItems } from '@/lib/local';
import { useRecentListings } from '@/lib/queries';

const MAX = 4;
const split = (item: string) => item.split(':') as [category: string, id: string];

export function CompareButton({ listing: l }: { listing: Pick<ListingCard, 'id' | 'category'> }) {
  const items = compareItems.use();
  const key = `${l.category}:${l.id}`;
  const on = items.includes(key);
  const toggle = () => {
    if (on) return compareItems.remove(key);
    const current = items[0] && split(items[0])[0];
    if (current && current !== l.category) return toast(`Bạn đang so sánh ${categoryBySlug(current)?.name.toLowerCase()}. Bỏ các tin đó trước khi so sánh danh mục khác`, 'error');
    if (items.length >= MAX) return toast(`Chỉ so sánh được tối đa ${MAX} tin`, 'error');
    compareItems.add(key);
  };
  return <Button variant="outline" size="sm" aria-pressed={on} className={on ? 'border-brand! text-fg-brand!' : undefined} icon={<Scale className="size-4" />} onClick={toggle}>{on ? 'Đang so sánh' : 'So sánh'}</Button>;
}

/** Thanh nổi giữ các tin đã chọn khi người mua đi tìm tin khác; chỉ hiện ở nơi còn chọn thêm được */
export function CompareBar() {
  const items = compareItems.use();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const visible = items.length > 0 && (pathname.startsWith('/tim-kiem') || pathname.startsWith('/tin/'));
  const ids = items.map((i) => split(i)[1]);
  const { data } = useRecentListings(visible ? ids : []);
  if (!visible) return null;
  return (
    <div className="fixed inset-x-3 bottom-[76px] z-30 mx-auto flex max-w-lg items-center gap-3 rounded-lg border border-line bg-surface p-3 shadow-lg md:bottom-6">
      <div className="flex min-w-0 flex-1 gap-2">
        {items.map((item, i) => {
          const l = data?.find((x) => x.id === ids[i]);
          return (
            <span key={item} className="relative">
              <Media src={l?.image ?? null} category={split(item)[0]} alt={l?.title ?? ''} className="size-12 rounded-md" iconSize={18} />
              <button type="button" aria-label={`Bỏ ${l?.title ?? 'tin'} khỏi so sánh`} onClick={() => compareItems.remove(item)} className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-[#141925] text-white"><X className="size-3" /></button>
            </span>
          );
        })}
      </div>
      <Button disabled={items.length < 2} onClick={() => nav(`/so-sanh?ids=${ids.join(',')}`)}>{items.length < 2 ? 'Chọn thêm 1 tin' : `So sánh ${items.length} tin`}</Button>
    </div>
  );
}
