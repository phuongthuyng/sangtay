import { formatMoney } from '@sangtay/shared';
import { Bell, ChevronRight, Heart, List, LogOut, Package, PackageSearch, Pencil, Settings, ShieldCheck, Star, Truck, User, Wallet, type LucideIcon } from 'lucide-react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useMyStats, useOrders, useUnreadNotifications, useUser } from '@/lib/queries';
import { Avatar, Badge, Button, Card } from './ui';

const isOpen = (o: { status: string }) => o.status !== 'completed' && o.status !== 'cancelled';

function ProfileHeader() {
  const { user } = useAuth();
  const nav = useNavigate();
  const profile = useUser(user?.id).data;
  if (!user) return null;
  const joined = new Date(user.joinedAt).toLocaleDateString('vi-VN', { month: '2-digit', year: 'numeric' });
  const facts = [`Thành viên từ ${joined}`, user.province, profile?.responseRate != null && `Phản hồi chat ${profile.responseRate}%`].filter(Boolean);
  const stats = [
    [profile?.activeListingCount, 'Đang bán'], [profile?.soldCount, 'Đã bán'],
    [profile && (profile.ratingCount ? `${profile.ratingAvg.toLocaleString('vi-VN')}★` : '—'), 'Đánh giá'], [profile?.followerCount, 'Người theo dõi'],
  ];
  return (
    <Card className="mb-5 overflow-hidden">
      <div className="h-24 bg-gradient-to-r from-brand-subtle to-[#ffc7a3] md:h-32 dark:to-[#7a3110]" />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4 px-5 pb-5 md:px-8">
        <Avatar name={user.name} src={user.avatarUrl} size="xl" className="-mt-10 ring-4 ring-surface" />
        <div className="min-w-0 flex-1 basis-64 md:pt-4">
          <h1 className="flex flex-wrap items-center gap-2 text-h2">{user.name}{user.verified && <Badge tone="info">Đã xác thực</Badge>}</h1>
          <p className="mt-0.5 text-body-s text-fg-2">{facts.join(' • ')}</p>
        </div>
        <dl className="flex gap-6 text-center md:pt-4">
          {stats.map(([v, label]) => <div key={label as string} className="flex flex-col-reverse"><dt className="text-caption text-fg-2">{label}</dt><dd className="text-h3">{v ?? '–'}</dd></div>)}
        </dl>
        <Button variant="outline" size="lg" className="md:mt-4" icon={<Pencil className="size-4" />} onClick={() => nav('/tai-khoan')}>Chỉnh sửa</Button>
      </div>
    </Card>
  );
}

/** Khung chung của khu vực tài khoản: menu bên trái, nội dung bên phải */
export default function AccountLayout() {
  const { user, logout } = useAuth();
  const loc = useLocation();
  const stats = useMyStats().data;
  const buying = useOrders('buyer').data?.filter(isOpen).length;
  const selling = useOrders('seller').data?.filter(isOpen).length;
  const unread = useUnreadNotifications().data?.count;
  if (!user) return null;
  const items: { to: string; label: string; icon: LucideIcon; count?: number; note?: string }[] = [
    { to: '/quan-ly-tin', label: 'Quản lý tin đăng', icon: List, count: stats?.active },
    { to: '/don-hang', label: 'Đơn mua', icon: Package, count: buying },
    { to: '/don-hang?loai=ban', label: 'Đơn bán', icon: Truck, count: selling },
    { to: '/vi', label: 'Ví Sang Tay', icon: Wallet, note: formatMoney(user.walletBalance) },
    { to: '/tin-da-luu', label: 'Đã lưu', icon: Heart },
    { to: '/can-mua?mine=true', label: 'Tin cần mua', icon: PackageSearch },
    { to: '/thong-bao', label: 'Thông báo', icon: Bell, count: unread },
    { to: '/danh-gia', label: 'Đánh giá của tôi', icon: Star },
    { to: `/nguoi-ban/${user.id}`, label: 'Trang cá nhân', icon: User },
    { to: '/tai-khoan', label: 'Cài đặt tài khoản', icon: Settings },
    ...(user.role === 'admin' ? [{ to: '/quan-tri', label: 'Quản trị', icon: ShieldCheck }] : []),
  ];
  const current = loc.pathname + (loc.search.includes('loai=ban') ? '?loai=ban' : '');
  const row = 'flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm';
  const hub = loc.pathname === '/tai-khoan';

  return (
    <div className="container-page py-6">
      {loc.pathname === '/quan-ly-tin' && <ProfileHeader />}
      <div className="grid items-start gap-5 lg:grid-cols-[264px_1fr]">
        <Card className={cn('p-2.5 lg:sticky lg:top-36 lg:block', hub ? 'order-last lg:order-none' : 'hidden')}>
          <nav aria-label="Tài khoản" className="space-y-0.5">
            {items.map((i) => {
              const active = current === i.to;
              return (
                <Link key={i.to} to={i.to} aria-current={active ? 'page' : undefined} className={cn(row, active ? 'bg-brand-subtle font-semibold text-fg-brand' : 'hover:bg-subtle')}>
                  <i.icon className={cn('size-5', !active && 'text-fg-2')} />
                  <span className="flex-1">{i.label}</span>
                  {i.note && <span className="whitespace-nowrap text-label-s">{i.note}</span>}
                  {Boolean(i.count) && <span className={cn('min-w-6 rounded-xs px-1.5 py-0.5 text-center text-label-s', active ? 'bg-brand text-white' : 'bg-subtle')}>{i.count}</span>}
                  <ChevronRight className="size-4 text-fg-3 lg:hidden" />
                </Link>
              );
            })}
            <button type="button" onClick={logout} className={cn(row, 'text-danger-fg hover:bg-danger-subtle')}><LogOut className="size-5" /> Đăng xuất</button>
          </nav>
        </Card>
        <div className="min-w-0"><Outlet /></div>
      </div>
    </div>
  );
}
