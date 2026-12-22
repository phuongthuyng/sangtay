import { formatPrice, formatTime, timeAgo, type Conversation, type Message } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCheck, MessageCircle, Search, Send, ShoppingBag } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Media } from '@/components/Media';
import { listingHref } from '@/components/ProductCard';
import { Avatar, Button, EmptyState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useConversations, useMessages } from '@/lib/queries';
import { getSocket } from '@/lib/socket';

const SUGGEST = ['Sản phẩm còn không ạ?', 'Giá cuối bao nhiêu ạ?', 'Mình xem hàng ở đâu được?', 'Bạn giao hàng được không?'];

function ConversationItem({ c, active }: { c: Conversation; active: boolean }) {
  return (
    <Link to={`/chat/${c.id}`} className={cn('flex gap-3 border-l-[3px] px-4 py-3 transition', active ? 'border-brand bg-brand-subtle' : 'border-transparent hover:bg-subtle')}>
      <Avatar name={c.other.name} src={c.other.avatarUrl} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={cn('truncate text-label-m', c.unreadCount > 0 && 'font-bold')}>{c.other.name}</p>
          {c.lastMessage && <span className="shrink-0 text-caption text-fg-3">{timeAgo(c.lastMessage.createdAt)}</span>}
        </div>
        <p className="truncate text-caption text-fg-3">{c.listing.title}</p>
        <div className="flex items-center gap-2">
          <p className={cn('truncate text-body-s', c.unreadCount > 0 ? 'font-semibold text-fg' : 'text-fg-2')}>{c.lastMessage?.body ?? 'Bắt đầu cuộc trò chuyện'}</p>
          {c.unreadCount > 0 && <span className="ml-auto flex size-5 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white">{c.unreadCount}</span>}
        </div>
      </div>
      <Media src={c.listing.image} category="dien-thoai" alt="" className="size-12 shrink-0 rounded-md" iconSize={18} />
    </Link>
  );
}

function Thread({ conv }: { conv: Conversation }) {
  const { user, token } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();
  const { data: messages, isLoading } = useMessages(conv.id);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const send = useMutation({
    mutationFn: (body: string) => api<Message>(`/conversations/${conv.id}/messages`, { body: { body } }),
    onSuccess: (m) => {
      qc.setQueryData<Message[]>(['messages', conv.id], (old) => (old?.some((x) => x.id === m.id) ? old : [...(old ?? []), m]));
      void qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages?.length, typing]);
  useEffect(() => {
    if (conv.unreadCount > 0) void api(`/conversations/${conv.id}/read`, { method: 'POST' }).then(() => {
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      void qc.invalidateQueries({ queryKey: ['unread'] });
    });
  }, [conv.id, conv.unreadCount, messages?.length, qc]);
  useEffect(() => {
    if (!token) return;
    const s = getSocket(token);
    let t: ReturnType<typeof setTimeout>;
    const h = (p: { conversationId: string }) => {
      if (p.conversationId !== conv.id) return;
      setTyping(true);
      clearTimeout(t);
      t = setTimeout(() => setTyping(false), 2500);
    };
    s.on('typing', h);
    return () => { s.off('typing', h); clearTimeout(t); };
  }, [token, conv.id]);

  const submit = (body: string) => {
    const b = body.trim();
    if (!b) return;
    send.mutate(b);
    setText('');
  };
  const groups = useMemo(() => {
    const out: { day: string; items: Message[] }[] = [];
    for (const m of messages ?? []) {
      const day = new Date(m.createdAt).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' });
      if (out.at(-1)?.day !== day) out.push({ day, items: [] });
      out.at(-1)!.items.push(m);
    }
    return out;
  }, [messages]);
  const online = Date.now() - new Date(conv.other.lastActiveAt).getTime() < 15 * 60_000;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <Link to="/chat" className="md:hidden" aria-label="Quay lại"><ArrowLeft className="size-5" /></Link>
        <Avatar name={conv.other.name} src={conv.other.avatarUrl} />
        <div className="min-w-0 flex-1">
          <Link to={`/nguoi-ban/${conv.other.id}`} className="text-label-m hover:underline">{conv.other.name}</Link>
          <p className={cn('text-caption', online ? 'text-success-fg' : 'text-fg-3')}>{online ? '● Đang hoạt động' : `Hoạt động ${timeAgo(conv.other.lastActiveAt).toLowerCase()}`}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 border-b border-line bg-subtle/60 px-4 py-2.5">
        <Media src={conv.listing.image} category="dien-thoai" alt="" className="size-11 rounded-md" iconSize={16} />
        <div className="min-w-0 flex-1">
          <Link to={listingHref(conv.listing)} className="line-clamp-1 text-body-s font-medium hover:underline">{conv.listing.title}</Link>
          <p className="text-label-m text-price">{formatPrice(conv.listing.price)}</p>
        </div>
        {conv.role === 'buyer' && conv.listing.status === 'active' && (
          <Button size="sm" icon={<ShoppingBag className="size-4" />} onClick={() => nav(`/thanh-toan/${conv.listing.id}`)}>Mua ngay</Button>
        )}
        {conv.listing.status === 'sold' && <span className="text-label-s text-fg-3">Đã bán</span>}
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-page px-4 py-4">
        {isLoading ? <div className="flex justify-center py-8"><Spinner /></div> : groups.map((g) => (
          <div key={g.day} className="space-y-2">
            <p className="text-center text-caption capitalize text-fg-3">{g.day}</p>
            {g.items.map((m) => {
              const mine = m.senderId === user?.id;
              return (
                <div key={m.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                  <div className={cn('max-w-[78%] rounded-2xl px-3.5 py-2', mine ? 'rounded-br-sm bg-brand text-white' : 'rounded-bl-sm border border-line bg-surface')}>
                    <p className="whitespace-pre-line text-sm">{m.body}</p>
                    <p className={cn('mt-0.5 flex items-center justify-end gap-1 text-[11px]', mine ? 'text-white/75' : 'text-fg-3')}>
                      {formatTime(m.createdAt)}{mine && m.readAt && <CheckCheck className="size-3.5" />}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
        {typing && <p className="text-caption italic text-fg-3">{conv.other.name} đang soạn tin…</p>}
        <div ref={endRef} />
      </div>
      <div className="border-t border-line bg-surface p-3">
        {(messages?.length ?? 0) < 2 && (
          <div className="mb-2 flex gap-2 overflow-x-auto scrollbar-none">
            {SUGGEST.map((s) => <button key={s} onClick={() => submit(s)} className="shrink-0 rounded-full border border-line px-3 py-1 text-body-s hover:border-brand">{s}</button>)}
          </div>
        )}
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); submit(text); }}>
          <textarea
            value={text}
            rows={1}
            onChange={(e) => { setText(e.target.value); if (token) getSocket(token).emit('typing', { conversationId: conv.id, to: conv.other.id }); }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(text); } }}
            placeholder="Nhập tin nhắn…"
            className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-subtle px-4 py-2.5 text-sm outline-none focus:border-focus focus:bg-surface"
          />
          <Button type="submit" className="size-11 rounded-full p-0" aria-label="Gửi" disabled={!text.trim()} icon={<Send className="size-4" />} />
        </form>
      </div>
    </div>
  );
}

export default function Chat() {
  const { id } = useParams();
  const { data, isLoading } = useConversations();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | 'buyer' | 'seller'>('all');
  const list = (data ?? []).filter((c) => (tab === 'all' || c.role === tab) && (c.other.name + c.listing.title).toLowerCase().includes(q.toLowerCase()));
  const current = data?.find((c) => c.id === id);

  return (
    <div className="container-page py-4 md:py-6">
      <div className="grid h-[calc(100vh-180px)] min-h-[520px] overflow-hidden rounded-lg border border-line bg-surface md:grid-cols-[340px_1fr]">
        <div className={cn('flex min-h-0 flex-col border-r border-line', id && 'hidden md:flex')}>
          <div className="space-y-3 border-b border-line p-4">
            <h1 className="text-h3">Tin nhắn</h1>
            <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên, tin đăng" className="h-10 w-full rounded-full bg-subtle pl-9 pr-3 text-sm outline-none" /></div>
            <div className="flex gap-1">
              {([['all', 'Tất cả'], ['buyer', 'Đang mua'], ['seller', 'Đang bán']] as const).map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)} className={cn('rounded-full px-3 py-1 text-label-s', tab === k ? 'bg-inverse text-[var(--bg-surface)]' : 'text-fg-2 hover:bg-subtle')}>{l}</button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {isLoading ? <div className="flex justify-center py-8"><Spinner /></div> : list.length === 0 ? (
              <p className="p-6 text-center text-body-s text-fg-3">Chưa có cuộc trò chuyện nào.</p>
            ) : list.map((c) => <ConversationItem key={c.id} c={c} active={c.id === id} />)}
          </div>
        </div>
        <div className={cn('min-h-0', !id && 'hidden md:block')}>
          {current ? <Thread key={current.id} conv={current} /> : (
            <EmptyState icon={<MessageCircle className="size-7" />} title="Chọn một cuộc trò chuyện" desc="Nhắn tin với người bán để hỏi thêm thông tin, thương lượng giá và hẹn xem hàng." />
          )}
        </div>
      </div>
    </div>
  );
}
