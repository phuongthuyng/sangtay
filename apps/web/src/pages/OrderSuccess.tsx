import { PAYMENT_METHODS, formatPrice } from '@sangtay/shared';
import { CheckCircle2, Home, MessageCircle, Package } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { Media } from '@/components/Media';
import { Button, Card, Spinner } from '@/components/ui';
import { useOrder } from '@/lib/queries';

export default function OrderSuccess() {
  const { id } = useParams();
  const { data: o, isLoading } = useOrder(id);
  const nav = useNavigate();
  if (isLoading || !o) return <div className="flex justify-center py-24"><Spinner /></div>;
  return (
    <div className="container-page max-w-xl py-12">
      <Card className="space-y-6 p-8 text-center">
        <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-success-subtle text-success"><CheckCircle2 className="size-11" /></span>
        <div>
          <h1 className="text-h1">Đặt hàng thành công!</h1>
          <p className="mt-2 text-fg-2">{o.status === 'pending_payment' ? 'Vui lòng chuyển khoản để người bán gửi hàng.' : `${o.counterpart.name} sẽ sớm gửi hàng cho bạn. Tiền được Sang Tay giữ đến khi bạn xác nhận đã nhận hàng.`}</p>
        </div>
        <div className="flex items-center gap-4 rounded-md bg-subtle p-4 text-left">
          <Media src={o.listing.image} category="dien-thoai" alt="" className="size-16 rounded-md" />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-1 text-label-m">{o.listing.title}</p>
            <p className="text-caption text-fg-3">Mã đơn <b className="text-fg">{o.code}</b> · {PAYMENT_METHODS.find((m) => m.value === o.paymentMethod)?.label ?? 'Ví Sang Tay'}</p>
            <p className="text-label-m text-price">{formatPrice(o.total)}</p>
          </div>
        </div>
        {o.status === 'pending_payment' && <Button block size="lg" onClick={() => nav(`/don-hang/${o.id}`)}>Thanh toán ngay</Button>}
        <div className="grid gap-2 sm:grid-cols-3">
          <Button variant="outline" icon={<Package className="size-4" />} onClick={() => nav(`/don-hang/${o.id}`)}>Xem đơn</Button>
          <Button variant="outline" icon={<MessageCircle className="size-4" />} onClick={() => nav('/chat')}>Nhắn người bán</Button>
          <Button icon={<Home className="size-4" />} onClick={() => nav('/')}>Về trang chủ</Button>
        </div>
      </Card>
    </div>
  );
}
