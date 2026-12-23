import { timeAgo, type ListingQuestion } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageCircleQuestion } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import { useQuestions } from '@/lib/queries';
import { toast, toastError } from './Toaster';
import { Avatar, Badge, Button, Card, Input } from './ui';

function useQuestionAction(listingId: string, done: string, onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ path = '', ...init }: { path?: string; body?: unknown; method?: string }) => api(`/listings/${listingId}/questions${path}`, init),
    onSuccess: () => { toast(done); void qc.invalidateQueries({ queryKey: ['questions', listingId] }); onDone?.(); },
    onError: toastError,
  });
}

function LineForm({ placeholder, label, loading, onSubmit }: { placeholder: string; label: string; loading: boolean; onSubmit: (text: string, reset: () => void) => void }) {
  const [text, setText] = useState('');
  const submit = (e: FormEvent) => { e.preventDefault(); onSubmit(text.trim(), () => setText('')); };
  return (
    <form className="flex gap-2" onSubmit={submit}>
      <div className="min-w-0 flex-1"><Input value={text} maxLength={300} aria-label={placeholder} placeholder={placeholder} onChange={(e) => setText(e.target.value)} /></div>
      <Button type="submit" className="h-12" variant="secondary" loading={loading} disabled={!text.trim()}>{label}</Button>
    </form>
  );
}

function Question({ q, listingId, viewerId, isOwner }: { q: ListingQuestion; listingId: string; viewerId?: string; isOwner: boolean }) {
  const answer = useQuestionAction(listingId, 'Đã trả lời');
  const remove = useQuestionAction(listingId, 'Đã xoá câu hỏi');
  return (
    <li className="flex gap-3 py-4 first:pt-0 last:pb-0">
      <Avatar name={q.asker.name} src={q.asker.avatarUrl} size="sm" />
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <p className="flex flex-wrap items-center gap-x-2 text-caption text-fg-3">
            <span className="text-label-m text-fg">{q.asker.name}</span>{timeAgo(q.createdAt)}
            {(isOwner || q.asker.id === viewerId) && <button type="button" className="hover:text-danger-fg" disabled={remove.isPending} onClick={() => remove.mutate({ path: `/${q.id}`, method: 'DELETE' })}>Xoá</button>}
          </p>
          <p>{q.body}</p>
        </div>
        {q.answer
          ? <div className="rounded-md border-l-[3px] border-brand bg-brand-subtle px-3.5 py-2.5"><Badge tone="brand">Người bán</Badge><p className="mt-1.5">{q.answer}</p></div>
          : isOwner
            ? <LineForm placeholder="Trả lời công khai" label="Trả lời" loading={answer.isPending} onSubmit={(text) => answer.mutate({ path: `/${q.id}/answer`, body: { answer: text } })} />
            : <p className="text-caption italic text-fg-3">Đang chờ người bán trả lời</p>}
      </div>
    </li>
  );
}

/** Hỏi đáp công khai: câu trả lời giúp cả những người xem sau */
export function Questions({ listingId, isOwner, open, viewerId, requireLogin }: { listingId: string; isOwner: boolean; open: boolean; viewerId?: string; requireLogin: (fn: () => void) => void }) {
  const { data } = useQuestions(listingId);
  const ask = useQuestionAction(listingId, 'Đã gửi câu hỏi cho người bán');
  if (!data || (!data.length && (isOwner || !open))) return null;
  return (
    <Card id="hoi-dap" className="scroll-mt-40 space-y-5 p-6">
      <h2 className="flex items-center gap-2 text-h3"><MessageCircleQuestion className="size-5 text-fg-brand" /> Hỏi đáp {data.length > 0 && <span className="text-body-l font-normal text-fg-3">({data.length})</span>}</h2>
      {!isOwner && open && (
        <LineForm placeholder="Hỏi về tình trạng, kích thước, giao hàng…" label="Gửi" loading={ask.isPending} onSubmit={(body, reset) => requireLogin(() => ask.mutate({ body: { body } }, { onSuccess: reset }))} />
      )}
      {data.length > 0
        ? <ul className="divide-y divide-line">{data.map((q) => <Question key={q.id} q={q} listingId={listingId} viewerId={viewerId} isOwner={isOwner} />)}</ul>
        : <p className="text-body-s text-fg-3">Chưa có câu hỏi nào. Câu trả lời của người bán sẽ hiện công khai ở đây.</p>}
    </Card>
  );
}
