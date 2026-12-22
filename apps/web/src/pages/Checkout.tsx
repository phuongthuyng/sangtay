import { PAYMENT_METHODS, SHIPPING_FEE, formatPrice, orderInputSchema, serviceFee, type Order } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Lock, QrCode, ShieldCheck, Truck } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Media } from '@/components/Media';
import { Breadcrumb } from '@/components/nav';
import { Avatar, Button, Card, Field, Input, Spinner, Textarea } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useFeatures } from '@/lib/meta';
import { useListing } from '@/lib/queries';

const ICONS = { vnpay: CreditCard, bank: QrCode, cod: Truck } as const;

export default function Checkout() {
  const { listingId } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data: l, isLoading } = useListing(listingId);
  const features = useFeatures();
  const [method, setMethod] = useState<'vnpay' | 'bank' | 'cod'>('vnpay');
  const available = (m: 'vnpay' | 'bank' | 'cod') =>
    m === 'cod' || !features || features.demoPayments || (m === 'vnpay' ? features.vnpay : features.vietqr);
  const [form, setForm] = useState({
    shippingName: user?.name ?? '', shippingPhone: user?.phone ?? '',
    shippingAddress: user?.district ? `, ${user.district}, ${user.province}` : '', note: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const order = useMutation({
    mutationFn: () => api<Order>('/orders', { body: { listingId, paymentMethod: method, ...form } }),
    onSuccess: async (o) => {
      void qc.invalidateQueries();
      if (o.paymentMethod === 'vnpay' && features?.vnpay) {
        // Chuyển thẳng sang cổng VNPay; nếu lỗi thì vẫn về trang đơn để thanh toán lại
        try {
          const { payUrl } = await api<{ payUrl: string }>(`/orders/${o.id}/vnpay`, { body: { client: 'web' } });
          window.location.href = payUrl;
          return;
        } catch { /* rơi xuống trang chi tiết đơn */ }
      }
      nav(o.status === 'pending_payment' ? `/don-hang/${o.id}` : `/dat-hang-thanh-cong/${o.id}`, { replace: true });
    },
    onError: (e) => setErrors(e instanceof ApiError ? { form: e.message, ...e.details } : { form: 'Có lỗi xảy ra' }),
  });

  if (isLoading || !l) return <div className="flex justify-center py-24"><Spinner /></div>;
  const fee = serviceFee(l.price);
  const total = l.price + SHIPPING_FEE + fee;
  const submit = () => {
    const r = orderInputSchema.safeParse({ listingId, paymentMethod: method, ...form });
    if (!r.success) return setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
    setErrors({});
    order.mutate();
  };
  const up = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="container-page py-6">
      <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: l.title }, { label: 'Thanh toán' }]} />
      <h1 className="my-4 text-h1">Thanh toán</h1>
      {errors.form && <p className="mb-4 rounded-md bg-danger-subtle p-3 text-danger-fg">{errors.form}</p>}
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Card className="space-y-4 p-6">
            <h2 className="text-h3">1. Thông tin nhận hàng</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Họ tên người nhận" error={errors.shippingName}><Input value={form.shippingName} onChange={up('shippingName')} /></Field>
              <Field label="Số điện thoại" error={errors.shippingPhone}><Input value={form.shippingPhone} onChange={up('shippingPhone')} inputMode="tel" /></Field>
            </div>
            <Field label="Địa chỉ nhận hàng" error={errors.shippingAddress} hint="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành"><Input value={form.shippingAddress} onChange={up('shippingAddress')} placeholder="12 Nguyễn Thị Thập, Tân Phú, Quận 7, TP.HCM" /></Field>
            <Field label="Ghi chú cho người bán (không bắt buộc)"><Textarea rows={2} className="min-h-0" value={form.note} onChange={up('note')} placeholder="VD: Giao giờ hành chính, gọi trước khi giao" /></Field>
          </Card>
          <Card className="space-y-3 p-6">
            <h2 className="text-h3">2. Phương thức thanh toán</h2>
            {PAYMENT_METHODS.map((m) => {
              const Icon = ICONS[m.value];
              const disabled = !available(m.value);
              return (
                <button key={m.value} type="button" disabled={disabled} onClick={() => setMethod(m.value)} className={cn('flex w-full items-center gap-4 rounded-md border p-4 text-left transition disabled:opacity-50', method === m.value ? 'border-brand bg-brand-subtle ring-1 ring-brand' : 'border-line hover:border-line-strong')}>
                  <span className={cn('flex size-5 shrink-0 items-center justify-center rounded-full border-2', method === m.value ? 'border-brand' : 'border-line-strong')}>{method === m.value && <span className="size-2.5 rounded-full bg-brand" />}</span>
                  <Icon className="size-6 text-fg-2" />
                  <span className="flex-1">
                    <span className="block text-label-m">{m.label}</span>
                    <span className="block text-caption text-fg-3">{disabled ? 'Tạm chưa hỗ trợ' : m.hint}</span>
                  </span>
                </button>
              );
            })}
            {method === 'vnpay' && <p className="rounded-md bg-info-subtle p-3 text-body-s text-fg-2">Sau khi đặt, bạn được chuyển sang cổng VNPay. Môi trường thử nghiệm: thẻ NCB 9704198526191432198, tên NGUYEN VAN A, ngày 07/15, OTP 123456.</p>}
            {method === 'bank' && <p className="rounded-md bg-info-subtle p-3 text-body-s text-fg-2">Sau khi đặt, bạn sẽ thấy mã VietQR. Đơn tự xác nhận khi ngân hàng báo nhận được tiền.</p>}
          </Card>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
          <Card className="space-y-4 p-5">
            <div className="flex gap-3">
              <Media src={l.image} category={l.category} alt={l.title} className="size-20 rounded-md" />
              <div className="min-w-0"><p className="line-clamp-2 text-label-m">{l.title}</p>
                <p className="mt-1 flex items-center gap-1.5 text-caption text-fg-3"><Avatar name={l.seller.name} src={l.seller.avatarUrl} size="xs" />{l.seller.name}</p></div>
            </div>
            <dl className="space-y-2 border-t border-line pt-4 text-body-s">
              <div className="flex justify-between"><dt className="text-fg-2">Giá sản phẩm</dt><dd>{formatPrice(l.price)}</dd></div>
              <div className="flex justify-between"><dt className="text-fg-2">Phí vận chuyển</dt><dd>{formatPrice(SHIPPING_FEE)}</dd></div>
              <div className="flex justify-between"><dt className="text-fg-2">Phí bảo đảm giao dịch (1%)</dt><dd>{formatPrice(fee)}</dd></div>
              <div className="flex justify-between border-t border-line pt-3 text-label-l"><dt>Tổng thanh toán</dt><dd className="text-price-m text-price">{formatPrice(total)}</dd></div>
            </dl>
            <Button block size="lg" loading={order.isPending} icon={<Lock className="size-4" />} onClick={submit}>Đặt mua · {formatPrice(total)}</Button>
            <p className="flex gap-2 text-caption text-fg-3"><ShieldCheck className="size-4 shrink-0 text-success" />Sang Tay giữ tiền đến khi bạn xác nhận đã nhận hàng đúng mô tả.</p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
