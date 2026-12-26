import { DISPUTE_REASONS, formatDate, formatTime, type Order, type OrderEvent } from '@sangtay/shared';
import { AlertTriangle, Check, Clock, CreditCard, PackageCheck, PackagePlus, RotateCcw, Truck, X, type LucideIcon } from 'lucide-react';
import { img } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Card } from './ui';

const when = (d: string) => `${formatTime(d)} ${formatDate(d)}`;

/** Việc tiếp theo và hạn chót, viết theo góc nhìn của người đang xem */
export function NextStep({ o }: { o: Order }) {
  const buyer = o.role === 'buyer';
  const meetup = o.deliveryMethod === 'meetup';
  const by = o.deadlineAt ? when(o.deadlineAt) : '';
  const onTheWay = o.shipmentStatus && o.shipmentStatus !== 'delivered' && o.etaAt;
  const text = {
    pending_payment: buyer ? `Thanh toán trước ${by}, quá hạn đơn sẽ tự huỷ.` : `Đang chờ người mua thanh toán, hạn ${by}.`,
    paid: meetup ? `Hai bên hẹn gặp trước ${by}, quá hạn đơn sẽ tự huỷ.` : buyer ? `Người bán cần gửi hàng trước ${by}, quá hạn đơn tự huỷ${o.paymentMethod === 'cod' ? '' : ' và bạn được hoàn tiền'}.` : `Gửi hàng trước ${by}, quá hạn đơn sẽ tự huỷ.`,
    shipping: onTheWay ? (buyer ? `Dự kiến giao ${formatDate(o.etaAt!)}. Khi nhận hàng, hãy kiểm tra trước khi xác nhận.` : `Dự kiến giao ${formatDate(o.etaAt!)}. Tiền về ví sau khi người mua xác nhận, chậm nhất ${by}.`) : buyer ? `Kiểm tra hàng rồi bấm “Đã nhận hàng”. Đơn tự hoàn tất lúc ${by} nếu bạn không phản hồi.` : `Đơn tự hoàn tất lúc ${by} nếu người mua không khiếu nại.`,
    disputed: o.dispute?.status === 'escalated' ? 'Sang Tay đang xem xét khiếu nại, tiền vẫn được giữ.' : buyer ? `Người bán cần trả lời trước ${by}, quá hạn bạn được hoàn tiền.` : `Trả lời khiếu nại trước ${by}, quá hạn tiền sẽ hoàn cho người mua.`,
    completed: '',
    cancelled: o.cancelReason ? `Lý do: ${o.cancelReason}` : '',
  }[o.status];
  if (!text) return null;
  const Icon = o.status === 'disputed' ? AlertTriangle : Clock;
  return (
    <p className={cn('mx-5 mb-5 flex items-start gap-2 rounded-md px-3 py-2.5 text-body-s', o.status === 'disputed' ? 'bg-danger-subtle text-danger-fg' : 'bg-subtle text-fg-2')}>
      <Icon className="mt-0.5 size-4 shrink-0" />{text}
    </p>
  );
}

const EVENT: Record<OrderEvent['type'], { icon: LucideIcon; label: string; tone: string }> = {
  created: { icon: PackagePlus, label: 'Đặt hàng', tone: 'bg-info-subtle text-link' },
  paid: { icon: CreditCard, label: 'Đã thanh toán', tone: 'bg-info-subtle text-link' },
  shipped: { icon: Truck, label: 'Người bán đã gửi hàng', tone: 'bg-brand-subtle text-fg-brand' },
  completed: { icon: PackageCheck, label: 'Hoàn tất', tone: 'bg-success-subtle text-success-fg' },
  cancelled: { icon: X, label: 'Đã huỷ', tone: 'bg-subtle text-fg-2' },
  disputed: { icon: AlertTriangle, label: 'Người mua khiếu nại', tone: 'bg-danger-subtle text-danger-fg' },
  dispute_rejected: { icon: AlertTriangle, label: 'Người bán không đồng ý', tone: 'bg-warning-subtle text-warning-fg' },
  refunded: { icon: RotateCcw, label: 'Hoàn tiền cho người mua', tone: 'bg-success-subtle text-success-fg' },
};
const BY = { buyer: 'người mua', seller: 'người bán', admin: 'Sang Tay' };

export function Timeline({ o }: { o: Order }) {
  if (!o.events?.length) return null;
  return (
    <Card className="p-5">
      <h2 className="mb-4 text-h4">Lịch sử đơn hàng</h2>
      <ol>
        {o.events.map((e, i) => {
          const { icon: Icon, label, tone } = EVENT[e.type];
          return (
            <li key={i} className="relative flex gap-3 pb-5 last:pb-0">
              {i < o.events!.length - 1 && <span className="absolute left-[17px] top-9 h-[calc(100%-36px)] w-0.5 bg-muted" />}
              <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', tone)}><Icon className="size-4" /></span>
              <div className="min-w-0 text-body-s">
                <p className="text-label-m">{e.type === 'shipped' && o.deliveryMethod === 'meetup' ? 'Người bán báo đã giao' : label}</p>
                <p className="text-fg-3">{when(e.createdAt)}{(e.type === 'cancelled' || e.type === 'completed') && ` · ${e.by ? `bởi ${BY[e.by]}` : 'tự động'}`}</p>
                {e.note && <p className="mt-0.5 break-words text-fg-2">{e.note}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

const DISPUTE_STATUS = { open: 'Chờ người bán trả lời', escalated: 'Sang Tay đang xem xét', refunded: 'Đã hoàn tiền cho người mua', released: 'Đã chuyển tiền cho người bán' };

export function DisputeCard({ o }: { o: Order }) {
  const d = o.dispute!;
  const closed = d.status === 'refunded' || d.status === 'released';
  return (
    <Card className="space-y-3 p-5 text-body-s">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-h4">Khiếu nại: {DISPUTE_REASONS.find((r) => r.value === d.reason)?.label}</h2>
        <span className={cn('flex items-center gap-1.5 text-label-s', closed ? 'text-success-fg' : 'text-danger-fg')}>{closed ? <Check className="size-4" /> : <Clock className="size-4" />}{DISPUTE_STATUS[d.status]}</span>
      </div>
      <p className="whitespace-pre-line rounded-md bg-subtle p-3"><b>Người mua:</b> {d.detail}</p>
      {d.images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {d.images.map((u) => <a key={u} href={img(u)!} target="_blank" rel="noreferrer"><img src={img(u)!} alt="Ảnh khiếu nại" className="size-20 rounded-md object-cover" /></a>)}
        </div>
      )}
      {d.sellerReply && <p className="whitespace-pre-line rounded-md bg-subtle p-3"><b>Người bán:</b> {d.sellerReply}</p>}
    </Card>
  );
}
