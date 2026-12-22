import { House, MessageCircle, Plus, Store, User } from 'lucide-react';
import { NavLink } from 'react-router';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useUnread } from '@/lib/queries';

/** Thanh điều hướng dưới cùng trên màn nhỏ (component "Mobile / Bottom nav" trong Figma) */
export function MobileNav() {
  const { user } = useAuth();
  const unread = useUnread();
  const items = [
    { to: '/', label: 'Trang chủ', icon: House, end: true },
    { to: '/quan-ly-tin', label: 'Quản lý tin', icon: Store },
    { to: '/dang-tin', label: 'Đăng tin', icon: Plus, cta: true },
    { to: '/chat', label: 'Chat', icon: MessageCircle, badge: unread.data?.count },
    { to: user ? '/tai-khoan' : '/dang-nhap', label: 'Tài khoản', icon: User },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <div className="grid h-16 grid-cols-5">
        {items.map((i) => (
          <NavLink key={i.label} to={i.to} end={i.end} className={({ isActive }) => cn('relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium', isActive && !i.cta ? 'text-fg-brand' : 'text-fg-3')}>
            {i.cta ? (
              <span className="-mt-6 flex size-12 items-center justify-center rounded-full bg-brand text-white shadow-lg ring-4 ring-surface"><Plus className="size-6" /></span>
            ) : (
              <i.icon className="size-[22px]" />
            )}
            {i.label}
            {Boolean(i.badge) && <span className="absolute left-1/2 top-2 ml-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{i.badge}</span>}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
