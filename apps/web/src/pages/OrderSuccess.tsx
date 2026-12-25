import { PAYMENT_METHODS, formatPrice } from '@sangtay/shared';
import { Check } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { LoadError } from '@/components/LoadError';
import { Media } from '@/components/Media';
import { OrderSteps } from '@/components/OrderSteps';
import { Button, Spinner } from '@/components/ui';
import { useOrder } from '@/lib/queries';
import { useTitle } from '@/lib/title';

export default function OrderSuccess() {
  const { id } = useParams();
  const { data: o, error, refetch } = useOrder(id);
  useTitle(o && `Đơn ${o.code}`);
  const nav = useNavigate();
  if (error && !o) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!o) return <div className="flex justify-center py-24"><Spinner /></div>;
  const meetup = o.deliveryMethod === 'meetup';
  const unpaid = o.status === 'pending_payment';
  const message = unpaid ? 'Thanh toán trong 30 phút để giữ sản phẩm.'
    : o.paymentMethod === 'cod' ? (meetup ? 'Nhắn người bán để hẹn giờ và địa điểm. Bạn trả tiền khi nhận hàng.' : 'Người bán sẽ sớm gửi hàng. Bạn trả tiền khi nhận hàng.')
      : `Tiền của bạn đang được Sang Tay giữ an toàn. ${meetup ? 'Nhắn người bán để hẹn giờ và địa điểm.' : 'Người bán sẽ sớm gửi hàng cho bạn.'}`;
  const rows = [
    ['Mã đơn hàng', `#${o.code}`],
    ['Phương thức', PAYMENT_METHODS.find((m) => m.value === o.paymentMethod)?.label ?? 'Ví Sang Tay'],
    [meetup ? 'Nhận hàng' : 'Giao đến', o.shippingAddress],
  ];
  return (
    <div className="container-page flex justify-center py-10 sm:py-14">
      <div className="w-full max-w-[560px] space-y-6 rounded-xl bg-surface p-6 text-center shadow-md sm:p-10">
        <span className="mx-auto flex size-[88px] items-center justify-center rounded-full bg-success-subtle"><span className="flex size-[60px] items-center justify-center rounded-full bg-success text-white"><Check className="size-8" /></span></span>
        <div>
          <h1 className="text-h1">Đặt hàng thành công!</h1>
          <p className="mx-auto mt-3 max-w-[460px] text-body-l text-fg-2">{message}</p>
        </div>
        <div className="space-y-3 rounded-lg bg-subtle p-5 text-left text-sm">
          <div className="flex items-center gap-3">
            <Media src={o.listing.image} category="dien-thoai" alt="" className="size-14 rounded-md" />
            <div className="min-w-0"><p className="line-clamp-1 text-label-m">{o.listing.title}</p><p className="text-body-s text-fg-2">Người bán: {o.counterpart.name}</p></div>
          </div>
          <dl className="space-y-3">
            {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-6"><dt className="shrink-0 text-fg-2">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
            <div className="flex items-center justify-between gap-6"><dt className="text-fg-2">Tổng thanh toán</dt><dd className="text-price-m text-price">{formatPrice(o.total)}</dd></div>
          </dl>
        </div>
        <OrderSteps order={o} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Button variant="outline" size="lg" onClick={() => nav('/')}>Về trang chủ</Button>
          <Button size="lg" onClick={() => nav(`/don-hang/${o.id}`)}>{unpaid ? 'Thanh toán ngay' : 'Theo dõi đơn hàng'}</Button>
        </div>
      </div>
    </div>
  );
}
