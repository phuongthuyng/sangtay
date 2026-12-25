import { forgotPasswordSchema, resetPasswordSchema, type Me } from '@sangtay/shared';
import { useMutation } from '@tanstack/react-query';
import { KeyRound, Lock, Mail, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button, Card, Field, Input } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFeatures } from '@/lib/meta';
import { useTitle } from '@/lib/title';

/** /quen-mat-khau: nhập email → API gửi link đặt lại qua Resend */
export function ForgotPassword() {
  useTitle('Quên mật khẩu');
  const emailOff = !useFeatures().email;
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const m = useMutation({
    mutationFn: () => api<{ message: string }>('/auth/forgot-password', { body: { email } }),
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Có lỗi xảy ra'),
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = forgotPasswordSchema.safeParse({ email });
    if (!r.success) return setError(r.error.issues[0]!.message);
    setError('');
    m.mutate();
  };
  return (
    <div className="container-page flex max-w-md justify-center py-16">
      <Card className="w-full space-y-5 p-8">
        {m.isSuccess ? (
          <div className="space-y-4 text-center">
            <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-success-subtle text-success"><MailCheck className="size-8" /></span>
            <h1 className="text-h2">Kiểm tra hộp thư</h1>
            <p className="text-fg-2">{m.data.message}</p>
            <p className="text-caption text-fg-3">Không thấy email? Xem thư mục Spam hoặc thử lại sau vài phút.</p>
            <Link to="/dang-nhap" className="text-link">Quay lại đăng nhập</Link>
          </div>
        ) : (
          <form className="space-y-5" onSubmit={submit} noValidate>
            <span className="flex size-12 items-center justify-center rounded-lg bg-brand-subtle text-fg-brand"><KeyRound className="size-6" /></span>
            <div><h1 className="text-h2">Quên mật khẩu</h1><p className="mt-1 text-fg-2">Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết đặt lại mật khẩu.</p></div>
            <Field label="Email" error={error}><Input leading={<Mail className="size-4" />} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@email.com" autoComplete="email" /></Field>
            {emailOff && <p className="rounded-md bg-warning-subtle p-3 text-body-s text-warning-fg">Bản demo chưa bật gửi email nên chưa đặt lại mật khẩu được. Bạn có thể dùng tài khoản demo hoặc đăng ký tài khoản mới.</p>}
            <Button type="submit" block size="lg" disabled={emailOff} loading={m.isPending}>Gửi liên kết</Button>
            <p className="text-center text-body-s"><Link to="/dang-nhap" className="text-link">Quay lại đăng nhập</Link></p>
          </form>
        )}
      </Card>
    </div>
  );
}

/** /dat-lai-mat-khau?token=...: liên kết trong email */
export function ResetPassword() {
  useTitle('Đặt mật khẩu mới');
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { acceptSession } = useAuth();
  const nav = useNavigate();
  const [pw, setPw] = useState({ password: '', confirm: '' });
  const [error, setError] = useState('');
  const m = useMutation({
    mutationFn: () => api<{ token: string; user: Me }>('/auth/reset-password', { body: { token, password: pw.password } }),
    onSuccess: (res) => { acceptSession(res); nav('/', { replace: true }); },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Có lỗi xảy ra'),
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = resetPasswordSchema.safeParse({ token, password: pw.password });
    if (!r.success) return setError(r.error.issues[0]!.message);
    if (pw.password !== pw.confirm) return setError('Mật khẩu nhập lại không khớp');
    setError('');
    m.mutate();
  };
  return (
    <div className="container-page flex max-w-md justify-center py-16">
      <Card className="w-full p-8">
        <form className="space-y-5" onSubmit={submit} noValidate>
          <div><h1 className="text-h2">Đặt mật khẩu mới</h1><p className="mt-1 text-fg-2">Mật khẩu tối thiểu 6 ký tự. Sau khi lưu bạn sẽ được đăng nhập ngay.</p></div>
          {error && <p className="rounded-md bg-danger-subtle p-3 text-body-s text-danger-fg">{error}</p>}
          <Field label="Mật khẩu mới"><Input leading={<Lock className="size-4" />} type="password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} autoComplete="new-password" /></Field>
          <Field label="Nhập lại mật khẩu"><Input leading={<Lock className="size-4" />} type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" /></Field>
          <Button type="submit" block size="lg" loading={m.isPending} disabled={!token}>Lưu mật khẩu</Button>
          {!token && <p className="text-caption text-danger-fg">Liên kết thiếu mã xác nhận — hãy mở lại liên kết trong email.</p>}
        </form>
      </Card>
    </div>
  );
}
