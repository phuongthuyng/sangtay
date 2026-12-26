import { CATEGORIES, formatPrice } from '@sangtay/shared';
import {
  Bell, ChevronDown, Clock, Heart, LayoutGrid, LogOut, Menu, MessageCircle, Moon, Package, PackageSearch, Plus, Search, Settings, ShieldCheck, Star, Store, Sun, User, Wallet,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { recentSearches } from '@/lib/local';
import { useNotifications, useSuggest, useUnread, useUnreadNotifications } from '@/lib/queries';
import { useDebounced } from '@/lib/useDebounced';
import { useTheme } from '@/lib/theme';
import { CategoryIcon } from './CategoryIcon';
import { Logo } from './Logo';
import { NotificationItem, useMarkAllRead } from './NotificationItem';
import { listingHref } from './ProductCard';
import { Avatar, Button, Spinner } from './ui';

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
  const [catOpen, setCatOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const ref = useClickOutside(() => { setCatOpen(false); setFocused(false); });
  useEffect(() => { setQ(params.get('q') ?? ''); setCat(params.get('category') ?? ''); }, [params]);

  const term = q.trim();
  const suggest = useSuggest(useDebounced(term, 200));
  const recent = recentSearches.use();
  const suggestions = term.length >= 2 ? suggest.data ?? [] : [];
  const showRecent = term.length < 2 && recent.length > 0;

  const go = (text: string) => {
    const sp = new URLSearchParams();
    if (text) { sp.set('q', text); recentSearches.add(text); }
    if (cat) sp.set('category', cat);
    setFocused(false);
    nav(`/tim-kiem?${sp}`);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); go(term); };
  const catName = CATEGORIES.find((c) => c.slug === cat)?.name;

  return (
    <div ref={ref} className="relative">
      <form onSubmit={submit} className="flex h-12 w-full items-center rounded-full border border-line-strong bg-surface px-1.5 focus-within:border-brand">
        {!compact && (
          <button type="button" aria-expanded={catOpen} onClick={() => { setCatOpen((o) => !o); setFocused(false); }} className="hidden h-9 shrink-0 items-center gap-1.5 rounded-full bg-muted/70 px-3.5 text-label-m text-fg lg:flex">
            <LayoutGrid className="size-4" />
            <span className="max-w-28 truncate">{catName ?? 'Danh mục'}</span>
            <ChevronDown className="size-4" />
          </button>
        )}
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setFocused(true); }}
          onFocus={() => { setFocused(true); setCatOpen(false); }}
          onKeyDown={(e) => { if (e.key === 'Escape') setFocused(false); }}
          placeholder="Tìm iPhone, xe máy, phòng trọ…"
          aria-label="Từ khoá tìm kiếm"
          autoComplete="off"
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-fg-3"
        />
        <Button type="submit" className="h-9! rounded-full! px-5" icon={<Search className="size-4" />}>
          <span className={compact ? 'sr-only' : 'max-lg:sr-only'}>Tìm kiếm</span>
        </Button>
      </form>
      {catOpen && (
        <div className="absolute left-0 top-14 z-50 grid w-[460px] grid-cols-2 gap-1 rounded-lg border border-line bg-surface p-2 shadow-lg">
          <button type="button" onClick={() => { setCat(''); setCatOpen(false); }} className="flex items-center gap-2.5 rounded-md px-3 py-2 text-left hover:bg-subtle">
            <LayoutGrid className="size-4 text-fg-brand" /> Tất cả danh mục
          </button>
          {CATEGORIES.map((c) => (
            <button key={c.slug} type="button" onClick={() => { setCat(c.slug); setCatOpen(false); }} className={cn('flex items-center gap-2.5 rounded-md px-3 py-2 text-left hover:bg-subtle', cat === c.slug && 'bg-brand-subtle text-fg-brand')}>
              <CategoryIcon name={c.icon} className="size-4 text-fg-brand" /> {c.name}
            </button>
          ))}
        </div>
      )}
      {focused && (showRecent || suggestions.length > 0) && (
        <div className="absolute inset-x-0 top-14 z-50 overflow-hidden rounded-lg border border-line bg-surface p-2 shadow-lg">
          {showRecent ? (
            <>
              <div className="flex items-center justify-between px-3 py-1.5">
                <span className="text-label-s text-fg-3">Tìm kiếm gần đây</span>
                <button type="button" onClick={() => recentSearches.clear()} className="text-label-s text-fg-brand">Xoá</button>
              </div>
              {recent.map((r) => (
                <button key={r} type="button" onClick={() => { setQ(r); go(r); }} className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-subtle">
                  <Clock className="size-4 shrink-0 text-fg-3" /> <span className="truncate">{r}</span>
                </button>
              ))}
            </>
          ) : (
            <>
              {suggestions.map((s) => (
                <Link key={s.id} to={listingHref(s)} onClick={() => setFocused(false)} className="flex items-center gap-3 rounded-md px-3 py-2 hover:bg-subtle">
                  <Search className="size-4 shrink-0 text-fg-3" />
                  <span className="min-w-0 flex-1 truncate">{s.title}</span>
                  <span className="shrink-0 text-label-s text-price">{formatPrice(s.price)}</span>
                </Link>
              ))}
              <button type="button" onClick={() => go(term)} className="w-full rounded-md px-3 py-2 text-left text-label-m text-fg-brand hover:bg-subtle">Xem tất cả kết quả cho “{term}”</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const unread = useUnreadNotifications();
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  return (
    <div ref={ref} className="relative">
      <span className="md:hidden"><IconLink to="/thong-bao" label="Thông báo" count={unread.data?.count}><Bell className="size-[22px]" /></IconLink></span>
      <button type="button" aria-label="Thông báo" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={cn(iconButton, 'hidden md:flex')}>
        <Bell className="size-[22px]" />
        <CountBadge count={unread.data?.count} />
      </button>
      {open && <NotificationPanel unread={unread.data?.count ?? 0} />}
    </div>
  );
}

function NotificationPanel({ unread }: { unread: number }) {
  const list = useNotifications();
  const markAll = useMarkAllRead();
  return (
    <div className="absolute right-0 top-12 z-50 w-96 overflow-hidden rounded-lg border border-line bg-surface shadow-lg">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <p className="text-label-l">Thông báo</p>
        {unread > 0 && <button type="button" onClick={() => markAll.mutate()} className="text-label-s text-fg-brand">Đánh dấu đã đọc</button>}
      </div>
      <div className="max-h-96 overflow-y-auto">
        {list.isLoading ? <div className="flex justify-center py-10"><Spinner /></div> : !list.data?.length ? (
          <p className="px-4 py-10 text-center text-body-s text-fg-3">Chưa có thông báo nào.</p>
        ) : list.data.slice(0, 6).map((n) => <NotificationItem key={n.id} n={n} />)}
      </div>
      <Link to="/thong-bao" className="block border-t border-line py-3 text-center text-label-m text-fg-brand hover:bg-subtle">Xem tất cả</Link>
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const { theme, toggle } = useTheme();
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  if (!user) return null;
  const items = [
    { to: '/quan-ly-tin', label: 'Quản lý tin đăng', icon: Store },
    { to: '/don-hang', label: 'Đơn mua / bán', icon: Package },
    { to: '/vi', label: 'Ví Sang Tay', icon: Wallet },
    { to: '/tin-da-luu', label: 'Đã lưu', icon: Heart },
    { to: '/danh-gia', label: 'Đánh giá của tôi', icon: Star },
    { to: `/nguoi-ban/${user.id}`, label: 'Trang cá nhân', icon: User },
    { to: '/tai-khoan', label: 'Cài đặt tài khoản', icon: Settings },
    ...(user.role === 'admin' ? [{ to: '/quan-tri', label: 'Quản trị', icon: ShieldCheck }] : []),
  ];
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label="Menu tài khoản" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full p-1 lg:pr-2 hover:bg-subtle">
        <Avatar name={user.name} src={user.avatarUrl} size="sm" />
        <span className="hidden max-w-28 truncate text-label-m lg:block">{user.name.split(' ').at(-1)}</span>
        <ChevronDown className="hidden size-4 text-fg-2 lg:block" />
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
            <button onClick={toggle} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 hover:bg-subtle">
              {theme === 'dark' ? <Sun className="size-4 text-fg-2" /> : <Moon className="size-4 text-fg-2" />} {theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
            </button>
            <button onClick={logout} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-danger-fg hover:bg-danger-subtle">
              <LogOut className="size-4" /> Đăng xuất
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const iconButton = 'relative flex size-10 items-center justify-center rounded-full text-fg hover:bg-subtle';

function CountBadge({ count }: { count?: number }) {
  if (!count) return null;
  return <span className="absolute right-0 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-surface">{count > 9 ? '9+' : count}</span>;
}

function IconLink({ to, label, children, count, className }: { to: string; label: string; children: React.ReactNode; count?: number; className?: string }) {
  return (
    <Link to={to} aria-label={label} title={label} className={cn(iconButton, className)}>
      {children}
      <CountBadge count={count} />
    </Link>
  );
}

export function Header() {
  const { user } = useAuth();
  const unread = useUnread();
  const { theme, toggle } = useTheme();
  const nav = useNavigate();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <div className="container-page flex h-16 items-center gap-4 md:h-[76px] lg:gap-6">
        <Logo size={38} />
        <div className="hidden min-w-0 max-w-[620px] flex-1 md:block"><SearchBar /></div>
        <div className="ml-auto flex items-center gap-0.5 lg:gap-1">
          {user ? (
            <>
              <NotificationBell />
              <IconLink to="/chat" label="Tin nhắn" count={unread.data?.count} className="hidden md:flex"><MessageCircle className="size-[22px]" /></IconLink>
              <IconLink to="/tin-da-luu" label="Tin đã lưu"><Heart className="size-[22px]" /></IconLink>
              <UserMenu />
            </>
          ) : (
            <>
              <button onClick={toggle} aria-label="Đổi giao diện sáng/tối" className={iconButton}>
                {theme === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
              </button>
              <Link to="/dang-nhap" className="flex h-10 items-center gap-2 rounded-full px-3 text-label-m hover:bg-subtle"><User className="size-5" /> <span className="hidden sm:inline">Đăng nhập</span></Link>
            </>
          )}
          <div className="ml-2 hidden md:block"><Button className="h-11 px-5" icon={<Plus className="size-4" />} onClick={() => nav('/dang-tin')}>Đăng tin</Button></div>
        </div>
      </div>
      <div className="container-page pb-3 md:hidden"><SearchBar compact /></div>
      <nav className="hidden border-t border-line lg:block">
        <div className="container-page flex h-11 items-center gap-7 text-body-s text-fg-2">
          <Link to="/tim-kiem" className="flex shrink-0 items-center gap-2 font-semibold text-fg"><Menu className="size-4" /> Tất cả danh mục</Link>
          <div className="flex flex-1 gap-7 overflow-x-auto scrollbar-none">
            {CATEGORIES.slice(0, 7).map((c) => (
              <Link key={c.slug} to={`/tim-kiem?category=${c.slug}`} className="shrink-0 hover:text-fg-brand">{c.name}</Link>
            ))}
          </div>
          <Link to="/can-mua" className="flex shrink-0 items-center gap-1.5 font-semibold text-fg-brand"><PackageSearch className="size-4" /> Cần mua</Link>
          <Link to="/an-toan" className="flex shrink-0 items-center gap-1.5 text-success-fg"><ShieldCheck className="size-4" /> Mua bán an toàn</Link>
        </div>
      </nav>
    </header>
  );
}
