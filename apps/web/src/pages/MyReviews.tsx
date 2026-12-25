import type { PendingReview } from '@sangtay/shared';
import { Star } from 'lucide-react';
import { useState } from 'react';
import { LoadError } from '@/components/LoadError';
import { PageTitle } from '@/components/nav';
import { ReviewDialog } from '@/components/ReviewDialog';
import { ReviewCard } from '@/components/ReviewCard';
import { Avatar, Button, Card, EmptyState, Spinner, Stars } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useMyReviews, usePendingReviews } from '@/lib/queries';

export default function MyReviews() {
  const { data, error, refetch } = useMyReviews();
  const pending = usePendingReviews().data ?? [];
  const [writing, setWriting] = useState<PendingReview | null>(null);
  const [tab, setTab] = useState<'received' | 'given'>('received');
  if (error && !data) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!data) return <div className="flex justify-center py-12"><Spinner /></div>;
  const { received, given } = data;
  const avg = received.length ? received.reduce((s, r) => s + r.rating, 0) / received.length : 0;
  return (
    <>
      <PageTitle>Đánh giá của tôi</PageTitle>
      {received.length > 0 && (
        <Card className="mb-5 flex flex-wrap items-center gap-x-10 gap-y-4 p-6">
          <div className="text-center">
            <p className="text-display-l">{avg.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}</p>
            <Stars value={avg} size={16} />
            <p className="mt-1 text-caption text-fg-2">{received.length} đánh giá</p>
          </div>
          <div className="min-w-56 flex-1 space-y-1.5">
            {[5, 4, 3, 2, 1].map((n) => {
              const count = received.filter((r) => r.rating === n).length;
              return (
                <div key={n} className="flex items-center gap-3 text-body-s">
                  <span className="w-10 text-fg-2">{n} sao</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-subtle"><span className="block h-full rounded-full bg-accent" style={{ width: `${(count / received.length) * 100}%` }} /></span>
                  <span className="w-6 text-right text-fg-2">{count}</span>
                </div>
              );
            })}
          </div>
        </Card>
      )}
      {pending.length > 0 && (
        <Card className="mb-5 p-5">
          <h2 className="mb-3 text-h4">Chờ bạn đánh giá</h2>
          <ul className="divide-y divide-line">
            {pending.map((p) => (
              <li key={p.kind + p.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <Avatar name={p.person.name} src={p.person.avatarUrl} />
                <div className="min-w-0 flex-1"><p className="text-label-m">{p.person.name}</p><p className="truncate text-caption text-fg-2">{p.title}</p></div>
                <Button size="sm" onClick={() => setWriting(p)}>Đánh giá</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {writing && <ReviewDialog p={writing} onClose={() => setWriting(null)} />}
      <div className="mb-4 flex gap-6 border-b border-line">
        {([['received', `Nhận được (${received.length})`], ['given', `Đã viết (${given.length})`]] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={cn('-mb-px border-b-[3px] pb-3 text-label-m', tab === k ? 'border-brand text-fg-brand' : 'border-transparent text-fg-2')}>{l}</button>
        ))}
      </div>
      <div className="space-y-3">
        {tab === 'received'
          ? received.map((r) => <ReviewCard key={r.id} r={r} person={r.reviewer} />)
          : given.map((r) => <ReviewCard key={r.id} r={r} person={r.seller} />)}
        {(tab === 'received' ? received : given).length === 0 && <Card><EmptyState icon={<Star className="size-7" />} title={tab === 'received' ? 'Chưa có ai đánh giá bạn' : 'Bạn chưa viết đánh giá nào'} desc="Sau khi đơn hàng hoàn tất, hai bên có thể đánh giá lẫn nhau." /></Card>}
      </div>
    </>
  );
}
