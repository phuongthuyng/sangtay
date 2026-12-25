import { AlertTriangle, BadgeCheck, CreditCard, Eye, Handshake, MapPin, MessageCircle, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Card } from '@/components/ui';
import { useTitle } from '@/lib/title';

function Page({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  useTitle(title);
  return (
    <div className="container-page max-w-3xl py-10">
      <h1 className="text-display-l">{title}</h1>
      <p className="mt-2 text-body-l text-fg-2">{sub}</p>
      <div className="mt-8 space-y-4">{children}</div>
    </div>
  );
}

export function Safety() {
  const tips = [
    { icon: Eye, t: 'Xem hàng trước khi trả tiền', d: 'Không chuyển khoản đặt cọc khi chưa xem hàng. Với hàng giao xa, dùng “Mua qua Sang Tay” để được giữ tiền.' },
    { icon: MapPin, t: 'Hẹn gặp nơi công cộng', d: 'Chọn quán cà phê, trung tâm thương mại, ban ngày. Đi cùng bạn bè nếu giao dịch giá trị lớn.' },
    { icon: BadgeCheck, t: 'Kiểm tra kỹ sản phẩm', d: 'Điện thoại: kiểm tra IMEI, iCloud/Google account. Xe: đối chiếu số khung, số máy với cà vẹt.' },
    { icon: MessageCircle, t: 'Trao đổi qua chat Sang Tay', d: 'Lịch sử chat là bằng chứng khi có tranh chấp. Cẩn thận khi được yêu cầu chuyển sang ứng dụng khác.' },
    { icon: CreditCard, t: 'Không cung cấp mã OTP', d: 'Sang Tay không bao giờ yêu cầu mã OTP, mật khẩu ngân hàng hay đường link thanh toán lạ.' },
    { icon: AlertTriangle, t: 'Báo cáo tin đáng ngờ', d: 'Giá rẻ bất thường, người bán hối thúc chuyển tiền — hãy bấm “Báo cáo tin” để chúng tôi xử lý.' },
  ];
  return (
    <Page title="Mua bán an toàn" sub="6 nguyên tắc vàng giúp bạn giao dịch đồ cũ yên tâm trên Sang Tay.">
      <div className="grid gap-4 sm:grid-cols-2">
        {tips.map((x) => (
          <Card key={x.t} className="p-5"><x.icon className="mb-3 size-6 text-fg-brand" /><p className="text-h4">{x.t}</p><p className="mt-1 text-body-s text-fg-2">{x.d}</p></Card>
        ))}
      </div>
      <Card className="flex gap-4 bg-success-subtle p-6"><ShieldCheck className="size-8 shrink-0 text-success" /><div><p className="text-h4">Thanh toán đảm bảo</p><p className="text-body-s text-fg-2">Khi mua qua Sang Tay, tiền của bạn được giữ lại và chỉ chuyển cho người bán khi bạn bấm “Đã nhận hàng”. Nếu hàng không đúng mô tả, bạn được hoàn tiền.</p></div></Card>
    </Page>
  );
}

export function Help() {
  const faq = [
    ['Đăng tin có mất phí không?', 'Hoàn toàn miễn phí. Tin hiển thị 60 ngày, có thể gia hạn hoặc “Đẩy tin lên đầu” trong mục Quản lý tin.'],
    ['Làm sao để bán nhanh hơn?', 'Chụp ít nhất 3 ảnh rõ nét, tiêu đề có hãng & model, mô tả trung thực, giá hợp lý và trả lời chat nhanh.'],
    ['“Mua qua Sang Tay” hoạt động thế nào?', 'Người mua thanh toán qua VNPay, chuyển khoản VietQR hoặc COD. Người bán gửi hàng, người mua xác nhận đã nhận thì tiền mới về ví người bán.'],
    ['Tôi bị lừa đảo thì phải làm gì?', 'Báo cáo tin, chụp lại lịch sử chat và liên hệ hotro@sangtay.vn. Với đơn qua Sang Tay, bấm “Báo vấn đề” trong đơn hàng trước khi xác nhận đã nhận hàng, tiền sẽ tiếp tục được giữ.'],
  ];
  return (
    <Page title="Trung tâm trợ giúp" sub="Câu hỏi thường gặp khi mua bán trên Sang Tay.">
      {faq.map(([q, a]) => <Card key={q} className="p-5"><p className="text-h4">{q}</p><p className="mt-1 text-fg-2">{a}</p></Card>)}
      <Card id="lien-he" className="p-5"><p className="text-h4">Liên hệ hỗ trợ</p><p className="mt-1 text-fg-2">Email: hotro@sangtay.vn · Thời gian: 8:00 – 22:00 mỗi ngày (thông tin minh hoạ cho bản demo).</p></Card>
    </Page>
  );
}

export function About() {
  return (
    <Page title="Về Sang Tay" sub="“Đồ sang tay” — món đồ cũ được trao sang chủ mới.">
      <Card className="space-y-3 p-6 text-body-l text-fg-2">
        <p>Sang Tay là dự án chợ đồ cũ dành cho người Việt: đăng tin miễn phí, chat realtime, thanh toán đảm bảo và giao hàng toàn quốc.</p>
        <p>Dự án gồm website (React) và API (Node.js, PostgreSQL) trong cùng một monorepo.</p>
        <p className="flex items-center gap-2"><Handshake className="size-5 text-fg-brand" />Đây là bản demo phục vụ học tập/portfolio — dữ liệu và giao dịch đều là mô phỏng.</p>
      </Card>
    </Page>
  );
}

export function Rules() {
  return (
    <Page title="Quy chế hoạt động" sub="Tóm tắt các quy định khi sử dụng Sang Tay (bản demo).">
      {['Không đăng hàng cấm, hàng giả, hàng không rõ nguồn gốc.', 'Mỗi tin đăng chỉ bán một sản phẩm; ảnh phải là ảnh thật của sản phẩm.', 'Giá đăng phải là giá bán thật, không đăng giá ảo để câu khách.', 'Tôn trọng người mua/bán; không spam tin nhắn.', 'Sang Tay có quyền ẩn tin vi phạm và khoá tài khoản tái phạm.'].map((r, i) => (
        <Card key={r} className="flex gap-3 p-4"><span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-label-s text-fg-brand">{i + 1}</span><p>{r}</p></Card>
      ))}
    </Page>
  );
}

export function Privacy() {
  return (
    <Page title="Chính sách bảo mật" sub="Cách Sang Tay thu thập và bảo vệ dữ liệu của bạn (bản demo).">
      <Card className="space-y-3 p-6 text-fg-2">
        <p>Chúng tôi lưu số điện thoại, tên, khu vực để vận hành tài khoản; mật khẩu được băm bằng bcrypt.</p>
        <p>Số điện thoại được che trên tin đăng; người mua liên hệ qua chat trong ứng dụng.</p>
        <p>Bạn tự xoá tài khoản được trong <Link to="/tai-khoan" className="text-link">Cài đặt tài khoản</Link>. Hồ sơ và tin đăng bị gỡ ngay; đơn hàng, đánh giá và tin nhắn được giữ lại cho người đã giao dịch với bạn.</p>
      </Card>
    </Page>
  );
}

export function NotFound() {
  return (
    <div className="container-page flex flex-col items-center py-24 text-center">
      <p className="text-[96px] font-extrabold leading-none text-brand">404</p>
      <p className="mt-2 text-h2">Trang này đã được “sang tay” mất rồi</p>
      <p className="mt-1 text-fg-2">Đường dẫn không tồn tại hoặc đã bị xoá.</p>
      <Link to="/" className="mt-6 rounded-md bg-brand px-5 py-3 text-label-m text-white">Về trang chủ</Link>
    </div>
  );
}
