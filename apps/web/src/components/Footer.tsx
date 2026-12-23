import { Smartphone } from 'lucide-react';
import { Link } from 'react-router';
import { Logo } from './Logo';

const cols = [
  { title: 'Hỗ trợ khách hàng', links: [['Trung tâm trợ giúp', '/tro-giup'], ['An toàn mua bán', '/an-toan'], ['Quy định cần biết', '/quy-che'], ['Liên hệ hỗ trợ', '/tro-giup#lien-he']] },
  { title: 'Về Sang Tay', links: [['Giới thiệu', '/gioi-thieu'], ['Quy chế hoạt động', '/quy-che'], ['Chính sách bảo mật', '/bao-mat']] },
  { title: 'Dành cho người bán', links: [['Đăng tin miễn phí', '/dang-tin'], ['Đẩy tin & quản lý tin', '/quan-ly-tin'], ['Người mua đang cần gì', '/can-mua'], ['Đánh giá của tôi', '/danh-gia'], ['Kinh nghiệm bán nhanh', '/tro-giup#ban-nhanh']] },
] as const;

export function Footer() {
  return (
    <footer className="mt-16 bg-[#141925] text-[#b9c0ce]">
      <div className="container-page grid grid-cols-2 gap-10 py-14 md:grid-cols-[1.5fr_repeat(3,1fr)_auto]">
        <div className="col-span-2 space-y-4 md:col-span-1">
          <Logo dark size={40} />
          <p className="max-w-[300px] text-body-s">Chợ đồ cũ của người Việt. Mua bán nhanh, an toàn, gần bạn.</p>
          <div className="flex gap-2.5" aria-hidden>
            {['f', 'in', 'yt', 'tt'].map((s) => <span key={s} className="flex size-9 items-center justify-center rounded-full bg-white/10 text-label-s text-white">{s}</span>)}
          </div>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <p className="mb-4 text-label-m text-white">{c.title}</p>
            <ul className="space-y-3 text-body-s">
              {c.links.map(([l, to]) => <li key={l}><Link to={to} className="hover:text-white">{l}</Link></li>)}
            </ul>
          </div>
        ))}
        <div>
          <p className="mb-3 text-label-m text-white">Tải ứng dụng Sang Tay</p>
          <div className="flex flex-col items-start gap-3">
            {['App Store', 'Google Play'].map((s) => (
              <span key={s} className="inline-flex items-center gap-2.5 rounded-md border border-white/20 px-4 py-2 text-white">
                <Smartphone className="size-5" />
                <span className="leading-tight"><span className="block text-caption text-[#8a94a8]">Sắp có trên</span><span className="text-label-m">{s}</span></span>
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="container-page">
        <div className="flex flex-col gap-2 border-t border-white/10 py-8 text-caption sm:flex-row sm:justify-between">
          <span>© {new Date().getFullYear()} Sang Tay — dự án demo, không phải sàn thương mại điện tử thật.</span>
          <span><Link to="/quy-che" className="hover:text-white">Điều khoản sử dụng</Link> · <Link to="/bao-mat" className="hover:text-white">Chính sách bảo mật</Link></span>
        </div>
      </div>
    </footer>
  );
}
