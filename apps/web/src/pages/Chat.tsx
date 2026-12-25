import { LISTING_STATUS_LABEL, formatPrice, formatPriceShort, formatTime, timeAgo, type Conversation, type Message } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, Ban, BadgeCheck, CalendarClock, Check, CheckCheck, Flag, HandCoins, ImageIcon, Loader2, MapPin, MessageCircle, MoreHorizontal, Search, Send, ShieldAlert, Smile, Tag, User,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { MeetupBar, MeetupBubble, MeetupDialog } from '@/components/Meetup';
import { LoadError } from '@/components/LoadError';
import { Media } from '@/components/Media';
import { listingHref } from '@/components/ProductCard';
import { ReportDialog } from '@/components/ReportDialog';
import { toast, toastError } from '@/components/Toaster';
import { Avatar, Button, Chip, EmptyState, Field, Input, Modal, Spinner } from '@/components/ui';
import { api, img } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { usePosition } from '@/lib/geo';
import { useConversations, useMessages, useToggleBlock } from '@/lib/queries';
import { getSocket } from '@/lib/socket';
import { useTitle } from '@/lib/title';

const QUICK = {
  buyer: ['Sản phẩm còn không ạ?', 'Bớt chút được không ạ?', 'Mình xem hàng ở đâu được?', 'Gửi mình thêm ảnh thật nhé'],
  seller: ['Dạ còn ạ', 'Bạn qua xem lúc nào cũng được nhé', 'Giá này là tốt nhất rồi ạ', 'Mình gửi địa chỉ nhé'],
};
const EMOJI = ['😀', '😂', '😊', '😍', '🤔', '😅', '😢', '😮', '👍', '👌', '🙏', '👋', '❤️', '🔥', '🎉', '✅'];
const dayKey = (d: string | Date) => new Date(d).toLocaleDateString('vi-VN');

function shortTime(d: string) {
  if (dayKey(d) === dayKey(new Date())) return formatTime(d);
  return timeAgo(d).replace(' trước', '');
}

/** Biến các đường dẫn https trong tin nhắn thành liên kết */
function withLinks(text: string): ReactNode[] {
  return text.split(/(https:\/\/\S+)/).map((part, i) => (i % 2
    ? <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline">{part}</a>
    : part));
}

function ConversationItem({ c, active }: { c: Conversation; active: boolean }) {
  const unread = c.unreadCount > 0;
  return (
    <Link to={`/chat/${c.id}`} className={cn('flex items-center gap-3 px-4 py-3 transition', active ? 'bg-brand-subtle' : 'hover:bg-subtle')}>
      <Avatar name={c.other.name} src={c.other.avatarUrl} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-label-m">{c.other.name}</p>
          {c.lastMessage && <span className="shrink-0 text-caption text-fg-3">{shortTime(c.lastMessage.createdAt)}</span>}
        </div>
        <p className={cn('truncate text-body-s', unread ? 'font-semibold' : 'text-fg-2')}>{c.lastMessage?.body ?? 'Bắt đầu cuộc trò chuyện'}</p>
        <p className="truncate text-caption text-fg-3">{c.listing.title}</p>
      </div>
      <Media src={c.listing.image} category="dien-thoai" alt="" className="size-11 shrink-0 rounded-md" iconSize={18} />
      {unread && <span className="size-2.5 shrink-0 rounded-full bg-brand" aria-label={`${c.unreadCount} tin chưa đọc`} />}
    </Link>
  );
}

function OfferDialog({ conv, onClose, onSent }: { conv: Conversation; onClose: () => void; onSent: (m: Message) => void }) {
  const price = conv.listing.price;
  const [amount, setAmount] = useState('');
  const send = useMutation({
    mutationFn: () => api<Message>(`/conversations/${conv.id}/offers`, { body: { amount: Number(amount) } }),
    onSuccess: (m) => { onSent(m); onClose(); },
  });
  const presets = [0.95, 0.9, 0.85].map((r) => Math.round((price * r) / 1000) * 1000).filter((v) => v >= 1000);
  return (
    <Modal title="Trả giá" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
        <p className="text-fg-2">Giá đăng: <b className="text-price">{formatPrice(price)}</b></p>
        <Field label="Giá đề nghị (đ)" error={send.error?.message} hint={conv.role === 'buyer' ? 'Người bán đồng ý thì bạn mua được với giá này.' : 'Người mua đồng ý thì có thể đặt mua với giá này.'}>
          <Input autoFocus inputMode="numeric" value={amount && Number(amount).toLocaleString('vi-VN')} onChange={(e) => { setAmount(e.target.value.replace(/\D/g, '').slice(0, 12)); send.reset(); }} />
        </Field>
        <div className="flex flex-wrap gap-2">{presets.map((p) => <Chip key={p} selected={amount === String(p)} onClick={() => setAmount(String(p))}>{formatPriceShort(p)}</Chip>)}</div>
        <Button block size="lg" type="submit" disabled={!Number(amount)} loading={send.isPending}>Gửi đề nghị</Button>
      </form>
    </Modal>
  );
}

const OFFER_STATUS = { pending: 'Đang chờ trả lời', accepted: 'Đã đồng ý', declined: 'Đã từ chối', replaced: 'Đã thay bằng đề nghị mới' } as const;

function OfferBubble({ m, mine, conv }: { m: Message; mine: boolean; conv: Conversation }) {
  const qc = useQueryClient();
  const respond = useMutation({
    mutationFn: (accept: boolean) => api<Message>(`/conversations/${conv.id}/offers/${m.id}/respond`, { body: { accept } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['messages', conv.id] });
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      void qc.invalidateQueries({ queryKey: ['listing', conv.listing.id] });
    },
    onError: toastError,
  });
  const status = m.offerStatus ?? 'pending';
  return (
    <div className="w-64 rounded-lg border border-line bg-surface p-4">
      <p className="flex items-center gap-1.5 text-body-s text-fg-2"><HandCoins className="size-4 text-fg-brand" /> {mine ? 'Bạn đề nghị' : `${conv.other.name} đề nghị`}</p>
      <p className={cn('mt-1 text-price-m', status === 'declined' || status === 'replaced' ? 'text-fg-3 line-through' : 'text-price')}>{formatPrice(m.offerAmount)}</p>
      {status === 'pending' && !mine && conv.listing.status === 'active' ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button size="sm" variant="outline" disabled={respond.isPending} onClick={() => respond.mutate(false)}>Từ chối</Button>
          <Button size="sm" loading={respond.isPending} onClick={() => respond.mutate(true)}>Đồng ý</Button>
        </div>
      ) : <p className={cn('mt-1 text-label-s', status === 'accepted' ? 'text-success-fg' : status === 'declined' ? 'text-danger-fg' : 'text-fg-3')}>{OFFER_STATUS[status]}</p>}
    </div>
  );
}

function Bubble({ m, mine, conv }: { m: Message; mine: boolean; conv: Conversation }) {
  return (
    <div className={cn('flex flex-col gap-1', mine ? 'items-end' : 'items-start')}>
      {m.type === 'offer' ? <OfferBubble m={m} mine={mine} conv={conv} /> : m.type === 'meetup' && m.meetup ? <MeetupBubble m={m} meetup={m.meetup} mine={mine} conv={conv} /> : m.type === 'image' && m.imageUrl ? (
        <a href={img(m.imageUrl) ?? ''} target="_blank" rel="noopener noreferrer"><img src={img(m.imageUrl) ?? ''} alt="Ảnh trong tin nhắn" className="max-h-72 max-w-60 rounded-lg border border-line object-cover" /></a>
      ) : (
        <p className={cn('max-w-[78%] whitespace-pre-line rounded-lg px-4 py-2.5 text-sm [overflow-wrap:anywhere] lg:max-w-[60%]', mine ? 'rounded-br-xs bg-brand text-white' : 'rounded-bl-xs bg-muted/60')}>{withLinks(m.body)}</p>
      )}
      <p className="flex items-center gap-1 text-caption text-fg-3">
        {formatTime(m.createdAt)}{mine && (m.readAt ? <CheckCheck className="size-4 text-link" aria-label="Đã xem" /> : <Check className="size-4" aria-label="Đã gửi" />)}
      </p>
    </div>
  );
}

const roundButton = 'flex size-10 shrink-0 items-center justify-center rounded-full text-fg-2 hover:bg-subtle hover:text-fg disabled:opacity-50';

function Composer({ conv, onSent, onMeetup }: { conv: Conversation; onSent: (m: Message) => void; onMeetup?: () => void }) {
  const { token } = useAuth();
  const geo = usePosition();
  const [text, setText] = useState('');
  const [emoji, setEmoji] = useState(false);
  const [sendingPlace, setSendingPlace] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const send = useMutation({
    mutationFn: (body: string) => api<Message>(`/conversations/${conv.id}/messages`, { body: { body } }),
    onSuccess: onSent,
    onError: (e, body) => { setText((t) => t || body); toastError(e); },
  });
  const sendImage = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append('files', file);
      const { urls } = await api<{ urls: string[] }>('/uploads', { form });
      return api<Message>(`/conversations/${conv.id}/images`, { body: { imageUrl: urls[0] } });
    },
    onSuccess: onSent,
    onError: toastError,
  });
  const submit = (body: string) => {
    if (!body.trim()) return;
    send.mutate(body.trim());
    setText('');
    setEmoji(false);
  };
  const sharePlace = () => { setSendingPlace(true); if (!geo.pos) geo.request(); };
  useEffect(() => {
    if (!sendingPlace) return;
    if (geo.pos) { setSendingPlace(false); send.mutate(`Vị trí của mình: https://www.google.com/maps?q=${geo.pos.lat},${geo.pos.lng}`); }
    else if (geo.status === 'denied') { setSendingPlace(false); toast('Trình duyệt chưa cho phép truy cập vị trí', 'error'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendingPlace, geo.pos, geo.status]);

  return (
    <div className="bg-page">
      <div className="flex gap-2 overflow-x-auto px-4 pb-3 scrollbar-none">
        {QUICK[conv.role].map((s) => <Chip key={s} onClick={() => submit(s)}>{s}</Chip>)}
      </div>
      <form className="flex items-end gap-1 border-t border-line bg-surface p-3" onSubmit={(e) => { e.preventDefault(); submit(text); }}>
        <button type="button" className={roundButton} aria-label="Gửi ảnh" title="Gửi ảnh" disabled={sendImage.isPending} onClick={() => fileRef.current?.click()}>
          {sendImage.isPending ? <Loader2 className="size-5 animate-spin" /> : <ImageIcon className="size-5" />}
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) sendImage.mutate(file); e.target.value = ''; }} />
        <button type="button" className={roundButton} aria-label="Gửi vị trí" title="Gửi vị trí" disabled={sendingPlace} onClick={sharePlace}>
          {sendingPlace ? <Loader2 className="size-5 animate-spin" /> : <MapPin className="size-5" />}
        </button>
        {onMeetup && <button type="button" className={roundButton} aria-label="Hẹn xem hàng" title="Hẹn xem hàng" onClick={onMeetup}><CalendarClock className="size-5" /></button>}
        <div className="relative ml-1 flex flex-1 items-end rounded-[22px] bg-subtle">
          <textarea
            ref={inputRef} value={text} rows={1} aria-label="Nội dung tin nhắn" placeholder="Nhắn tin…"
            onChange={(e) => { setText(e.target.value); if (token) getSocket(token).emit('typing', { conversationId: conv.id, to: conv.other.id }); }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(text); } }}
            className="max-h-32 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-4 py-3 text-sm outline-none [field-sizing:content] placeholder:text-fg-3"
          />
          <button type="button" className={cn(roundButton, 'm-0.5')} aria-label="Chọn biểu tượng cảm xúc" aria-expanded={emoji} onClick={() => setEmoji((v) => !v)}><Smile className="size-5" /></button>
          {emoji && (
            <div className="absolute bottom-14 right-0 z-10 grid grid-cols-8 gap-1 rounded-lg border border-line bg-surface p-2 shadow-lg">
              {EMOJI.map((e) => <button key={e} type="button" className="flex size-8 items-center justify-center rounded-md text-lg hover:bg-subtle" onClick={() => { setText((t) => t + e); inputRef.current?.focus(); }}>{e}</button>)}
            </div>
          )}
        </div>
        <Button type="submit" className="ml-1 size-11 rounded-full! p-0!" aria-label="Gửi" disabled={!text.trim()} icon={<Send className="size-[18px]" />} />
      </form>
    </div>
  );
}

function Thread({ conv }: { conv: Conversation }) {
  const { user, token } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();
  const loc = useLocation();
  const { data: messages, isLoading } = useMessages(conv.id);
  const [typing, setTyping] = useState(false);
  const [offering, setOffering] = useState(Boolean((loc.state as { offer?: boolean } | null)?.offer));
  const [meeting, setMeeting] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const block = useToggleBlock();
  const scrollRef = useRef<HTMLDivElement>(null);

  const onSent = (m: Message) => {
    qc.setQueryData<Message[]>(['messages', conv.id], (old) => (old?.some((x) => x.id === m.id) ? old : [...(old ?? []), m]));
    if (m.type === 'offer' || m.type === 'meetup') void qc.invalidateQueries({ queryKey: ['messages', conv.id] });
    void qc.invalidateQueries({ queryKey: ['conversations'] });
  };
  const toBottom = () => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  useEffect(() => { toBottom(); }, [messages?.length, typing]);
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

  const groups = useMemo(() => {
    const out: { day: string; items: Message[] }[] = [];
    for (const m of messages ?? []) {
      const day = dayKey(m.createdAt) === dayKey(new Date()) ? 'Hôm nay' : new Date(m.createdAt).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' });
      if (out.at(-1)?.day !== day) out.push({ day, items: [] });
      out.at(-1)!.items.push(m);
    }
    return out;
  }, [messages]);
  const online = Date.now() - new Date(conv.other.lastActiveAt).getTime() < 15 * 60_000;
  const open = conv.listing.status === 'active';
  const canMeet = open || conv.listing.status === 'reserved';
  const upcoming = messages?.findLast((m) => m.meetup?.status === 'accepted' && new Date(m.meetup.at) > new Date());
  const menuItem = 'flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left hover:bg-subtle';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <Link to="/chat" className="md:hidden" aria-label="Quay lại"><ArrowLeft className="size-5" /></Link>
        <Avatar name={conv.other.name} src={conv.other.avatarUrl} />
        <div className="min-w-0 flex-1">
          <Link to={`/nguoi-ban/${conv.other.id}`} className="flex items-center gap-1.5 text-label-l"><span className="truncate">{conv.other.name}</span>{conv.other.verified && <BadgeCheck className="size-4 shrink-0 text-link" aria-label="Đã xác thực" />}</Link>
          {!conv.other.deleted && <p className={cn('flex items-center gap-1.5 text-caption', online ? 'text-success-fg' : 'text-fg-3')}>{online && <span className="size-2 rounded-full bg-success" />}{online ? 'Đang hoạt động' : `Hoạt động ${timeAgo(conv.other.lastActiveAt).toLowerCase()}`}</p>}
        </div>
        <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false); }}>
          <button type="button" className={cn(roundButton, 'bg-subtle')} aria-label="Thêm thao tác" aria-expanded={menu} onClick={() => setMenu((v) => !v)}><MoreHorizontal className="size-5" /></button>
          {menu && (
            <div className="absolute right-0 top-12 z-20 w-56 rounded-lg border border-line bg-surface p-1.5 shadow-lg">
              <Link to={`/nguoi-ban/${conv.other.id}`} className={menuItem}><User className="size-4" /> Xem trang cá nhân</Link>
              <Link to={listingHref(conv.listing)} className={menuItem}><Tag className="size-4" /> Xem tin đăng</Link>
              <button type="button" className={menuItem} onClick={() => { setMenu(false); setReporting(true); }}><Flag className="size-4" /> {conv.role === 'buyer' ? 'Báo cáo tin đăng' : 'Báo cáo người dùng'}</button>
              <button type="button" className={cn(menuItem, 'text-danger-fg')} disabled={block.isPending} onClick={() => { setMenu(false); block.mutate({ id: conv.other.id, on: !conv.blockedByMe }); }}><Ban className="size-4" /> {conv.blockedByMe ? 'Bỏ chặn' : 'Chặn người này'}</button>
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-line px-4 py-3">
        <Media src={conv.listing.image} category="dien-thoai" alt="" className="size-12 rounded-md" iconSize={16} />
        <div className="min-w-0 flex-1 basis-40">
          <Link to={listingHref(conv.listing)} className="line-clamp-1 text-label-m hover:underline">{conv.listing.title}</Link>
          <p className="text-price-s text-price">
            {formatPrice(conv.agreedPrice ?? conv.listing.price)}
            {conv.agreedPrice != null && <span className="ml-2 text-label-s text-success-fg">Giá đã chốt</span>}
          </p>
        </div>
        {open ? (
          <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
            {!conv.other.deleted && conv.agreedPrice == null && conv.listing.negotiable && conv.listing.price > 0 && <Button variant="secondary" onClick={() => setOffering(true)}>Trả giá</Button>}
            {conv.role === 'buyer' && <Button onClick={() => nav(`/thanh-toan/${conv.listing.id}`)}>Mua ngay</Button>}
          </div>
        ) : <span className="shrink-0 text-label-m text-fg-3">{LISTING_STATUS_LABEL[conv.listing.status]}</span>}
      </div>
      {upcoming?.meetup && <MeetupBar meetup={upcoming.meetup} title={conv.listing.title} />}
      <div ref={scrollRef} onLoadCapture={toBottom} className="min-h-0 flex-1 space-y-5 overflow-y-auto bg-page px-4 py-5 lg:px-5">
        {isLoading ? <div className="flex justify-center py-8"><Spinner /></div> : groups.map((g) => (
          <div key={g.day} className="space-y-3">
            <p className="mx-auto w-fit rounded-full bg-muted/60 px-3 py-1 text-caption text-fg-2">{g.day}</p>
            {g.items.map((m) => <Bubble key={m.id} m={m} mine={m.senderId === user?.id} conv={conv} />)}
          </div>
        ))}
        {typing && <p className="text-caption italic text-fg-3">{conv.other.name} đang soạn tin…</p>}
        <p className="mx-auto flex w-fit items-center gap-2 rounded-md bg-warning-subtle px-3 py-2 text-caption text-warning-fg"><ShieldAlert className="size-4 shrink-0" /> Không chuyển khoản đặt cọc trước khi xem hàng trực tiếp.</p>
      </div>
      {conv.other.deleted
        ? <p className="border-t border-line bg-surface p-4 text-center text-body-s text-fg-2">Người này đã xoá tài khoản nên không nhắn tin tiếp được.</p>
        : conv.blockedByMe
        ? <p className="border-t border-line bg-surface p-4 text-center text-body-s text-fg-2">Bạn đã chặn người này. <button type="button" className="font-semibold text-link hover:underline" onClick={() => block.mutate({ id: conv.other.id, on: false })}>Bỏ chặn</button> để nhắn tin tiếp.</p>
        : <Composer conv={conv} onSent={onSent} onMeetup={canMeet ? () => setMeeting(true) : undefined} />}
      {offering && open && <OfferDialog conv={conv} onSent={onSent} onClose={() => setOffering(false)} />}
      {meeting && canMeet && <MeetupDialog conv={conv} onSent={onSent} onClose={() => setMeeting(false)} />}
      {reporting && <ReportDialog id={conv.role === 'buyer' ? conv.listing.id : conv.other.id} kind={conv.role === 'buyer' ? 'listing' : 'user'} onClose={() => setReporting(false)} />}
    </div>
  );
}

export default function Chat() {
  const { id } = useParams();
  const { data, isLoading, isFetching, error, refetch } = useConversations();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | 'buyer' | 'seller'>('all');
  const list = (data ?? []).filter((c) => (tab === 'all' || c.role === tab) && (c.other.name + c.listing.title).toLowerCase().includes(q.toLowerCase()));
  const current = data?.find((c) => c.id === id);
  useTitle(current ? `Chat với ${current.other.name}` : 'Tin nhắn');

  return (
    <div className="md:container-page md:py-6">
      <div className="grid h-[calc(100dvh-188px)] min-h-[440px] overflow-hidden border-line bg-surface grid-cols-[minmax(0,1fr)] md:h-[calc(100dvh-172px)] md:min-h-[520px] md:grid-cols-[300px_minmax(0,1fr)] md:rounded-xl md:border lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className={cn('flex min-h-0 flex-col border-r border-line', id && 'hidden md:flex')}>
          <div className="border-b border-line px-4 pt-4">
            <h1 className="text-h2">Tin nhắn</h1>
            <label className="relative mt-3 block"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-3" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên, tin đăng…" aria-label="Tìm cuộc trò chuyện" className="h-10 w-full rounded-full bg-subtle pl-10 pr-3 text-sm outline-none placeholder:text-fg-3" /></label>
            <div className="mt-3 flex gap-6">
              {([['all', 'Tất cả'], ['buyer', 'Đang mua'], ['seller', 'Đang bán']] as const).map(([k, l]) => (
                <button key={k} type="button" onClick={() => setTab(k)} className={cn('-mb-px flex items-center gap-1.5 border-b-[3px] pb-2.5 text-label-m', tab === k ? 'border-brand text-fg-brand' : 'border-transparent text-fg-2 hover:text-fg')}>
                  {l}{k === 'all' && Boolean(data?.length) && <span className={cn('rounded-full px-1.5 text-label-s', tab === k ? 'bg-brand text-white' : 'bg-subtle')}>{data!.length}</span>}
                </button>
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
          {current ? <Thread key={current.id} conv={current} /> : id && isFetching ? <div className="flex h-full items-center justify-center"><Spinner /></div> : error && !data ? <LoadError error={error} onRetry={() => void refetch()} /> : id ? (
            <EmptyState icon={<MessageCircle className="size-7" />} title="Không tìm thấy cuộc trò chuyện" action={<Button variant="outline" onClick={() => nav('/chat')}>Xem tất cả tin nhắn</Button>} />
          ) : (
            <EmptyState icon={<MessageCircle className="size-7" />} title="Chọn một cuộc trò chuyện" desc="Nhắn tin với người bán để hỏi thêm thông tin, thương lượng giá và hẹn xem hàng." />
          )}
        </div>
      </div>
    </div>
  );
}
