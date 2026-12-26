import { formatDate, formatPrice, SHIPPING_SERVICES } from '@sangtay/shared';
import { ArrowLeft, Printer } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, Navigate, useParams } from 'react-router';
import { LoadError } from '@/components/LoadError';
import { Button, Spinner } from '@/components/ui';
import { useOrder } from '@/lib/queries';
import { useTitle } from '@/lib/title';

export default function Waybill() {
  const { id } = useParams();
  const { data: o, error, refetch } = useOrder(id);
  useTitle(o && `Phiếu gửi ${o.trackingCode}`);
  if (error && !o) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!o) return <div className="flex justify-center py-24"><Spinner /></div>;
  if (o.role !== 'seller' || !o.shipmentStatus || !o.trackingCode) return <Navigate to={`/don-hang/${o.id}`} replace />;
  const cod = o.paymentMethod === 'cod' ? o.total : 0;
  return (
    <div className="container-page max-w-xl py-6 print:p-0">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link to={`/don-hang/${o.id}`} className="flex items-center gap-2 text-label-m text-fg-2 hover:text-fg"><ArrowLeft className="size-4" />Đơn {o.code}</Link>
        <Button size="sm" icon={<Printer className="size-4" />} onClick={() => window.print()}>In phiếu</Button>
      </div>
      <article className="divide-y-2 divide-dashed divide-[#141925] border-2 border-[#141925] bg-white text-sm text-[#141925]">
        <header className="flex items-center justify-between gap-4 p-4">
          <div>
            <p className="text-lg font-extrabold">{o.carrier}</p>
            <p>{SHIPPING_SERVICES.find((s) => s.value === o.shippingService)?.label} · {formatDate(o.createdAt)}</p>
            <p className="mt-2 text-xl font-bold tracking-wide">{o.trackingCode}</p>
          </div>
          <QRCodeSVG value={o.trackingCode} size={96} />
        </header>
        <section className="p-4">
          <p className="text-xs uppercase">Người nhận</p>
          <p className="mt-1 text-base font-bold">{o.shippingName} · {o.shippingPhone}</p>
          <p className="text-base">{o.shippingAddress}</p>
        </section>
        <section className="p-4">
          <p className="text-xs uppercase">Hàng gửi (đơn {o.code})</p>
          <p className="mt-1 font-semibold">1 × {o.listing.title}</p>
          {o.note && <p className="mt-1">Ghi chú: {o.note}</p>}
        </section>
        <section className="flex items-center justify-between p-4">
          <div><p className="text-xs uppercase">Thu người nhận</p><p className="text-2xl font-extrabold">{cod ? formatPrice(cod) : '0 đ'}</p></div>
          <p className="max-w-[190px] text-right">{cod ? 'Cho xem hàng trước khi trả tiền' : 'Đã thanh toán. Cho xem hàng khi nhận'}</p>
        </section>
      </article>
      <p className="mt-4 text-body-s text-fg-2 print:hidden">Dán phiếu lên gói hàng. Nên chụp ảnh món đồ và lúc đóng gói để làm bằng chứng nếu có khiếu nại.</p>
    </div>
  );
}
