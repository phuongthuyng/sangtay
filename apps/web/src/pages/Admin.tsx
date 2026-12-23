import {
  DISPUTE_REASONS, REPORT_REASONS, USER_REPORT_REASONS, formatDate, formatMoney, timeAgo, type AdminDispute, type AdminQueue, type PublicUser,
} from '@sangtay/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { PageTitle } from '@/components/nav';
import { listingHref } from '@/components/ProductCard';
import { toast, toastError } from '@/components/Toaster';
import { Avatar, Badge, Button, Card, EmptyState, Field, Modal, Radio, Spinner, Textarea } from '@/components/ui';
import { api, img } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { NotFound } from './Static';

const reasonLabel = (value: string) => [...REPORT_REASONS, ...USER_REPORT_REASONS, ...DISPUTE_REASONS].find((r) => r.value === value)?.label ?? value;

function useDecision(onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ path, body }: { path: string; body: unknown }) => api(`/admin/${path}`, { body }),
    onSuccess: () => { toast('Đã xử lý'); void qc.invalidateQueries(); onDone?.(); },
    onError: toastError,
  });
}

const PersonLink = ({ p }: { p: Pick<PublicUser, 'id' | 'name' | 'avatarUrl'> }) => (
  <Link to={`/nguoi-ban/${p.id}`} className="inline-flex items-center gap-1.5 align-middle font-semibold hover:underline"><Avatar name={p.name} src={p.avatarUrl} size="sm" />{p.name}</Link>
);

function Item({ title, at, children, actions }: { title: ReactNode; at: string; children: ReactNode; actions: ReactNode }) {
  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-label-l">{title}</h2><span className="text-caption text-fg-3">{timeAgo(at)}</span></div>
      <div className="space-y-2 text-body-s">{children}</div>
      <div className="mt-4 flex flex-wrap gap-2">{actions}</div>
    </Card>
  );
}

function DisputeDecision({ d, onClose }: { d: AdminDispute; onClose: () => void }) {
  const [refund, setRefund] = useState<boolean | null>(null);
  const [note, setNote] = useState('');
  const decide = useDecision(onClose);
  return (
    <Modal title={`Khiếu nại đơn ${d.code}`} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); decide.mutate({ path: `disputes/${d.orderId}`, body: { refund, note } }); }}>
        <div role="radiogroup" className="space-y-1">
          {([[true, `Hoàn tiền cho ${d.buyer.name}`], [false, `Trả tiền cho ${d.seller.name}`]] as const).map(([v, label]) => (
            <button key={label} type="button" role="radio" aria-checked={refund === v} onClick={() => setRefund(v)} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-subtle"><Radio checked={refund === v} />{label}</button>
          ))}
        </div>
        <Field label="Lý do quyết định" hint="Hai bên đều đọc được"><Textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <Button block size="lg" type="submit" disabled={refund == null || note.trim().length < 5} loading={decide.isPending}>Xác nhận</Button>
      </form>
    </Modal>
  );
}

function Queue({ q }: { q: AdminQueue }) {
  const tabs = [
    { key: 'reports', label: 'Tố cáo', n: q.reports.length }, { key: 'disputes', label: 'Khiếu nại', n: q.disputes.length },
    { key: 'withdrawals', label: 'Rút tiền', n: q.withdrawals.length }, { key: 'verifications', label: 'Xác thực', n: q.verifications.length },
  ] as const;
  const [tab, setTab] = useState<(typeof tabs)[number]['key']>(tabs.find((t) => t.n)?.key ?? 'reports');
  const [deciding, setDeciding] = useState<AdminDispute | null>(null);
  const [banning, setBanning] = useState<AdminQueue['reports'][number] | null>(null);
  const decide = useDecision(() => setBanning(null));
  const act = (path: string, body: unknown) => decide.mutate({ path, body });
  const busy = decide.isPending;
  return (
    <>
      <dl className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[['Người dùng', q.stats.users], ['Tin đang bán', q.stats.activeListings], ['Đơn đang xử lý', q.stats.openOrders], ['Tiền đang giữ hộ', formatMoney(q.stats.heldAmount)]].map(([k, v]) => (
          <Card key={k} className="flex flex-col-reverse p-4"><dt className="text-caption text-fg-2">{k}</dt><dd className="text-h3">{v}</dd></Card>
        ))}
      </dl>
      <div className="mb-4 flex gap-6 overflow-x-auto border-b border-line scrollbar-none">
        {tabs.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)} className={cn('flex items-center gap-1.5 whitespace-nowrap border-b-[3px] pb-3 text-label-m', tab === t.key ? 'border-brand text-fg-brand' : 'border-transparent text-fg-2')}>
            {t.label}{t.n > 0 && <span className="rounded-full bg-brand px-1.5 text-label-s text-white">{t.n}</span>}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        {tab === 'reports' && q.reports.map((r) => (
          <Item key={r.id} title={reasonLabel(r.reason)} at={r.createdAt} actions={
            <>
              {r.listing && <Button size="sm" disabled={busy} onClick={() => act(`reports/${r.id}`, { action: 'remove' })}>Gỡ tin</Button>}
              <Button size="sm" variant="outline" disabled={busy} onClick={() => setBanning(r)}>Khoá tài khoản</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => act(`reports/${r.id}`, { action: 'dismiss' })}>Bỏ qua</Button>
            </>
          }>
            {r.listing && <p>Tin: <Link to={listingHref(r.listing)} className="font-semibold text-link hover:underline">{r.listing.title}</Link></p>}
            <p className="flex flex-wrap items-center gap-1.5">Bị tố cáo: <PersonLink p={r.reported} /> {r.reported.reportCount > 1 && <Badge tone="danger">{r.reported.reportCount} lần</Badge>}</p>
            <p className="flex flex-wrap items-center gap-1.5">Người gửi: <PersonLink p={r.reporter} /></p>
            {r.detail && <p className="rounded-md bg-subtle p-3">{r.detail}</p>}
          </Item>
        ))}
        {tab === 'disputes' && q.disputes.map((d) => (
          <Item key={d.orderId} title={`${d.title} · ${formatMoney(d.total)}`} at={d.createdAt} actions={<Button size="sm" onClick={() => setDeciding(d)}>Phân xử</Button>}>
            <p className="flex flex-wrap items-center gap-1.5">Người mua <PersonLink p={d.buyer} />: <b>{reasonLabel(d.reason)}</b></p>
            <p className="rounded-md bg-subtle p-3">{d.detail}</p>
            {d.images.length > 0 && <div className="flex gap-2">{d.images.map((u) => <a key={u} href={img(u) ?? undefined} target="_blank" rel="noreferrer"><img src={img(u) ?? undefined} alt="Ảnh người mua gửi" className="size-20 rounded-md object-cover" /></a>)}</div>}
            <p className="flex flex-wrap items-center gap-1.5">Người bán <PersonLink p={d.seller} />{d.trackingCode && ` · Mã vận đơn ${d.trackingCode}`}</p>
            <p className="rounded-md bg-subtle p-3">{d.sellerReply ?? 'Không trả lời trong thời hạn'}</p>
          </Item>
        ))}
        {tab === 'withdrawals' && q.withdrawals.map((w) => (
          <Item key={w.id} title={formatMoney(w.amount)} at={w.createdAt} actions={
            <>
              <Button size="sm" disabled={busy} onClick={() => act(`withdrawals/${w.id}`, { approve: true })}>Đã chuyển khoản</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => act(`withdrawals/${w.id}`, { approve: false })}>Từ chối, trả lại ví</Button>
            </>
          }>
            <p><PersonLink p={w.user} /></p>
            <p>{w.bankName} · <b>{w.accountNo}</b> · {w.accountName}</p>
          </Item>
        ))}
        {tab === 'verifications' && q.verifications.map((v) => (
          <Item key={v.user.id} title={<PersonLink p={v.user} />} at={v.requestedAt} actions={
            <>
              <Button size="sm" disabled={busy} onClick={() => act(`verifications/${v.user.id}`, { approve: true })}>Xác thực</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => act(`verifications/${v.user.id}`, { approve: false })}>Từ chối</Button>
            </>
          }>
            <p>{[v.phone, v.email].filter(Boolean).join(' · ')}</p>
            <p>Tham gia {formatDate(v.joinedAt)} · Đã bán {v.soldCount} · {v.ratingAvg ? `${v.ratingAvg.toLocaleString('vi-VN')} sao` : 'Chưa có đánh giá'} · {v.reportCount} tố cáo</p>
          </Item>
        ))}
        {q[tab].length === 0 && <Card><EmptyState icon={<ShieldCheck className="size-7" />} title="Không còn việc nào chờ xử lý" /></Card>}
      </div>
      {deciding && <DisputeDecision d={deciding} onClose={() => setDeciding(null)} />}
      {banning && (
        <Modal title={`Khoá tài khoản ${banning.reported.name}?`} onClose={() => setBanning(null)}>
          <p className="mb-5 text-fg-2">Người này không đăng nhập được nữa và mọi tin đang bán sẽ bị gỡ. Đơn đang xử lý vẫn chạy tiếp theo đúng hạn.</p>
          <Button block size="lg" variant="danger" loading={busy} onClick={() => act(`reports/${banning.id}`, { action: 'ban' })}>Khoá tài khoản</Button>
        </Modal>
      )}
    </>
  );
}

export default function Admin() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queue = useQuery({ queryKey: ['admin-queue'], queryFn: () => api<AdminQueue>('/admin/queue'), enabled: isAdmin, refetchInterval: 60_000 });
  if (!isAdmin) return <NotFound />;
  return (
    <>
      <PageTitle sub="Những việc đang chờ xử lý, cũ nhất trước">Quản trị</PageTitle>
      {queue.data ? <Queue q={queue.data} /> : <div className="flex justify-center py-12"><Spinner /></div>}
    </>
  );
}
