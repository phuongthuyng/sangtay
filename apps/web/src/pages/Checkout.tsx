import {
  PAYMENT_METHODS, SHIPPING_PROVINCES, ZONE_LABEL, canShip, formatMoney, shippingQuotes, splitAddress, type ShippingService, formatPrice, orderInputSchema, serviceFee, voucherDiscount, type DeliveryMethod, type Order, type PaymentMethod,
} from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Lock, MapPin, ShieldCheck, Tag, X } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { LoadError } from '@/components/LoadError';
import { Media } from '@/components/Media';
import { listingHref } from '@/components/ProductCard';
import { Button, Card, EmptyState, Field, Input, Radio, Select, Spinner, Textarea } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useFeatures } from '@/lib/meta';
import { gatewayPath, usesTestGateway } from '@/lib/payment';
import { useListing, useOrders, useVouchers } from '@/lib/queries';
import { useTitle } from '@/lib/title';

const LOGO: Record<PaymentMethod, { text: string; className: string }> = {
  vnpay: { text: 'VN', className: 'bg-[#0055a5]' },
  bank: { text: 'QR', className: 'bg-[#d2232a]' },
  cod: { text: 'COD', className: 'bg-[#2f3747]' },
  wallet: { text: 'Ví', className: 'bg-brand' },
};

function Option({ selected, disabled, onSelect, logo, title, hint, extra }: { selected: boolean; disabled?: boolean; onSelect: () => void; logo?: ReactNode; title: string; hint: string; extra?: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={selected} disabled={disabled} onClick={onSelect}
      className={cn('flex w-full items-center gap-3.5 rounded-lg border p-4 text-left transition disabled:opacity-50', selected ? 'border-brand bg-brand-subtle' : 'border-line hover:border-line-strong')}>
      <Radio checked={selected} />
      {logo}
      <span className="min-w-0 flex-1"><span className="block text-label-m">{title}</span>{hint && <span className="block text-body-s text-fg-2">{hint}</span>}</span>
      {extra && <span className="shrink-0 text-label-m">{extra}</span>}
    </button>
  );
}

/** Người bán có một ngày chuẩn bị trước khi hàng lên đường */
const eta = ([from, to]: [number, number]) => {
  const day = (n: number) => new Date(Date.now() + (n + 1) * 86_400_000).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
  return from === to ? day(from) : `${day(from)} – ${day(to)}`;
};

interface Contact { shippingName: string; shippingPhone: string; street: string; area: string; province: string }
const fullAddress = (c: Contact) => [c.street.trim(), c.area.trim()].filter(Boolean).join(', ');

function VoucherBox({ amount, shippingFee, applied, onApply, disabledReason, error }: { amount: number; shippingFee: number; applied: string; onApply: (code: string) => void; disabledReason?: string; error?: string }) {
  const { data = [] } = useVouchers();
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState('');
  const available = data.filter((v) => !v.used && voucherDiscount(v, amount, shippingFee) > 0);
  const apply = (raw: string) => {
    const c = raw.trim().toUpperCase();
    const v = data.find((x) => x.code === c);
    if (!c) return;
    if (!v) return setProblem('Mã không tồn tại hoặc đã hết hạn');
    if (v.used) return setProblem('Bạn đã dùng mã này');
    if (voucherDiscount(v, amount, shippingFee) <= 0) return setProblem(`Chưa đủ điều kiện: ${v.description}`);
    setProblem('');
    setCode('');
    onApply(c);
  };
  if (disabledReason) return <p className="rounded-md border border-dashed border-line-strong px-3 py-2.5 text-body-s text-fg-2">{disabledReason}</p>;
  if (applied) return (
    <p className="flex items-center gap-2 rounded-md border border-dashed border-brand bg-brand-subtle px-3 py-2.5 text-label-m text-fg-brand">
      <Tag className="size-4" /><span className="flex-1">{applied}</span><button type="button" aria-label="Bỏ mã giảm giá" onClick={() => onApply('')}><X className="size-4" /></button>
    </p>
  );
  return (
    <div className="space-y-2">
      <form className="flex items-center gap-2 rounded-md border border-dashed border-line-strong px-3 focus-within:border-brand" onSubmit={(e) => { e.preventDefault(); apply(code); }}>
        <Tag className="size-4 shrink-0 text-fg-brand" />
        <input value={code} onChange={(e) => { setCode(e.target.value); setProblem(''); }} placeholder="Nhập mã giảm giá" aria-label="Mã giảm giá" className="h-11 min-w-0 flex-1 bg-transparent text-sm uppercase outline-none placeholder:normal-case placeholder:text-fg-3" />
        <button type="submit" className="text-label-m text-fg-brand">Áp dụng</button>
      </form>
      {(problem || error) && <p className="text-caption text-danger-fg">{problem || error}</p>}
      {available.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {available.map((v) => <button key={v.code} type="button" title={v.description} onClick={() => apply(v.code)} className="rounded-full border border-line px-2.5 py-1 text-label-s hover:border-brand hover:text-fg-brand">{v.code} · giảm {formatPrice(voucherDiscount(v, amount, shippingFee))}</button>)}
        </div>
      )}
    </div>
  );
}

export default function Checkout() {
  const { listingId } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data: l, error: loadError, refetch } = useListing(listingId);
  useTitle('Thanh toán');
  const past = useOrders('buyer').data;
  const saved = useMemo(() => {
    const seen = new Map<string, Contact>();
    for (const o of past ?? []) {
      const a = splitAddress(o.shippingAddress);
      if (o.deliveryMethod !== 'shipping' || !a.province) continue;
      const key = [o.shippingName, o.shippingPhone, o.shippingAddress].join('|');
      if (!seen.has(key)) seen.set(key, { shippingName: o.shippingName, shippingPhone: o.shippingPhone, street: a.detail, area: '', province: a.province });
    }
    return [...seen.values()].slice(0, 3);
  }, [past]);
  const features = useFeatures();
  const available = (m: PaymentMethod) => m === 'cod' || m === 'wallet' || !features || features.demoPayments || (m === 'vnpay' ? features.vnpay : features.vietqr);
  const [chosen, setMethod] = useState<PaymentMethod | null>(null);
  const method = chosen ?? (['vnpay', 'bank', 'cod'] as const).find(available)!;
  const [chosenDelivery, setDelivery] = useState<DeliveryMethod>('shipping');
  const [service, setService] = useState<ShippingService>('standard');
  const delivery = l && !canShip(l.category) ? 'meetup' : chosenDelivery;
  const [voucher, setVoucher] = useState('');
  const [picked, setPicked] = useState(0);
  const [draft, setDraft] = useState<Partial<Contact> | null>(null);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const vouchers = useVouchers().data;

  const typing = draft !== null || !saved.length;
  const contact: Contact = typing
    ? { shippingName: user?.name ?? '', shippingPhone: user?.phone ?? '', street: '', area: '', province: user?.province ?? '', ...draft }
    : saved[picked]!;
  const meetup = delivery === 'meetup';
  const voucherCode = method === 'cod' ? undefined : voucher || undefined;
  const body = {
    listingId, paymentMethod: method, deliveryMethod: delivery, voucherCode, note: note || undefined,
    shippingName: contact.shippingName, shippingPhone: contact.shippingPhone, shippingAddress: fullAddress(contact),
    shippingProvince: contact.province || undefined, shippingService: service,
    ...(meetup && l && { shippingAddress: `Hẹn gặp tại ${l.district}, ${l.province}` }),
  };
  const order = useMutation({
    mutationFn: () => api<Order>('/orders', { body }),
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
      nav(features && usesTestGateway(o, features) ? gatewayPath(o.id) : o.status === 'pending_payment' ? `/don-hang/${o.id}` : `/dat-hang-thanh-cong/${o.id}`, { replace: true });
    },
    onError: (e) => setErrors(e instanceof ApiError ? { form: e.message, ...e.details } : { form: 'Có lỗi xảy ra' }),
  });

  if (loadError && !l) return <LoadError error={loadError} onRetry={() => void refetch()} />;
  if (!l) return <div className="flex justify-center py-24"><Spinner /></div>;
  const blocked = l.seller.id === user?.id ? 'Đây là tin của bạn' : l.status !== 'active' || new Date(l.expiresAt) < new Date() ? 'Món này vừa được bán hoặc không còn hiển thị' : !l.allowShipping ? 'Người bán chỉ bán trực tiếp, chưa nhận đơn qua Sang Tay' : '';
  if (blocked && !order.isSuccess) return <EmptyState icon={<Lock className="size-7" />} title="Không đặt mua được" desc={blocked} action={<Button onClick={() => nav(listingHref(l))}>Xem tin đăng</Button>} />;
  const amount = l.agreedPrice ?? l.price;
  const quotes = shippingQuotes({ category: l.category, from: l.province, to: contact.province || l.province });
  const quote = meetup ? undefined : quotes.find((q) => q.service === service);
  const shippingFee = quote?.fee ?? 0;
  const fee = serviceFee(amount, method);
  const rule = voucherCode && vouchers?.find((v) => v.code === voucherCode);
  const discount = rule ? voucherDiscount(rule, amount, shippingFee) : 0;
  const total = amount + shippingFee + fee - discount;
  const submit = () => {
    const r = orderInputSchema.safeParse(body);
    if (!r.success) {
      setDraft((d) => d ?? contact);
      return setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
    }
    setErrors({});
    order.mutate();
  };
  const up = (k: keyof Contact) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setDraft({ ...contact, [k]: e.target.value });
    setErrors({});
  };
  const changeDelivery = (d: DeliveryMethod) => { setDelivery(d); setVoucher(''); setErrors({}); };
  const summary: [string, string][] = [
    [l.agreedPrice != null ? 'Giá đã chốt với người bán' : 'Giá sản phẩm', formatPrice(amount)],
    ['Phí vận chuyển', shippingFee ? formatPrice(shippingFee) : 'Miễn phí'],
    ...(method === 'cod' ? [] : [['Phí bảo vệ người mua', formatPrice(fee)] as [string, string]]),
  ];

  return (
    <div className="container-page py-6">
      <h1 className="mb-5 flex items-center gap-3 text-h1"><Lock className="size-6 text-success-fg" /> Thanh toán an toàn</h1>
      {errors.form && <p className="mb-4 rounded-md bg-danger-subtle p-3 text-danger-fg" role="alert">{errors.form}</p>}
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-4">
          <Card className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-h3"><MapPin className="size-5 text-fg-brand" /> {meetup ? 'Người nhận' : 'Địa chỉ nhận hàng'}</h2>
            </div>
            {saved.length > 0 && (
              <div role="radiogroup" aria-label="Địa chỉ đã dùng" className="space-y-2">
                {saved.map((a, i) => (
                  <Option key={i} selected={!typing && picked === i} onSelect={() => { setDraft(null); setPicked(i); setErrors({}); }} title={`${a.shippingName} • ${a.shippingPhone}`} hint={meetup ? '' : `${a.street}, ${a.province}`} />
                ))}
                <Option selected={typing} onSelect={() => setDraft((d) => d ?? {})} title={meetup ? 'Người nhận khác' : 'Giao đến địa chỉ khác'} hint="" />
              </div>
            )}
            {typing && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Họ tên người nhận" error={errors.shippingName}><Input autoComplete="name" value={contact.shippingName} onChange={up('shippingName')} /></Field>
                <Field label="Số điện thoại" error={errors.shippingPhone}><Input autoComplete="tel" value={contact.shippingPhone} onChange={up('shippingPhone')} inputMode="tel" /></Field>
                {!meetup && <Field label="Tỉnh/Thành phố" error={errors.shippingProvince}><Select value={contact.province} onChange={up('province')}><option value="">Chọn tỉnh/thành</option>{SHIPPING_PROVINCES.map((p) => <option key={p}>{p}</option>)}</Select></Field>}
                {!meetup && <Field label="Phường/xã, quận/huyện"><Input value={contact.area} maxLength={100} onChange={up('area')} placeholder="VD: Phường 5, Gò Vấp" /></Field>}
                {!meetup && <Field className="sm:col-span-2" label="Số nhà, tên đường" error={errors.shippingAddress}><Input autoComplete="street-address" maxLength={120} value={contact.street} onChange={up('street')} placeholder="VD: 45 Nguyễn Oanh" /></Field>}
              </div>
            )}
            <Field label="Ghi chú cho người bán (không bắt buộc)"><Textarea rows={2} maxLength={300} className="min-h-0" value={note} onChange={(e) => setNote(e.target.value)} placeholder={meetup ? 'VD: Mình rảnh sau 18h' : 'VD: Giao giờ hành chính, gọi trước khi giao'} /></Field>
          </Card>
          <Card className="space-y-3 p-5 sm:p-6">
            <h2 className="text-h3">Phương thức giao hàng</h2>
            <div role="radiogroup" aria-label="Phương thức giao hàng" className="space-y-3">
              {quotes.map((q) => (
                <Option key={q.service} selected={!meetup && service === q.service} onSelect={() => { changeDelivery('shipping'); setService(q.service); }}
                  title={q.label} hint={`${ZONE_LABEL[q.zone]}${q.bulky ? ', hàng cồng kềnh' : ''} · Dự kiến nhận ${eta(q.days)}`} extra={formatPrice(q.fee)} />
              ))}
              <Option selected={meetup} onSelect={() => changeDelivery('meetup')} title="Hẹn gặp trực tiếp" hint={`Tự đến xem và nhận hàng tại ${l.district}`} extra="Miễn phí" />
            </div>
          </Card>
          <Card className="space-y-3 p-5 sm:p-6">
            <h2 className="text-h3">Phương thức thanh toán</h2>
            <div role="radiogroup" aria-label="Phương thức thanh toán" className="space-y-3">
              {PAYMENT_METHODS.map((m) => {
                const short = m.value === 'wallet' && (user?.walletBalance ?? 0) < total;
                const enabled = available(m.value) && !short;
                return (
                  <Option key={m.value} selected={method === m.value} disabled={!enabled} onSelect={() => setMethod(m.value)}
                    logo={<span className={cn('flex size-10 shrink-0 items-center justify-center rounded-md text-label-s text-white', LOGO[m.value].className)}>{LOGO[m.value].text}</span>}
                    title={m.value === 'cod' && meetup ? 'Tiền mặt khi gặp' : m.label} hint={m.value === 'wallet' ? `Số dư ${formatMoney(user?.walletBalance ?? 0)}${short ? ', chưa đủ cho đơn này' : ''}` : !enabled ? 'Tạm chưa hỗ trợ' : m.value === 'cod' && meetup ? 'Kiểm tra hàng rồi trả tiền cho người bán' : m.hint} />
                );
              })}
            </div>
            {method === 'vnpay' && features?.vnpay && <p className="rounded-md bg-info-subtle p-3 text-body-s text-fg-2">Cổng VNPay thử nghiệm: thẻ NCB 9704198526191432198, tên NGUYEN VAN A, ngày 07/15, OTP 123456.</p>}
          </Card>
        </div>
        <Card className="space-y-4 p-5 sm:p-6 lg:sticky lg:top-36">
          <h2 className="text-h3">Đơn hàng</h2>
          <div className="flex gap-3">
            <Media src={l.image} category={l.category} alt={l.title} className="size-16 shrink-0 rounded-md" />
            <div className="min-w-0"><p className="line-clamp-2 text-label-m">{l.title}</p><p className="mt-0.5 text-body-s text-fg-2">{l.seller.name} • {l.district}</p></div>
          </div>
          <VoucherBox key={delivery} amount={amount} shippingFee={shippingFee} applied={voucher} onApply={setVoucher} error={errors.voucherCode}
            disabledReason={method === 'cod' ? 'Mã giảm giá chỉ dùng khi thanh toán trước.' : undefined} />
          <dl className="space-y-3 text-sm">
            {summary.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-fg-2">{k}</dt><dd className="font-medium">{v}</dd></div>)}
            {discount > 0 && <div className="flex justify-between gap-4 text-success-fg"><dt>Giảm giá ({voucher})</dt><dd className="font-medium">−{formatPrice(discount)}</dd></div>}
            <div className="flex flex-wrap items-center justify-between gap-x-4 border-t border-line pt-4"><dt className="text-label-l">Tổng thanh toán</dt><dd className="whitespace-nowrap text-price-l text-price">{formatPrice(total)}</dd></div>
          </dl>
          <Button block size="lg" loading={order.isPending} icon={<Lock className="size-4" />} onClick={submit}>{method === 'cod' ? 'Đặt hàng' : 'Thanh toán'} {formatPrice(total)}</Button>
          <p className="flex gap-2.5 rounded-md bg-success-subtle p-3.5 text-body-s text-success-fg"><ShieldCheck className="size-5 shrink-0" />{method === 'cod' ? 'Bạn chỉ trả tiền sau khi nhận và kiểm tra hàng.' : 'Sang Tay giữ tiền đến khi bạn xác nhận đã nhận hàng đúng mô tả.'}</p>
        </Card>
      </div>
    </div>
  );
}
