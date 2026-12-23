import type { PendingReview } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { toast, toastError } from './Toaster';
import { Button, Chip, Modal, Textarea } from './ui';

const PRAISE = ['Đúng hẹn', 'Nhiệt tình', 'Hàng đúng mô tả', 'Trả lời nhanh', 'Đóng gói kỹ'];
const LABELS = ['', 'Rất tệ', 'Chưa tốt', 'Tạm được', 'Tốt', 'Tuyệt vời'];

export function ReviewDialog({ p, onClose }: { p: Omit<PendingReview, 'image'>; onClose: () => void }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const qc = useQueryClient();
  const send = useMutation({
    mutationFn: () => api(`/${p.kind}s/${p.id}/review`, { body: { rating, comment: comment.trim() || undefined } }),
    onSuccess: () => { toast('Cảm ơn bạn đã đánh giá'); void qc.invalidateQueries(); onClose(); },
    onError: toastError,
  });
  return (
    <Modal title={`Đánh giá ${p.person.name}`} onClose={onClose}>
      <form className="space-y-4 text-center" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
        <p className="text-body-s text-fg-2">{p.title}</p>
        <div className="flex justify-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={`${n} sao`} aria-pressed={rating === n} onClick={() => setRating(n)} className="p-1 transition hover:scale-110"><Star className={cn('size-9', n <= rating ? 'fill-accent text-accent' : 'text-line-strong')} /></button>)}
        </div>
        <p className="text-label-l">{LABELS[rating]}</p>
        {rating >= 4 && <div className="flex flex-wrap justify-center gap-2">{PRAISE.map((t) => <Chip key={t} onClick={() => setComment((c) => (c.includes(t) ? c : [c, t].filter(Boolean).join(', ')))}>{t}</Chip>)}</div>}
        <Textarea rows={3} maxLength={500} className="min-h-0" placeholder="Chia sẻ thêm về giao dịch (không bắt buộc)" value={comment} onChange={(e) => setComment(e.target.value)} />
        <Button block size="lg" type="submit" loading={send.isPending}>Gửi đánh giá</Button>
      </form>
    </Modal>
  );
}
