import { MIN_WITHDRAWAL, formatDate, formatMoney, formatTime, withdrawalInputSchema, type Wallet, type WalletTransaction } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, Banknote, Lock, Receipt } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { LoadError } from '@/components/LoadError';
import { PageTitle } from '@/components/nav';
import { toast } from '@/components/Toaster';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Spinner } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useWallet } from '@/lib/queries';

function WithdrawDialog({ balance, onClose }: { balance: number; onClose: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState({ amount: '', bankName: '', accountNo: '', accountName: user?.name.toUpperCase() ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const send = useMutation({
    mutationFn: () => api<Wallet>('/wallet/withdrawals', { body: form }),
    onSuccess: (w) => { qc.setQueryData(['wallet'], w); void qc.invalidateQueries({ queryKey: ['me'] }); toast('Đã gửi yêu cầu rút tiền'); onClose(); },
    onError: (e) => setErrors(e instanceof ApiError ? { form: e.message, ...e.details } : { form: 'Có lỗi xảy ra' }),
  });
  const up = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => { setForm({ ...form, [k]: e.target.value }); setErrors({}); };
  const submit = () => {
    const r = withdrawalInputSchema.safeParse(form);
    if (!r.success) return setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
    if (r.data.amount > balance) return setErrors({ amount: 'Số tiền vượt quá số dư' });
    send.mutate();
  };
  return (
    <Modal title="Rút tiền về ngân hàng" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label="Số tiền" error={errors.amount} hint={`Số dư ${formatMoney(balance)}, rút tối thiểu ${formatMoney(MIN_WITHDRAWAL)}`}>
          <Input inputMode="numeric" value={form.amount && Number(form.amount).toLocaleString('vi-VN')} onChange={(e) => { setForm({ ...form, amount: e.target.value.replace(/\D/g, '') }); setErrors({}); }}
            trailing={<button type="button" className="text-label-s text-fg-brand" onClick={() => setForm({ ...form, amount: String(balance) })}>Tất cả</button>} />
        </Field>
        <Field label="Ngân hàng" error={errors.bankName}><Input value={form.bankName} onChange={up('bankName')} placeholder="VD: Vietcombank" /></Field>
        <Field label="Số tài khoản" error={errors.accountNo}><Input inputMode="numeric" value={form.accountNo} onChange={up('accountNo')} /></Field>
        <Field label="Tên chủ tài khoản" error={errors.accountName}><Input value={form.accountName} onChange={up('accountName')} /></Field>
        {errors.form && <p className="text-caption text-danger-fg" role="alert">{errors.form}</p>}
        <Button block size="lg" type="submit" loading={send.isPending}>Gửi yêu cầu</Button>
      </form>
    </Modal>
  );
}

const STATUS = { pending: ['warning', 'Đang xử lý'], paid: ['success', 'Đã chuyển'], rejected: ['danger', 'Bị từ chối'] } as const;

function Transaction({ t }: { t: WalletTransaction }) {
  const inflow = t.amount > 0;
  const Icon = inflow ? ArrowDownLeft : ArrowUpRight;
  return (
    <li className="flex items-center gap-3 px-5 py-3.5">
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', inflow ? 'bg-success-subtle text-success-fg' : 'bg-subtle text-fg-2')}><Icon className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-label-m">{t.orderId ? <Link to={`/don-hang/${t.orderId}`} className="hover:underline">{t.note}</Link> : t.note}</p>
        <p className="text-caption text-fg-3">{formatTime(t.createdAt)} {formatDate(t.createdAt)}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className={cn('text-label-l', inflow && 'text-success-fg')}>{inflow ? '+' : '−'}{formatMoney(Math.abs(t.amount))}</p>
        <p className="text-caption text-fg-3">Số dư {formatMoney(t.balanceAfter)}</p>
      </div>
    </li>
  );
}

export default function WalletPage() {
  const { data: w, error, refetch } = useWallet();
  const [withdrawing, setWithdrawing] = useState(false);
  if (error && !w) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!w) return <div className="flex justify-center py-12"><Spinner /></div>;
  return (
    <>
      <PageTitle sub="Tiền bán hàng, tiền hoàn và các lần rút">Ví Sang Tay</PageTitle>
      <div className="mb-5 grid gap-4 sm:grid-cols-[1.4fr_1fr]">
        <div className="relative overflow-hidden rounded-lg bg-gradient-to-br from-[#ff7a38] to-[#d63a08] p-6 text-white">
          <span className="absolute -right-10 -top-14 size-44 rounded-full bg-white/10" />
          <span className="absolute -bottom-16 right-16 size-36 rounded-full bg-white/10" />
          <p className="text-body-s text-white/85">Số dư khả dụng</p>
          <p className="mt-1 text-display-l max-sm:text-h1">{formatMoney(w.balance)}</p>
          <Button className="mt-5" variant="white" icon={<Banknote className="size-4" />} disabled={w.balance < MIN_WITHDRAWAL} onClick={() => setWithdrawing(true)}>Rút tiền</Button>
        </div>
        <Card className="flex flex-col justify-center gap-1 p-6">
          <p className="flex items-center gap-2 text-body-s text-fg-2"><Lock className="size-4" />Đang tạm giữ</p>
          <p className="text-h1">{formatMoney(w.held)}</p>
          <p className="text-caption text-fg-3">Tiền của các đơn bạn đang bán, về ví khi đơn hoàn tất.</p>
        </Card>
      </div>
      {w.withdrawals.length > 0 && (
        <Card className="mb-5">
          <h2 className="border-b border-line px-5 py-4 text-h4">Yêu cầu rút tiền</h2>
          <ul className="divide-y divide-line">
            {w.withdrawals.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5">
                <span className="min-w-0 flex-1"><b>{formatMoney(x.amount)}</b> <span className="text-fg-2">về {x.bankName} ••{x.accountNo.slice(-4)}</span></span>
                <span className="text-caption text-fg-3">{formatDate(x.createdAt)}</span>
                <Badge tone={STATUS[x.status][0]}>{STATUS[x.status][1]}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card>
        <h2 className="border-b border-line px-5 py-4 text-h4">Lịch sử giao dịch</h2>
        {w.transactions.length ? <ul className="divide-y divide-line">{w.transactions.map((t) => <Transaction key={t.id} t={t} />)}</ul>
          : <EmptyState icon={<Receipt className="size-7" />} title="Chưa có giao dịch" desc="Tiền bán hàng và tiền hoàn sẽ hiện ở đây." />}
      </Card>
      {withdrawing && <WithdrawDialog balance={w.balance} onClose={() => setWithdrawing(false)} />}
    </>
  );
}
