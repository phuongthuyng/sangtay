import type { Order } from '@sangtay/shared';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

const DONE: Record<Order['status'], number> = { pending_payment: 1, paid: 2, shipping: 3, disputed: 3, completed: 4, cancelled: 0 };

export function OrderSteps({ order }: { order: Order }) {
  const steps = [
    'Đã đặt', order.paymentMethod === 'cod' ? 'Đã xác nhận' : 'Đã thanh toán', order.deliveryMethod === 'meetup' ? 'Gặp nhau' : 'Đang giao', 'Đã nhận',
  ];
  const done = DONE[order.status];
  return (
    <ol className="grid grid-cols-4">
      {steps.map((s, i) => (
        <li key={s} className="relative flex flex-col items-center gap-2 text-center">
          {i > 0 && <span className={cn('absolute right-[calc(50%+12px)] top-[11px] h-0.5 w-[calc(100%-24px)]', i < done ? 'bg-success' : 'bg-muted')} />}
          <span className={cn('relative flex size-6 items-center justify-center rounded-full text-label-s', i < done ? 'bg-success text-white' : 'bg-muted text-fg-2')}>{i < done ? <Check className="size-4" /> : i + 1}</span>
          <span className={cn('text-caption', i < done ? 'font-medium text-success-fg' : 'text-fg-2')}>{s}</span>
        </li>
      ))}
    </ol>
  );
}
