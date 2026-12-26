import { CARRIERS, DISPUTE_REASONS, formatMoney, PLATFORM_CARRIER, type Order } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, X } from 'lucide-react';
import { useState } from 'react';
import { api, ApiError, img } from '@/lib/api';
import { cn } from '@/lib/cn';
import { toast, toastError } from './Toaster';
import { Button, Chip, Field, Input, Modal, Radio, Select, Spinner, Textarea } from './ui';

interface Props { o: Order; onClose: () => void }

function useOrderAction(o: Order, path: string, done: string, onClose: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: unknown) => api(`/orders/${o.id}/${path}`, { body }),
    onSuccess: () => { toast(done); void qc.invalidateQueries(); onClose(); },
  });
}
const detailOf = (e: unknown, key: string) => (e instanceof ApiError ? e.details?.[key] : undefined);
const FormError = ({ error }: { error: unknown }) => (error ? <p className="text-caption text-danger-fg" role="alert">{(error as Error).message}</p> : null);

export function ShipDialog({ o, onClose }: Props) {
  const [own, setOwn] = useState(!o.shippingService);
  const [carrier, setCarrier] = useState('');
  const [code, setCode] = useState('');
  const send = useOrderAction(o, 'ship', 'Đã báo cho người mua là hàng được gửi', onClose);
  return (
    <Modal title="Gửi hàng" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate(own ? { carrier: carrier || undefined, trackingCode: code || undefined } : { platform: true }); }}>
        <p className="rounded-md bg-subtle p-3 text-body-s">Gửi đến <b>{o.shippingName}</b> · {o.shippingPhone}<br />{o.shippingAddress}</p>
        {o.shippingService && (
          <div role="radiogroup" aria-label="Cách gửi hàng" className="space-y-2">
            {([[false, `${PLATFORM_CARRIER} đến lấy hàng`, 'Có phiếu gửi để in, hai bên theo dõi được từng chặng'], [true, 'Tôi tự gửi', 'Nhập đơn vị vận chuyển và mã vận đơn']] as const).map(([v, title, hint]) => (
              <button key={title} type="button" role="radio" aria-checked={own === v} onClick={() => setOwn(v)} className={cn('flex w-full items-center gap-3 rounded-lg border p-3.5 text-left', own === v ? 'border-brand bg-brand-subtle' : 'border-line hover:border-line-strong')}>
                <Radio checked={own === v} /><span><span className="block text-label-m">{title}</span><span className="block text-body-s text-fg-2">{hint}</span></span>
              </button>
            ))}
          </div>
        )}
        {own && <Field label="Đơn vị vận chuyển"><Select value={carrier} onChange={(e) => setCarrier(e.target.value)}><option value="">Chọn đơn vị</option>{CARRIERS.map((c) => <option key={c}>{c}</option>)}</Select></Field>}
        {own && <Field label="Mã vận đơn" hint="Có mã vận đơn thì bạn dễ chứng minh đã gửi hàng khi có khiếu nại"><Input value={code} maxLength={40} onChange={(e) => setCode(e.target.value)} placeholder="VD: GHN123456789" /></Field>}
        <FormError error={send.error} />
        <Button block size="lg" type="submit" loading={send.isPending}>{own ? 'Đã gửi hàng' : 'Tạo vận đơn'}</Button>
      </form>
    </Modal>
  );
}

/** Bấm nhầm là tiền đã chuyển cho người bán, không lấy lại được nên phải hỏi lại */
export function ReceiveDialog({ o, onClose }: Props) {
  const disputed = o.status === 'disputed';
  const send = useOrderAction(o, disputed ? 'dispute/withdraw' : 'complete', 'Đơn hàng đã hoàn tất', onClose);
  return (
    <Modal title={disputed ? 'Rút khiếu nại?' : 'Bạn đã nhận đúng hàng?'} onClose={onClose}>
      <p className="text-fg-2">{o.paymentMethod === 'cod'
        ? 'Đơn sẽ hoàn tất. Chỉ xác nhận khi bạn đã kiểm tra hàng và trả tiền cho người bán.'
        : `${formatMoney(o.amount + o.shippingFee)} sẽ được chuyển cho ${o.counterpart.name} ngay. Sau bước này bạn không khiếu nại được nữa.`}</p>
      <FormError error={send.error} />
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button size="lg" variant="outline" onClick={onClose}>Để sau</Button>
        <Button size="lg" loading={send.isPending} onClick={() => send.mutate({})}>{disputed ? 'Rút khiếu nại' : 'Đã nhận đúng'}</Button>
      </div>
    </Modal>
  );
}

const CANCEL_REASONS = {
  buyer: ['Đổi ý, không mua nữa', 'Tìm được món khác phù hợp hơn', 'Người bán không phản hồi', 'Đặt nhầm thông tin'],
  seller: ['Hàng đã bán cho người khác', 'Hàng bị hỏng', 'Không liên lạc được người mua', 'Không gửi được tới địa chỉ này'],
  failed: ['Người mua không nhận hàng', 'Không liên lạc được người mua', 'Sai địa chỉ'],
};

export function CancelDialog({ o, onClose }: Props) {
  const failed = o.status === 'shipping';
  const reasons = CANCEL_REASONS[failed ? 'failed' : o.role];
  const [reason, setReason] = useState(reasons[0]!);
  const send = useOrderAction(o, 'cancel', 'Đã huỷ đơn hàng', onClose);
  const paid = o.status === 'paid' && o.paymentMethod !== 'cod';
  return (
    <Modal title={failed ? 'Giao không thành công' : 'Huỷ đơn hàng'} onClose={onClose}>
      <div className="space-y-4">
        <div role="radiogroup" className="space-y-1">
          {reasons.map((r) => <button key={r} type="button" role="radio" aria-checked={r === reason} onClick={() => setReason(r)} className="flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left hover:bg-subtle"><Radio checked={r === reason} />{r}</button>)}
        </div>
        <p className="rounded-md bg-subtle p-3 text-body-s text-fg-2">Tin đăng sẽ được mở bán lại.{paid && ` ${formatMoney(o.total)} được hoàn vào ví Sang Tay của người mua.`}</p>
        <FormError error={send.error} />
        <Button block size="lg" variant="danger" loading={send.isPending} onClick={() => send.mutate({ reason })}>{failed ? 'Xác nhận' : 'Huỷ đơn'}</Button>
      </div>
    </Modal>
  );
}

export function DisputeDialog({ o, onClose }: Props) {
  const [reason, setReason] = useState('');
  const [detail, setDetail] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const send = useOrderAction(o, 'dispute', 'Đã gửi khiếu nại, tiền tiếp tục được giữ', onClose);
  const upload = useMutation({
    mutationFn: (files: File[]) => {
      const form = new FormData();
      files.forEach((f) => form.append('files', f));
      return api<{ urls: string[] }>('/uploads', { form });
    },
    onSuccess: (r) => setImages((x) => [...x, ...r.urls].slice(0, 6)),
    onError: toastError,
  });
  return (
    <Modal title="Báo vấn đề với đơn hàng" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate({ reason, detail, images }); }}>
        <div className="flex flex-wrap gap-2">{DISPUTE_REASONS.map((r) => <Chip key={r.value} selected={reason === r.value} onClick={() => setReason(r.value)}>{r.label}</Chip>)}</div>
        <Field label="Mô tả vấn đề" error={detailOf(send.error, 'detail')}><Textarea rows={4} maxLength={1000} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Hàng khác mô tả ở điểm nào? Phát hiện khi nào?" /></Field>
        <div className="flex flex-wrap gap-2">
          {images.map((u) => (
            <span key={u} className="relative"><img src={img(u)!} alt="" className="size-16 rounded-md object-cover" /><button type="button" aria-label="Bỏ ảnh" onClick={() => setImages((x) => x.filter((i) => i !== u))} className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-[#141925] text-white"><X className="size-3" /></button></span>
          ))}
          {images.length < 6 && (
            <label className={cn('flex size-16 cursor-pointer items-center justify-center rounded-md border border-dashed border-line-strong text-fg-2 hover:border-brand', upload.isPending && 'pointer-events-none')}>
              {upload.isPending ? <Spinner className="size-5" /> : <Camera className="size-5" />}
              <input type="file" accept="image/*" multiple className="sr-only" aria-label="Thêm ảnh" onChange={(e) => { const f = [...(e.target.files ?? [])].slice(0, 6 - images.length); if (f.length) upload.mutate(f); e.target.value = ''; }} />
            </label>
          )}
        </div>
        <p className="text-body-s text-fg-2">Người bán có 3 ngày để trả lời. Nếu hai bên không thống nhất, Sang Tay sẽ xem xét và quyết định.</p>
        <FormError error={send.error} />
        <Button block size="lg" type="submit" disabled={!reason} loading={send.isPending}>Gửi khiếu nại</Button>
      </form>
    </Modal>
  );
}

export function DisputeReplyDialog({ o, onClose }: Props) {
  const [reply, setReply] = useState('');
  const accept = useOrderAction(o, 'dispute/reply', 'Đã hoàn tiền cho người mua', onClose);
  const reject = useOrderAction(o, 'dispute/reply', 'Đã gửi trả lời, Sang Tay sẽ xem xét', onClose);
  return (
    <Modal title="Trả lời khiếu nại" onClose={onClose}>
      <div className="space-y-4">
        <p className="whitespace-pre-line rounded-md bg-subtle p-3 text-body-s"><b>{DISPUTE_REASONS.find((r) => r.value === o.dispute?.reason)?.label}:</b> {o.dispute?.detail}</p>
        <Field label="Trả lời của bạn" error={detailOf(reject.error, 'reply')}><Textarea rows={3} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Giải thích nếu bạn không đồng ý hoàn tiền" /></Field>
        <FormError error={accept.error ?? reject.error} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Button size="lg" variant="outline" loading={reject.isPending} onClick={() => reject.mutate({ accept: false, reply })}>Không đồng ý</Button>
          <Button size="lg" loading={accept.isPending} onClick={() => accept.mutate({ accept: true, reply: reply || undefined })}>Hoàn {formatMoney(o.total)}</Button>
        </div>
      </div>
    </Modal>
  );
}
