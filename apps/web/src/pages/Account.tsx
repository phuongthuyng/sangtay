import { MIN_WITHDRAWAL, PROVINCES, formatMoney, type Me } from '@sangtay/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Camera } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { PageTitle } from '@/components/nav';
import { toast, toastError } from '@/components/Toaster';
import { Avatar, Button, Card, Field, Input, Select, Modal, Textarea, Toggle } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const CONFIRM_TEXT = 'XOÁ';

function DeleteAccountDialog({ user, onClose }: { user: Me; onClose: () => void }) {
  const { logout } = useAuth();
  const nav = useNavigate();
  const [value, setValue] = useState('');
  const remove = useMutation({
    mutationFn: () => api('/auth/me', { method: 'DELETE', body: user.hasPassword ? { password: value } : {} }),
    onSuccess: () => { nav('/', { replace: true }); logout(); toast('Đã xoá tài khoản'); },
  });
  const ready = user.hasPassword ? value.length > 0 : value.trim().toLocaleUpperCase('vi') === CONFIRM_TEXT;
  return (
    <Modal title="Xoá tài khoản" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (ready) remove.mutate(); }}>
        <ul className="list-disc space-y-1.5 pl-5 text-fg-2">
          <li>Tên, số điện thoại, email và ảnh đại diện bị xoá. Bạn không khôi phục lại được.</li>
          <li>Mọi tin đăng của bạn bị gỡ.</li>
          <li>Đơn hàng, đánh giá và tin nhắn đã gửi vẫn còn ở phía người kia, dưới tên “Người dùng đã xoá”.</li>
          {user.walletBalance > 0 && user.walletBalance < MIN_WITHDRAWAL && <li>Ví còn {formatMoney(user.walletBalance)}, thấp hơn mức rút tối thiểu và sẽ mất khi xoá.</li>}
        </ul>
        {user.hasPassword
          ? <Field label="Nhập mật khẩu để xác nhận" error={remove.error?.message}><Input autoFocus type="password" autoComplete="current-password" value={value} onChange={(e) => { setValue(e.target.value); remove.reset(); }} /></Field>
          : <Field label={`Gõ ${CONFIRM_TEXT} để xác nhận`} error={remove.error?.message}><Input autoFocus value={value} onChange={(e) => { setValue(e.target.value); remove.reset(); }} /></Field>}
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="outline" onClick={onClose}>Giữ tài khoản</Button>
          <Button type="submit" variant="danger" disabled={!ready} loading={remove.isPending}>Xoá tài khoản</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function Account() {
  const { user, acceptSession } = useAuth();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: user?.name ?? '', phone: user?.phone ?? '', bio: user?.bio ?? '', province: user?.province ?? 'TP.HCM', district: user?.district ?? '', isShop: user?.isShop ?? false, showPhone: user?.showPhone ?? false });
  const save = useMutation({
    mutationFn: () => api('/auth/me', { method: 'PATCH', body: { ...f, phone: f.phone || undefined } }),
    onSuccess: () => { toast('Đã lưu thay đổi'); void qc.invalidateQueries({ queryKey: ['me'] }); },
  });
  const [deleting, setDeleting] = useState(false);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const changePw = useMutation({
    mutationFn: () => api<{ token: string; user: Me }>('/auth/change-password', { body: { ...pw, currentPassword: pw.currentPassword || undefined } }),
    onSuccess: (res) => { setPw({ currentPassword: '', newPassword: '' }); acceptSession(res); },
  });
  const verify = useMutation({
    mutationFn: () => api('/me/verification', { method: 'POST' }),
    onSuccess: () => { toast('Đã gửi yêu cầu xác thực'); void qc.invalidateQueries({ queryKey: ['me'] }); },
    onError: toastError,
  });
  if (!user) return null;
  const uploadAvatar = async (file?: File) => {
    if (!file) return;
    const form = new FormData();
    form.append('files', file);
    try {
      const { urls } = await api<{ urls: string[] }>('/uploads', { form });
      await api('/auth/me', { method: 'PATCH', body: { avatarUrl: urls[0] } });
      void qc.invalidateQueries();
      toast('Đã đổi ảnh đại diện');
    } catch (e) { toastError(e); }
  };
  return (
    <>
      <PageTitle>Cài đặt tài khoản</PageTitle>
        <div className="space-y-5">
        <Card className="space-y-4 p-6">
          <h2 className="text-h3">Thông tin cá nhân</h2>
          <div className="flex items-center gap-4">
            <Avatar name={user.name} src={user.avatarUrl} size="xl" />
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-line-strong px-4 text-label-m hover:bg-subtle"><Camera className="size-4" /> Đổi ảnh<input type="file" accept="image/*" hidden onChange={(e) => void uploadAvatar(e.target.files?.[0])} /></label>
            {user.googleLinked && <span className="text-body-s text-fg-2">Đã liên kết Google</span>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Họ và tên"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Số điện thoại" hint={user.phone ? undefined : 'Cần để người mua liên hệ và đặt hàng'}><Input value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          </div>
          <Field label="Giới thiệu ngắn" hint="Hiển thị trên trang cá nhân của bạn"><Textarea rows={3} className="min-h-0" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tỉnh / Thành phố"><Select value={f.province} onChange={(e) => setF({ ...f, province: e.target.value, district: '' })}>{PROVINCES.map((p) => <option key={p.name}>{p.name}</option>)}</Select></Field>
            <Field label="Quận / Huyện"><Select value={f.district} onChange={(e) => setF({ ...f, district: e.target.value })}><option value="">Chọn</option>{PROVINCES.find((p) => p.name === f.province)?.districts.map((d) => <option key={d}>{d}</option>)}</Select></Field>
          </div>
          <Toggle checked={f.isShop} onChange={(v) => setF({ ...f, isShop: v })} label="Tôi bán hàng chuyên nghiệp" hint="Tin của bạn sẽ nằm trong mục “Cửa hàng” khi tìm kiếm." />
          <Toggle checked={f.showPhone} onChange={(v) => setF({ ...f, showPhone: v })} label="Cho xem số điện thoại" hint="Người đã đăng nhập có thể bấm để xem số và gọi cho bạn." />
          <div className="flex items-center gap-3">
            <Button loading={save.isPending} onClick={() => save.mutate()}>Lưu thay đổi</Button>
            {save.error && <span className="text-body-s text-danger-fg">{save.error instanceof ApiError ? save.error.message : 'Lưu thất bại'}</span>}
          </div>
        </Card>
        <Card className="flex flex-wrap items-center gap-4 p-6">
          <span className="flex size-11 items-center justify-center rounded-full bg-info-subtle text-link"><BadgeCheck className="size-6" /></span>
          <div className="min-w-0 flex-1 basis-60">
            <h2 className="text-h4">{user.verified ? 'Tài khoản đã xác thực' : 'Xác thực tài khoản'}</h2>
            <p className="mt-0.5 text-body-s text-fg-2">{user.verified ? 'Tin của bạn có dấu xác thực và nằm trong bộ lọc “Người bán xác thực”.' : 'Cần có số điện thoại, ảnh đại diện và khu vực. Chúng tôi xem hồ sơ và lịch sử giao dịch, không yêu cầu giấy tờ tuỳ thân.'}</p>
          </div>
          {!user.verified && <Button variant="outline" disabled={user.verificationPending} loading={verify.isPending} onClick={() => verify.mutate()}>{user.verificationPending ? 'Đang chờ duyệt' : 'Gửi yêu cầu'}</Button>}
        </Card>
        <Card className="space-y-4 p-6">
          <h2 className="text-h3">{user.hasPassword ? 'Đổi mật khẩu' : 'Tạo mật khẩu'}</h2>
          {user.isDemo && <p className="text-body-s text-fg-2">Tài khoản dùng thử được dùng chung nên không đổi mật khẩu được.</p>}
          {!user.hasPassword && <p className="text-body-s text-fg-2">Bạn đang đăng nhập bằng Google. Tạo mật khẩu để có thể đăng nhập bằng email/số điện thoại.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {user.hasPassword && <Field label="Mật khẩu hiện tại"><Input type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>}
            <Field label="Mật khẩu mới"><Input type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="secondary" disabled={user.isDemo || pw.newPassword.length < 6} loading={changePw.isPending} onClick={() => changePw.mutate()}>Lưu mật khẩu</Button>
            {changePw.isSuccess && <span className="text-body-s text-success-fg">Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.</span>}
            {changePw.error && <span className="text-body-s text-danger-fg">{changePw.error instanceof ApiError ? changePw.error.message : 'Thất bại'}</span>}
          </div>
        </Card>
        {!user.isDemo && user.role !== 'admin' && (
          <Card className="flex flex-wrap items-center gap-4 p-6">
            <div className="min-w-0 flex-1 basis-60">
              <h2 className="text-h4">Xoá tài khoản</h2>
              <p className="mt-0.5 text-body-s text-fg-2">Cần hoàn tất các đơn đang dở và rút hết tiền trong ví trước.</p>
            </div>
            <Button variant="outline" className="text-danger-fg!" onClick={() => setDeleting(true)}>Xoá tài khoản</Button>
          </Card>
        )}
        </div>
        {deleting && <DeleteAccountDialog user={user} onClose={() => setDeleting(false)} />}
    </>
  );
}
