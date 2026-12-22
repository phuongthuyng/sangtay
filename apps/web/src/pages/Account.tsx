import { PROVINCES } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Heart, HelpCircle, LogOut, Package, ShieldCheck, Store, User } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageTitle } from '@/components/nav';
import { Avatar, Button, Card, Field, Input, Select, Textarea } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function Account() {
  const { user, logout } = useAuth();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: user?.name ?? '', phone: user?.phone ?? '', bio: user?.bio ?? '', province: user?.province ?? 'TP.HCM', district: user?.district ?? '' });
  const save = useMutation({
    mutationFn: () => api('/auth/me', { method: 'PATCH', body: { ...f, phone: f.phone || undefined } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['me'] }),
  });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const changePw = useMutation({
    mutationFn: () => api('/auth/change-password', { body: { ...pw, currentPassword: pw.currentPassword || undefined } }),
    onSuccess: () => { setPw({ currentPassword: '', newPassword: '' }); void qc.invalidateQueries({ queryKey: ['me'] }); },
  });
  if (!user) return null;
  const links = [
    { to: '/quan-ly-tin', icon: Store, label: 'Quản lý tin đăng' },
    { to: '/don-hang', icon: Package, label: 'Đơn mua / bán' },
    { to: '/tin-da-luu', icon: Heart, label: 'Tin đã lưu' },
    { to: `/nguoi-ban/${user.id}`, icon: User, label: 'Trang cá nhân công khai' },
    { to: '/an-toan', icon: ShieldCheck, label: 'Mua bán an toàn' },
    { to: '/tro-giup', icon: HelpCircle, label: 'Trung tâm trợ giúp' },
  ];
  return (
    <div className="container-page max-w-4xl py-6">
      <PageTitle>Tài khoản</PageTitle>
      <div className="grid gap-6 md:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <Card className="flex items-center gap-3 p-5">
            <Avatar name={user.name} src={user.avatarUrl} size="lg" />
            <div><p className="text-label-l">{user.name}</p><p className="text-caption text-fg-3">{user.phone ?? user.email}</p>{user.googleLinked && <p className="text-caption text-fg-3">Đã liên kết Google</p>}</div>
          </Card>
          <Card className="divide-y divide-line">
            {links.map((l) => (
              <Link key={l.to} to={l.to} className="flex items-center gap-3 px-5 py-3.5 hover:bg-subtle"><l.icon className="size-5 text-fg-2" /><span className="flex-1">{l.label}</span><ChevronRight className="size-4 text-fg-3" /></Link>
            ))}
            <button onClick={logout} className="flex w-full items-center gap-3 px-5 py-3.5 text-danger-fg hover:bg-danger-subtle"><LogOut className="size-5" />Đăng xuất</button>
          </Card>
        </div>
        <div className="space-y-6">
        <Card className="space-y-4 p-6">
          <h2 className="text-h3">Thông tin cá nhân</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Họ và tên"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Số điện thoại" hint={user.phone ? undefined : 'Cần để người mua liên hệ và đặt hàng'}><Input value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          </div>
          <Field label="Giới thiệu ngắn" hint="Hiển thị trên trang cá nhân của bạn"><Textarea rows={3} className="min-h-0" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tỉnh / Thành phố"><Select value={f.province} onChange={(e) => setF({ ...f, province: e.target.value, district: '' })}>{PROVINCES.map((p) => <option key={p.name}>{p.name}</option>)}</Select></Field>
            <Field label="Quận / Huyện"><Select value={f.district} onChange={(e) => setF({ ...f, district: e.target.value })}><option value="">Chọn</option>{PROVINCES.find((p) => p.name === f.province)?.districts.map((d) => <option key={d}>{d}</option>)}</Select></Field>
          </div>
          <div className="flex items-center gap-3">
            <Button loading={save.isPending} onClick={() => save.mutate()}>Lưu thay đổi</Button>
            {save.isSuccess && <span className="text-body-s text-success-fg">Đã lưu ✓</span>}
            {save.error && <span className="text-body-s text-danger-fg">{save.error instanceof ApiError ? save.error.message : 'Lưu thất bại'}</span>}
          </div>
        </Card>
        <Card className="space-y-4 p-6">
          <h2 className="text-h3">{user.hasPassword ? 'Đổi mật khẩu' : 'Tạo mật khẩu'}</h2>
          {!user.hasPassword && <p className="text-body-s text-fg-2">Bạn đang đăng nhập bằng Google. Tạo mật khẩu để có thể đăng nhập bằng email/số điện thoại.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {user.hasPassword && <Field label="Mật khẩu hiện tại"><Input type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>}
            <Field label="Mật khẩu mới"><Input type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="secondary" disabled={pw.newPassword.length < 6} loading={changePw.isPending} onClick={() => changePw.mutate()}>Lưu mật khẩu</Button>
            {changePw.isSuccess && <span className="text-body-s text-success-fg">Đã cập nhật ✓</span>}
            {changePw.error && <span className="text-body-s text-danger-fg">{changePw.error instanceof ApiError ? changePw.error.message : 'Thất bại'}</span>}
          </div>
        </Card>
        </div>
      </div>
    </div>
  );
}
