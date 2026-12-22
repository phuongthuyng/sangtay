import { loginSchema, registerSchema } from '@sangtay/shared';
import { Eye, EyeOff, Lock, Mail, MessageCircle, Phone, ShieldCheck, Sparkles, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { GoogleButton } from '@/components/GoogleButton';
import { Logo } from '@/components/Logo';
import { Button, Field, Input } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';

export default function Auth({ mode: initial = 'login' }: { mode?: 'login' | 'register' }) {
  const [mode, setMode] = useState(initial);
  const { login, register, user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from ?? '/';
  const [form, setForm] = useState({ name: '', phone: '', email: '', identifier: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={from} replace />;

  const up = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => { setForm({ ...form, [k]: e.target.value }); setErrors({}); };

  const submit = async (e: FormEvent, override?: { identifier: string; password: string }) => {
    e.preventDefault();
    const schema = mode === 'login' ? loginSchema : registerSchema;
    const data = override ?? (mode === 'login' ? { identifier: form.identifier, password: form.password } : { name: form.name, phone: form.phone, email: form.email, password: form.password });
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login' || override) await login(data as { identifier: string; password: string });
      else await register(parsed.data as never);
      nav(from, { replace: true });
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : 'Có lỗi xảy ra' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-[calc(100vh-64px)] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-[#ff7a38] to-[#c2410c] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 size-96 rounded-full bg-white/10" />
        <div className="absolute -bottom-32 left-10 size-80 rounded-full bg-white/10" />
        <Logo dark size={40} />
        <div className="relative space-y-6">
          <h2 className="text-display-l">Đồ cũ còn tốt,<br />sang tay người cần.</h2>
          <ul className="space-y-3 text-body-l text-white/90">
            <li className="flex items-center gap-3"><Sparkles className="size-5" />Đăng tin miễn phí trong 60 giây</li>
            <li className="flex items-center gap-3"><MessageCircle className="size-5" />Chat trực tiếp, không lộ số điện thoại</li>
            <li className="flex items-center gap-3"><ShieldCheck className="size-5" />Thanh toán đảm bảo qua VNPay & VietQR</li>
          </ul>
        </div>
        <p className="relative text-body-s text-white/70">Hơn 50 tin đăng mẫu đang chờ bạn khám phá.</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h1 className="text-h1">{mode === 'login' ? 'Chào mừng trở lại 👋' : 'Tạo tài khoản Sang Tay'}</h1>
            <p className="mt-1 text-fg-2">{mode === 'login' ? 'Đăng nhập để chat, lưu tin và đăng bán.' : 'Chỉ mất 30 giây, miễn phí hoàn toàn.'}</p>
          </div>
          <div className="grid grid-cols-2 rounded-md bg-subtle p-1">
            {(['login', 'register'] as const).map((m) => (
              <button key={m} type="button" onClick={() => { setMode(m); setErrors({}); }} className={cn('h-10 rounded-sm text-label-m', mode === m ? 'bg-surface shadow-sm' : 'text-fg-2')}>
                {m === 'login' ? 'Đăng nhập' : 'Đăng ký'}
              </button>
            ))}
          </div>
          {errors.form && <p className="rounded-md bg-danger-subtle p-3 text-body-s text-danger-fg">{errors.form}</p>}
          <form className="space-y-4" onSubmit={submit} noValidate>
            {mode === 'register' && (
              <>
                <Field label="Họ và tên" error={errors.name}><Input leading={<User className="size-4" />} value={form.name} onChange={up('name')} placeholder="Nguyễn Văn A" autoComplete="name" /></Field>
                <Field label="Số điện thoại" error={errors.phone}><Input leading={<Phone className="size-4" />} value={form.phone} onChange={up('phone')} placeholder="09xx xxx xxx" inputMode="tel" autoComplete="tel" /></Field>
                <Field label="Email (không bắt buộc)" error={errors.email}><Input leading={<Mail className="size-4" />} value={form.email} onChange={up('email')} placeholder="ban@email.com" type="email" /></Field>
              </>
            )}
            {mode === 'login' && (
              <Field label="Số điện thoại hoặc email" error={errors.identifier}><Input leading={<Phone className="size-4" />} value={form.identifier} onChange={up('identifier')} placeholder="0909 000 001" autoComplete="username" /></Field>
            )}
            <Field label="Mật khẩu" error={errors.password}>
              <Input leading={<Lock className="size-4" />} type={show ? 'text' : 'password'} value={form.password} onChange={up('password')} placeholder="Tối thiểu 6 ký tự" autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                trailing={<button type="button" onClick={() => setShow((s) => !s)} aria-label="Hiện mật khẩu" className="p-1 text-fg-3">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>} />
            </Field>
            {mode === 'login' && <div className="-mt-2 text-right"><Link to="/quen-mat-khau" className="text-body-s text-link">Quên mật khẩu?</Link></div>}
            <Button type="submit" size="lg" block loading={busy}>{mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</Button>
          </form>
          <GoogleButton onDone={() => nav(from, { replace: true })} />
          {mode === 'login' && (
            <div className="rounded-md border border-dashed border-brand/50 bg-brand-subtle p-4 text-body-s">
              <p className="font-semibold text-fg-brand">Tài khoản demo</p>
              <p className="text-fg-2">SĐT <b>0909000001</b> · mật khẩu <b>sangtay123</b> (có sẵn tin đăng, chat, đơn hàng).</p>
              <Button size="sm" variant="secondary" className="mt-2" onClick={(e) => void submit(e as unknown as FormEvent, { identifier: '0909000001', password: 'sangtay123' })}>Dùng tài khoản demo</Button>
            </div>
          )}
          <p className="text-center text-caption text-fg-3">Bằng việc tiếp tục, bạn đồng ý với <Link to="/quy-che" className="text-link">Quy chế hoạt động</Link> và <Link to="/bao-mat" className="text-link">Chính sách bảo mật</Link> của Sang Tay.</p>
        </div>
      </div>
    </div>
  );
}
