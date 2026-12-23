import { timeAgo } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BellRing, Heart, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { PageTitle } from '@/components/nav';
import { ProductGrid, ProductGridSkeleton } from '@/components/ProductCard';
import { toastError } from '@/components/Toaster';
import { Button, Card, EmptyState } from '@/components/ui';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useFavorites, useSavedSearches } from '@/lib/queries';

function SavedSearches() {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { data } = useSavedSearches();
  const remove = useMutation({
    mutationFn: (id: string) => api(`/me/saved-searches/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['saved-searches'] }),
    onError: toastError,
  });
  if (!data?.length) {
    return <Card><EmptyState icon={<BellRing className="size-7" />} title="Chưa lưu tìm kiếm nào" desc="Tìm món bạn cần rồi bấm “Báo khi có tin mới”. Có tin khớp là bạn biết ngay." action={<Button onClick={() => nav('/tim-kiem')}>Tìm đồ</Button>} /></Card>;
  }
  return (
    <Card className="divide-y divide-line">
      {data.map((s) => (
        <div key={s.id} className="flex items-center gap-3 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-fg-brand"><BellRing className="size-5" /></span>
          <Link to={`/tim-kiem?${new URLSearchParams(s.query)}`} className="min-w-0 flex-1 hover:text-fg-brand"><p className="text-label-m">{s.name}</p><p className="text-caption text-fg-3">Lưu {timeAgo(s.createdAt).toLowerCase()}</p></Link>
          <button type="button" aria-label={`Xoá ${s.name}`} disabled={remove.isPending} onClick={() => remove.mutate(s.id)} className="flex size-10 items-center justify-center rounded-full text-fg-2 hover:bg-danger-subtle hover:text-danger-fg"><Trash2 className="size-4" /></button>
        </div>
      ))}
    </Card>
  );
}

export default function Saved() {
  const { data, isLoading } = useFavorites();
  const searches = useSavedSearches().data?.length ?? 0;
  const [tab, setTab] = useState<'listings' | 'searches'>('listings');
  const nav = useNavigate();
  return (
    <>
      <PageTitle>Đã lưu</PageTitle>
      <div className="mb-5 flex gap-6 border-b border-line">
        {([['listings', `Tin đăng (${data?.length ?? 0})`], ['searches', `Tìm kiếm (${searches})`]] as const).map(([k, label]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={cn('-mb-px border-b-[3px] pb-3 text-label-m', tab === k ? 'border-brand text-fg-brand' : 'border-transparent text-fg-2')}>{label}</button>
        ))}
      </div>
      {tab === 'searches' ? <SavedSearches /> : isLoading ? <ProductGridSkeleton count={4} /> : !data?.length ? (
        <Card><EmptyState icon={<Heart className="size-7" />} title="Chưa lưu tin nào" desc="Bấm ♡ trên tin đăng để lưu lại và xem sau." action={<Button onClick={() => nav('/')}>Khám phá tin đăng</Button>} /></Card>
      ) : <ProductGrid items={data} cols={4} />}
    </>
  );
}
