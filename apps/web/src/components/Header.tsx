import { CATEGORIES } from '@sangtay/shared';
import {
  ChevronDown, Heart, LayoutGrid, LogOut, Menu, MessageCircle, Moon, Package, Plus, Search, ShieldCheck, Store, Sun, User,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useUnread } from '@/lib/queries';
import { useTheme } from '@/lib/theme';
import { CategoryIcon } from './CategoryIcon';
import { Logo } from './Logo';
import { Avatar, Button } from './ui';

function useClickOutside(onOut: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onOut(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [onOut]);
  return ref;
}

export function SearchBar({ compact }: { compact?: boolean }) {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [cat, setCat] = useState(params.get('category') ?? '');
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  useEffect(() => { setQ(params.get('q') ?? ''); setCat(params.get('category') ?? ''); }, [params]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const sp = new URLSearchParams();
    if (q.trim()) sp.set('q', q.trim());
    if (cat) sp.set('category', cat);
    nav(`/tim-kiem?${sp}`);
  };
  const catName = CATEGORIES.find((c) => c.slug === cat)?.name;

  return (
    <form onSubmit={submit} className="flex h-11 w-full items-center rounded-full border border-line bg-subtle/70 pl-1 pr-1 focus-within:border-focus focus-within:bg-surface">
      {!compact && (
        <div ref={ref} className="relative">
          <button type="button" onClick={() => setOpen((o) => !o)} className="flex h-9 items-center gap-1.5 rounded-full bg-surface px-3 text-label-s text-fg shadow-xs">
            <LayoutGrid className="size-4" />
            <span className="max-w-24 truncate">{catName ?? 'Danh mục'}</span>
            <ChevronDown className="size-3.5" />
          </button>
          {open && (
            <div className="absolute left-0 top-11 z-50 grid w-[440px] grid-cols-2 gap-1 rounded-lg border border-line bg-surface p-2 shadow-lg">
              <button type="button" onClick={() => { setCat(''); setOpen(false); }} className="flex items-center gap-2 rounded-md px-3 py-2 text-left hover:bg-subtle">
                <LayoutGrid className="size-4 text-fg-brand" /> Tất cả danh mục
              </button>
              {CATEGORIES.map((c) => (
                <button key={c.slug} type="button" onClick={() => { setCat(c.slug); setOpen(false); }} className={cn('flex items-center gap-2 rounded-md px-3 py-2 text-left hover:bg-subtle', cat === c.slug && 'bg-brand-subtle text-fg-brand')}>
                  <CategoryIcon name={c.icon} className="size-4 text-fg-brand" /> {c.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <Search className={cn('ml-3 size-4 shrink-0 text-fg-3', !compact && 'hidden')} />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Tìm iPhone, xe máy, phòng trọ…"
        aria-label="Từ khoá tìm kiếm"
        className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-fg-3"
      />
      <Button type="submit" size="sm" className="h-9 rounded-full px-4" icon={<Search className="size-4" />}>
        <span className={compact ? 'sr-only' : ''}>Tìm kiếm</span>
      </Button>
    </form>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  if (!user) return null;
  const items = [
    { to: '/quan-ly-tin', label: 'Quản lý tin', icon: Store },
    { to: '/don-hang', label: 'Đơn mua / bán', icon: Package },
    { to: '/tin-da-luu', label: 'Tin đã lưu', icon: Heart },
    { to: `/nguoi-ban/${user.id}`, label: 'Trang cá nhân', icon: User },
  ];
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-subtle">
        <Avatar name={user.name} src={user.avatarUrl} size="sm" />
        <span className="hidden max-w-28 truncate text-label-m xl:block">{user.name.split(' ').at(-1)}</span>
        <ChevronDown className="size-4 text-fg-3" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-lg border border-line bg-surface shadow-lg">
          <div className="flex items-center gap-3 border-b border-line p-4">
            <Avatar name={user.name} src={user.avatarUrl} />
            <div className="min-w-0">
              <p className="truncate text-label-m">{user.name}</p>
              <p className="text-caption text-fg-3">Ví Sang Tay: <b className="text-fg">{user.walletBalance.toLocaleString('vi-VN')} đ</b></p>
            </div>
          </div>
          <div className="p-1.5">
            {items.map((i) => (
              <Link key={i.to} to={i.to} className="flex items-center gap-3 rounded-md px-3 py-2.5 hover:bg-subtle">
                <i.icon className="size-4 text-fg-2" /> {i.label}
              </Link>
            ))}
            <button onClick={logout} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-danger-fg hover:bg-danger-subtle">
              <LogOut className="size-4" /> Đăng xuất
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function IconLink({ to, label, children, count }: { to: string; label: string; children: React.ReactNode; count?: number }) {
  return (
    <Link to={to} aria-label={label} title={label} className="relative flex size-10 items-center justify-center rounded-full text-fg-2 hover:bg-subtle hover:text-fg">
      {children}
      {Boolean(count) && <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-surface">{count! > 9 ? '9+' : count}</span>}
    </Link>
  );
}

export function Header() {
  const { user } = useAuth();
  const unread = useUnread();
  const { theme, toggle } = useTheme();
  const nav = useNavigate();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
      <div className="container-page flex h-16 items-center gap-3 lg:gap-5">
        <Logo size={34} />
        <div className="hidden flex-1 md:block"><SearchBar /></div>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <button onClick={toggle} aria-label="Đổi giao diện sáng/tối" className="flex size-10 items-center justify-center rounded-full text-fg-2 hover:bg-subtle">
            {theme === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </button>
          {user ? (
            <>
              <IconLink to="/chat" label="Tin nhắn" count={unread.data?.count}><MessageCircle className="size-5" /></IconLink>
              <span className="hidden md:block"><IconLink to="/tin-da-luu" label="Tin đã lưu"><Heart className="size-5" /></IconLink></span>
              <UserMenu />
            </>
          ) : (
            <Link to="/dang-nhap" className="flex h-10 items-center gap-2 rounded-full px-3 text-label-m hover:bg-subtle"><User className="size-5" /> <span className="hidden sm:inline">Đăng nhập</span></Link>
          )}
          <Button className="ml-1 hidden md:inline-flex" icon={<Plus className="size-4" />} onClick={() => nav('/dang-tin')}>Đăng tin</Button>
        </div>
      </div>
      <div className="container-page pb-3 md:hidden"><SearchBar compact /></div>
      <nav className="hidden border-t border-line lg:block">
        <div className="container-page flex h-11 items-center gap-6 text-body-s text-fg-2">
          <Link to="/tim-kiem" className="flex items-center gap-1.5 font-semibold text-fg"><Menu className="size-4" /> Tất cả danh mục</Link>
          <div className="flex flex-1 gap-5 overflow-x-auto scrollbar-none">
            {CATEGORIES.slice(0, 9).map((c) => (
              <NavLink key={c.slug} to={`/tim-kiem?category=${c.slug}`} className="shrink-0 hover:text-fg-brand">{c.name}</NavLink>
            ))}
          </div>
          <Link to="/an-toan" className="flex shrink-0 items-center gap-1.5 text-success-fg"><ShieldCheck className="size-4" /> Mua bán an toàn</Link>
        </div>
      </nav>
    </header>
  );
}

export function CategoryStrip() {
  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-none">
      {CATEGORIES.map((c) => (
        <Link key={c.slug} to={`/tim-kiem?category=${c.slug}`} className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-label-s">
          <CategoryIcon name={c.icon} className="size-4 text-fg-brand" /> {c.name}
        </Link>
      ))}
    </div>
  );
}
