import { formatDate, formatTime, SHIPMENT_STATUS, SHIPPING_SERVICES, type Order, type ShipmentStatus } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, FastForward, FileText, MapPin, PackageCheck, PackagePlus, RotateCcw, Truck, Warehouse, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useFeatures } from '@/lib/meta';
import { toast, toastError } from './Toaster';
import { Button, Card } from './ui';

const ICON: Record<ShipmentStatus, LucideIcon> = {
  created: PackagePlus, picked_up: Truck, arrived: Warehouse, in_transit: Truck, out_for_delivery: MapPin, delivered: PackageCheck, returned: RotateCcw,
};
const STAGES: { label: string; reached: ShipmentStatus[] }[] = [
  { label: 'Chờ lấy hàng', reached: ['created', 'picked_up', 'arrived', 'in_transit', 'out_for_delivery', 'delivered'] },
  { label: 'Đang vận chuyển', reached: ['picked_up', 'arrived', 'in_transit', 'out_for_delivery', 'delivered'] },
  { label: 'Đang giao', reached: ['out_for_delivery', 'delivered'] },
  { label: 'Đã giao', reached: ['delivered'] },
];

export function ShipmentCard({ o }: { o: Order }) {
  const qc = useQueryClient();
  const { demoPayments } = useFeatures();
  const next = useMutation({
    mutationFn: () => api<Order>(`/orders/${o.id}/shipment/next`, { method: 'POST' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['orders'] }),
    onError: toastError,
  });
  const status = o.shipmentStatus;
  if (!status || !o.shipment?.length) return null;
  const moving = o.status === 'shipping' && status !== 'delivered';
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-5">
        <div>
          <h2 className="text-h4">{SHIPMENT_STATUS[status]}</h2>
          {o.etaAt && status !== 'returned' && <p className="mt-1 text-body-s text-fg-2">{status === 'delivered' ? 'Đã giao lúc' : 'Dự kiến giao'} <b className="text-fg">{status === 'delivered' ? `${formatTime(o.etaAt)} ${formatDate(o.etaAt)}` : formatDate(o.etaAt)}</b></p>}
        </div>
        <div className="text-body-s sm:text-right">
          <p className="text-fg-2">{o.carrier} · {SHIPPING_SERVICES.find((s) => s.value === o.shippingService)?.label}</p>
          <button type="button" className="mt-1 inline-flex items-center gap-1.5 font-semibold" onClick={() => { void navigator.clipboard?.writeText(o.trackingCode ?? ''); toast('Đã chép mã vận đơn'); }}>{o.trackingCode}<Copy className="size-3.5 text-fg-3" /></button>
        </div>
      </div>
      {status !== 'returned' && (
        <ol className="grid grid-cols-4 gap-1.5 px-5 pt-5">
          {STAGES.map((s) => {
            const on = s.reached.includes(status);
            return <li key={s.label}><span className={cn('block h-1.5 rounded-full', on ? 'bg-success' : 'bg-muted')} /><span className={cn('mt-1.5 block text-caption', on ? 'font-medium text-success-fg' : 'text-fg-3')}>{s.label}</span></li>;
          })}
        </ol>
      )}
      <ol className="p-5">
        {o.shipment.map((e, i) => {
          const Icon = ICON[e.status];
          return (
            <li key={`${e.status}-${e.at}`} className="relative flex gap-3 pb-4 last:pb-0">
              {i < o.shipment!.length - 1 && <span className="absolute left-[15px] top-8 h-[calc(100%-32px)] w-0.5 bg-muted" />}
              <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full', i === 0 ? 'bg-brand text-white' : 'bg-subtle text-fg-2')}><Icon className="size-4" /></span>
              <div className="min-w-0 text-body-s">
                <p className={i === 0 ? 'text-label-m' : 'text-fg-2'}>{SHIPMENT_STATUS[e.status]}</p>
                <p className="break-words text-fg-3">{formatTime(e.at)} {formatDate(e.at)} · {e.place}</p>
              </div>
            </li>
          );
        })}
      </ol>
      {(o.role === 'seller' || (moving && demoPayments)) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3">
          {o.role === 'seller' ? <Link to={`/don-hang/${o.id}/van-don`}><Button size="sm" variant="outline" icon={<FileText className="size-4" />}>Xem phiếu gửi hàng</Button></Link> : <span className="text-caption text-fg-3">Hành trình được mô phỏng theo thời gian giao thực tế</span>}
          {moving && demoPayments && <Button size="sm" variant="ghost" loading={next.isPending} icon={<FastForward className="size-4" />} onClick={() => next.mutate()}>Tua tới chặng tiếp theo</Button>}
        </div>
      )}
    </Card>
  );
}
