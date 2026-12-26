import { formatPrice, TEST_OTP, type Order } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, CreditCard, FlaskConical, Lock, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { LoadError } from '@/components/LoadError';
import { Button, Card, Field, Input, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useFeatures } from '@/lib/meta';
import { usesTestGateway } from '@/lib/payment';
import { useOrder } from '@/lib/queries';
import { useTitle } from '@/lib/title';

function useCountdown(until: string | null) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = until ? Math.max(0, Math.floor((new Date(until).getTime() - now) / 1000)) : 0;
  return { expired: s === 0, text: `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` };
}

const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between gap-4 py-2.5"><dt className="text-fg-2">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>;

export default function PaymentGateway() {
  const { id } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const features = useFeatures();
  const { data: o, error, refetch } = useOrder(id);
  const [step, setStep] = useState<'card' | 'otp'>('card');
  const [otp, setOtp] = useState('');
  const clock = useCountdown(o?.deadlineAt ?? null);
  useTitle('Cổng thanh toán');
  const pay = useMutation({
    // Ngân hàng cần vài giây để đối soát, giữ nhịp đó để màn chờ không nháy qua
    mutationFn: async () => {
      const [r] = await Promise.all([api<Order>(`/orders/${id}/pay`, { body: { otp } }), new Promise((done) => setTimeout(done, 1600))]);
      return r;
    },
    onSuccess: () => { nav(`/dat-hang-thanh-cong/${id}`, { replace: true }); void qc.invalidateQueries(); },
  });

  if (error && !o) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!o) return <div className="flex justify-center py-24"><Spinner /></div>;
  if (o.role !== 'buyer' || (o.status !== 'pending_payment' && !pay.isPending && !pay.isSuccess) || !usesTestGateway(o, features)) return <Navigate to={`/don-hang/${o.id}`} replace />;
  const bank = o.paymentMethod === 'bank';
  const problem = pay.error && <p className="text-body-s text-danger-fg" role="alert">{(pay.error as Error).message}</p>;

  return (
    <div className="container-page max-w-4xl py-6 sm:py-10">
      <p className="mb-4 flex items-center gap-2 rounded-md bg-warning-subtle px-4 py-3 text-body-s text-warning-fg"><FlaskConical className="size-4 shrink-0" />Cổng thử nghiệm: dùng thẻ mẫu, không trừ tiền thật. Đừng nhập thông tin thẻ của bạn.</p>
      <div className="grid items-start gap-5 md:grid-cols-[320px_1fr]">
        <Card className="p-5 text-sm">
          <p className="text-body-s text-fg-2">Số tiền thanh toán</p>
          <p className="mt-1 text-price-l text-price">{formatPrice(o.total)}</p>
          <dl className="mt-4 divide-y divide-line border-t border-line">
            <Row k="Đơn vị nhận" v="Sang Tay" />
            <Row k="Mã đơn hàng" v={o.code} />
            <Row k="Nội dung" v={o.listing.title} />
          </dl>
          <p className="mt-3 flex items-center justify-between rounded-md bg-subtle px-3 py-2.5"><span className="text-fg-2">Hết hạn sau</span><b className="tabular-nums" role="timer">{clock.text}</b></p>
          <button type="button" className="mt-4 flex items-center gap-1 text-label-m text-fg-2 hover:text-fg" onClick={() => nav(`/don-hang/${o.id}`)}><ChevronLeft className="size-4" />Để sau, về trang đơn hàng</button>
        </Card>

        <Card className="p-5 sm:p-7">
          {pay.isPending || pay.isSuccess ? (
            <div className="flex flex-col items-center gap-4 py-16 text-center" role="status">
              <Spinner className="size-10" />
              <p className="text-h3">{bank ? 'Đang đối soát giao dịch' : 'Đang xử lý thanh toán'}</p>
              <p className="text-fg-2">Vui lòng không đóng trang này.</p>
            </div>
          ) : clock.expired ? (
            <div className="py-12 text-center"><p className="text-h3">Phiên thanh toán đã hết hạn</p><p className="mt-2 text-fg-2">Đơn sẽ tự huỷ và món đồ được mở bán lại.</p></div>
          ) : bank ? (
            <div className="space-y-5">
              <h1 className="text-h2">Quét mã để chuyển khoản</h1>
              <div className="grid items-center gap-6 sm:grid-cols-[200px_1fr]">
                <div className="mx-auto rounded-lg border border-line bg-white p-3"><QRCodeSVG value={`SANGTAY-TEST|${o.code}|${o.total}`} size={174} /></div>
                <dl className="divide-y divide-line text-sm">
                  <Row k="Ngân hàng" v="Ngân hàng thử nghiệm" />
                  <Row k="Số tài khoản" v="0000 0000 0000" />
                  <Row k="Chủ tài khoản" v="SANG TAY" />
                  <Row k="Số tiền" v={formatPrice(o.total)} />
                  <Row k="Nội dung" v={o.code} />
                </dl>
              </div>
              {problem}
              <Button block size="lg" onClick={() => pay.mutate()}>Tôi đã chuyển khoản</Button>
            </div>
          ) : step === 'card' ? (
            <div className="space-y-5">
              <h1 className="flex items-center gap-2.5 text-h2"><CreditCard className="size-6 text-fg-brand" />Thẻ ATM nội địa</h1>
              <div className="rounded-xl bg-[#141925] p-5 text-white">
                <p className="flex justify-between text-sm opacity-80"><span>Ngân hàng thử nghiệm</span><span>Thẻ mẫu</span></p>
                <p className="mt-8 text-xl font-semibold tabular-nums tracking-widest">9704 0000 0000 0018</p>
                <p className="mt-4 flex justify-between text-sm"><span>NGUYEN VAN A</span><span>Phát hành 03/07</span></p>
              </div>
              <Button block size="lg" onClick={() => setStep('otp')}>Tiếp tục</Button>
            </div>
          ) : (
            <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); pay.mutate(); }}>
              <div><h1 className="text-h2">Xác thực giao dịch</h1><p className="mt-2 text-fg-2">Nhập mã OTP để thanh toán {formatPrice(o.total)} từ thẻ •••• 0018.</p></div>
              <Field label="Mã OTP" hint={`Mã thử nghiệm: ${TEST_OTP}`}>
                <Input autoFocus inputMode="numeric" autoComplete="off" maxLength={6} value={otp} onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '')); pay.reset(); }} placeholder="6 chữ số" className="tracking-[0.4em]" />
              </Field>
              {problem}
              <div className="grid grid-cols-[auto_1fr] gap-3">
                <Button type="button" size="lg" variant="outline" onClick={() => setStep('card')}>Quay lại</Button>
                <Button size="lg" type="submit" icon={<Lock className="size-4" />} disabled={otp.length !== 6}>Thanh toán</Button>
              </div>
            </form>
          )}
          <p className="mt-6 flex items-center gap-2 border-t border-line pt-4 text-caption text-fg-3"><ShieldCheck className="size-4 shrink-0" />Sang Tay giữ tiền đến khi bạn xác nhận đã nhận hàng.</p>
        </Card>
      </div>
    </div>
  );
}
