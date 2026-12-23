import { Link } from 'react-router';
import { cn } from '@/lib/cn';

/** Logo Sang Tay: ô vuông cam chữ "s" + lỗ thẻ giá vàng; wordmark "sang" cam + "tay" mực */
export function LogoMark({ size = 36, className, inverted }: { size?: number; className?: string; inverted?: boolean }) {
  return (
    <span className={cn('relative inline-flex shrink-0 items-center justify-center rounded-[28%] font-extrabold', inverted ? 'bg-white text-brand' : 'bg-brand text-white', className)} style={{ width: size, height: size, fontSize: size * 0.72, lineHeight: 1 }}>
      <span style={{ marginTop: -size * 0.08 }}>s</span>
      <span className="absolute rounded-full bg-accent" style={{ width: size * 0.22, height: size * 0.22, top: size * 0.14, right: size * 0.14 }} />
    </span>
  );
}

/** `dark`: đặt trên nền tối, chữ trắng; `inverted`: đặt trên nền cam, ô vuông trắng */
export function Logo({ dark, inverted, size = 36, to = '/' }: { dark?: boolean; inverted?: boolean; size?: number; to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2" aria-label="Sang Tay — Trang chủ">
      <LogoMark size={size} inverted={inverted} />
      <span className="font-extrabold tracking-[-0.03em]" style={{ fontSize: size * 0.78 }}>
        <span className={dark || inverted ? 'text-white' : 'text-brand'}>sang</span>
        <span className={dark || inverted ? 'text-white' : 'text-fg'}>tay</span>
      </span>
    </Link>
  );
}
