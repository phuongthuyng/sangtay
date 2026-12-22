import { Smartphone } from 'lucide-react';
import { Link } from 'react-router';
import { Logo } from './Logo';

const cols = [
  { title: 'Hỗ trợ khách hàng', links: [['Trung tâm trợ giúp', '/tro-giup'], ['An toàn mua bán', '/an-toan'], ['Quy chế hoạt động', '/quy-che'], ['Liên hệ hỗ trợ', '/tro-giup#lien-he']] },
  { title: 'Về Sang Tay', links: [['Giới thiệu', '/gioi-thieu'], ['Chính sách bảo mật', '/bao-mat'], ['Điều khoản sử dụng', '/quy-che']] },
  { title: 'Dành cho người bán', links: [['Đăng tin miễn phí', '/dang-tin'], ['Quản lý tin', '/quan-ly-tin'], ['Kinh nghiệm bán nhanh', '/tro-giup#ban-nhanh']] },
] as const;

export function Footer() {
  return (
    <footer className="mt-16 bg-[#141925] text-[#b9c0ce]">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_repeat(3,1fr)_1fr]">
        <div className="space-y-4">
          <Logo dark size={34} />
          <p className="max-w-xs text-body-s">Chợ đồ cũ của người Việt. Mua bán nhanh, gần, an toàn — đồ cũ còn tốt, sang tay người cần.</p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <p className="mb-3 text-label-m text-white">{c.title}</p>
            <ul className="space-y-2 text-body-s">
              {c.links.map(([l, to]) => <li key={l}><Link to={to} className="hover:text-white">{l}</Link></li>)}
            </ul>
          </div>
        ))}
        <div>
          <p className="mb-3 text-label-m text-white">Tải ứng dụng Sang Tay</p>
          <div className="flex flex-col gap-2">
            {['App Store', 'Google Play'].map((s) => (
              <span key={s} className="inline-flex w-40 items-center gap-2 rounded-md border border-white/20 px-3 py-2 text-white">
                <Smartphone className="size-5" />
                <span className="leading-tight"><span className="block text-[10px] text-[#8a94a8]">Sắp có trên</span><span className="text-label-s">{s}</span></span>
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-5 text-caption sm:flex-row sm:justify-between">
          <span>© {new Date().getFullYear()} Sang Tay — dự án demo, không phải sàn thương mại điện tử thật.</span>
          <span>Made with ♥ in Việt Nam</span>
        </div>
      </div>
    </footer>
  );
}
