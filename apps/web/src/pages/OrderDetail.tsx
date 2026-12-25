import { PAYMENT_METHODS, orderStatusLabel, formatDate, formatPrice, formatTime, type BankTransferInfo, type Order } from '@sangtay/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Copy, CreditCard, Loader2, QrCode, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams, useParams } from 'react-router';
import { LoadError } from '@/components/LoadError';
import { DisputeCard, Timeline } from '@/components/OrderInfo';
import { Breadcrumb } from '@/components/nav';
import { toastError } from '@/components/Toaster';
import { Button, Card, Spinner } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useFeatures } from '@/lib/meta';
import { useOrder } from '@/lib/queries';
import { useTitle } from '@/lib/title';
import { OrderCard } from './Orders';

function CopyRow({ label, value }: { label: string; value: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-fg-3">{label}</span>
      <button type="button" className="flex items-center gap-2 font-semibold" onClick={() => { void navigator.clipboard?.writeText(value); setOk(true); setTimeout(() => setOk(false), 1500); }}>
        {value}{ok ? <CheckCircle2 className="size-4 text-success" /> : <Copy className="size-4 text-fg-3" />}
      </button>
    </div>
  );
}

/** Mã VietQR + thông tin chuyển khoản; tự cập nhật khi webhook ngân hàng báo tiền về */
function BankTransferBox({ o }: { o: Order }) {
  const q = useQuery({ queryKey: ['bank-transfer', o.id], queryFn: () => api<BankTransferInfo>(`/orders/${o.id}/bank-transfer`), retry: false });
  if (q.isLoading) return <div className="flex justify-center py-8"><Spinner /></div>;
  if (q.error) return <p className="rounded-md bg-warning-subtle p-3 text-body-s">{(q.error as Error).message}</p>;
  const b = q.data!;
  return (
    <div className="grid items-center gap-6 sm:grid-cols-[240px_1fr]">
      <img src={b.qrUrl} alt="Mã VietQR" className="mx-auto w-60 rounded-md border border-line bg-white p-2" />
      <div className="divide-y divide-line text-body-s">
        <CopyRow label="Ngân hàng" value={b.bankId} />
        <CopyRow label="Số tài khoản" value={b.accountNo} />
        <div className="flex justify-between py-2"><span className="text-fg-3">Chủ tài khoản</span><b>{b.accountName}</b></div>
        <CopyRow label="Số tiền" value={String(b.amount)} />
        <CopyRow label="Nội dung (bắt buộc)" value={b.content} />
        <p className="flex items-center gap-2 pt-3 text-caption text-fg-3"><Loader2 className="size-4 animate-spin" />Đang chờ ngân hàng xác nhận — trang tự cập nhật khi nhận được tiền.</p>
      </div>
    </div>
  );
}

export default function OrderDetail() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const qc = useQueryClient();
  const features = useFeatures();
  const { data: o, error, refetch } = useOrder(id);
  useTitle(o && `Đơn ${o.code}`);
  const waiting = o?.status === 'pending_payment' && o.role === 'buyer';

  // Chờ thanh toán: hỏi lại trạng thái mỗi 5 giây (IPN VNPay / webhook ngân hàng cập nhật phía server)
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => void qc.invalidateQueries({ queryKey: ['orders', 'one', id] }), 5000);
    return () => clearInterval(t);
  }, [waiting, id, qc]);

  const vnpay = useMutation({
    mutationFn: () => api<{ payUrl: string }>(`/orders/${id}/vnpay`, { body: { client: 'web' } }),
    onSuccess: (r) => { window.location.href = r.payUrl; },
  });
  const demoPay = useMutation({
    mutationFn: () => api<Order>(`/orders/${id}/pay`, { method: 'POST' }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['orders'] }); },
    onError: toastError,
  });

  if (error && !o) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!o) return <div className="flex justify-center py-24"><Spinner /></div>;
  const result = params.get('payment');
  const method = PAYMENT_METHODS.find((m) => m.value === o.paymentMethod);

  return (
    <div className="container-page max-w-4xl space-y-4 py-6">
      <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Đơn hàng', to: '/don-hang' }, { label: o.code }]} />
      {result && (
        <div className={`flex items-start gap-3 rounded-md p-4 ${result === 'success' ? 'bg-success-subtle' : 'bg-danger-subtle'}`}>
          {result === 'success' ? <CheckCircle2 className="size-5 shrink-0 text-success" /> : <XCircle className="size-5 shrink-0 text-danger-fg" />}
          <div className="flex-1 text-body-s">
            <p className="font-semibold">{result === 'success' ? 'Thanh toán thành công' : 'Thanh toán chưa thành công'}</p>
            {params.get('message') && <p className="text-fg-2">{params.get('message')}</p>}
          </div>
          <button className="text-caption text-fg-3" onClick={() => setParams({}, { replace: true })}>Đóng</button>
        </div>
      )}

      {waiting && (
        <Card className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-h2">Thanh toán đơn {o.code}</h1>
            <span className="text-price-m text-price">{formatPrice(o.total)}</span>
          </div>
          <p className="flex items-center gap-2 text-caption text-fg-3"><AlertTriangle className="size-4 text-warning" />{o.deadlineAt && `Đơn tự huỷ nếu chưa thanh toán trước ${formatTime(o.deadlineAt)} ${formatDate(o.deadlineAt)}.`}</p>
          {o.paymentMethod === 'vnpay' && (
            <div className="space-y-3">
              <p className="text-body-s text-fg-2">Bạn sẽ được chuyển sang cổng VNPay để thanh toán bằng thẻ ATM nội địa, thẻ quốc tế hoặc QR ngân hàng.</p>
              {features?.vnpay && <Button size="lg" icon={<CreditCard className="size-4" />} loading={vnpay.isPending} onClick={() => vnpay.mutate()}>Thanh toán qua VNPay</Button>}
              {vnpay.error && <p className="text-caption text-danger-fg">{vnpay.error instanceof ApiError ? vnpay.error.message : 'Không tạo được liên kết thanh toán'}</p>}
            </div>
          )}
          {o.paymentMethod === 'bank' && (features?.vietqr
            ? <BankTransferBox o={o} />
            : <p className="flex items-center gap-2 text-body-s text-fg-2"><QrCode className="size-5" />Máy chủ chưa cấu hình tài khoản nhận chuyển khoản.</p>)}
          {features?.demoPayments && (
            <div className="rounded-md border border-dashed border-line p-3 text-body-s">
              <p className="text-fg-3">Chế độ demo: mô phỏng thanh toán thành công mà không cần cổng thật.</p>
              <Button className="mt-2" size="sm" variant="outline" loading={demoPay.isPending} onClick={() => demoPay.mutate()}>Mô phỏng đã thanh toán</Button>
            </div>
          )}
        </Card>
      )}

      <OrderCard o={o} />
      {o.dispute && <DisputeCard o={o} />}
      <Timeline o={o} />
      <Card className="space-y-2.5 p-5 text-sm">
        <h2 className="text-h4">Chi tiết thanh toán</h2>
        {([['Giá sản phẩm', formatPrice(o.amount)], ['Phí vận chuyển', o.shippingFee ? formatPrice(o.shippingFee) : 'Miễn phí'], ...(o.serviceFee ? [['Phí bảo vệ người mua', formatPrice(o.serviceFee)]] : []),
          ...(o.discount ? [[`Giảm giá (${o.voucherCode})`, `−${formatPrice(o.discount)}`]] : [])]).map(([k, v]) => <p key={k} className="flex justify-between"><span className="text-fg-2">{k}</span>{v}</p>)}
        <p className="flex justify-between border-t border-line pt-2.5 text-label-l"><span>Tổng</span><span className="text-price">{formatPrice(o.total)}</span></p>
      </Card>
      <Card className="grid gap-x-8 gap-y-2 p-5 text-body-s sm:grid-cols-2">
        <p><span className="text-fg-3">Trạng thái:</span> {orderStatusLabel(o)}</p>
        <p><span className="text-fg-3">Thanh toán:</span> {method?.label ?? 'Ví Sang Tay'}</p>
        <p><span className="text-fg-3">Người nhận:</span> {o.shippingName} · {o.shippingPhone}</p>
        <p><span className="text-fg-3">{o.deliveryMethod === 'meetup' ? 'Nhận hàng' : 'Địa chỉ'}:</span> {o.shippingAddress}</p>
        {o.note && <p><span className="text-fg-3">Ghi chú:</span> {o.note}</p>}
        {(o.carrier || o.trackingCode) && <p><span className="text-fg-3">Vận chuyển:</span> {[o.carrier, o.trackingCode].filter(Boolean).join(' · ')}</p>}
        {o.cancelReason && <p><span className="text-fg-3">Lý do huỷ:</span> {o.cancelReason}</p>}
        {o.paidAt && <p><span className="text-fg-3">Thanh toán lúc:</span> {formatDate(o.paidAt)}</p>}
        {o.paymentRef && <p><span className="text-fg-3">Mã giao dịch:</span> {o.paymentRef}</p>}
      </Card>
    </div>
  );
}
