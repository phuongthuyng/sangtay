import { Link } from 'react-router';
import { cn } from '@/lib/cn';

/** Logo Sang Tay: ô vuông cam chữ "s" + lỗ thẻ giá vàng; wordmark "sang" cam + "tay" mực */
export function LogoMark({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <span className={cn('relative inline-flex shrink-0 items-center justify-center rounded-[28%] bg-brand font-extrabold text-white', className)} style={{ width: size, height: size, fontSize: size * 0.72, lineHeight: 1 }}>
      <span style={{ marginTop: -size * 0.08 }}>s</span>
      <span className="absolute rounded-full bg-accent" style={{ width: size * 0.22, height: size * 0.22, top: size * 0.14, right: size * 0.14 }} />
    </span>
  );
}

export function Logo({ dark, size = 36, to = '/' }: { dark?: boolean; size?: number; to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2" aria-label="Sang Tay — Trang chủ">
      <LogoMark size={size} />
      <span className="font-extrabold tracking-[-0.03em]" style={{ fontSize: size * 0.78 }}>
        <span className="text-brand">sang</span>
        <span className={dark ? 'text-white' : 'text-fg'}>tay</span>
      </span>
    </Link>
  );
}
