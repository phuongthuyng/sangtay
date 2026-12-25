import { CATEGORIES, loginSchema, registerSchema } from '@sangtay/shared';
import { Check, Eye, EyeOff, MessageCircle, ShieldCheck, Zap } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { CategoryIcon } from '@/components/CategoryIcon';
import { GoogleButton } from '@/components/GoogleButton';
import { Logo } from '@/components/Logo';
import { Button, Field, Input } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useTitle } from '@/lib/title';

const TILES = ['dien-thoai', 'xe-may', 'noi-that', 'laptop'].map((slug) => CATEGORIES.find((c) => c.slug === slug)!);
const PERKS = [
  { icon: Zap, text: 'Đăng tin miễn phí trong 60 giây' },
  { icon: MessageCircle, text: 'Chat, trả giá và hẹn xem hàng ngay trên Sang Tay' },
  { icon: ShieldCheck, text: 'Thanh toán đảm bảo, hoàn tiền nếu sai mô tả' },
];

export default function Auth({ mode: initial = 'login' }: { mode?: 'login' | 'register' }) {
  const [mode, setMode] = useState(initial);
  const { login, register, user } = useAuth();
  useTitle(mode === 'login' ? 'Đăng nhập' : 'Đăng ký');
  const nav = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from ?? '/';
  const [form, setForm] = useState({ name: '', phone: '', email: '', identifier: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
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
      if (mode === 'login' || override) await login(data as { identifier: string; password: string }, remember);
      else await register(parsed.data as never);
      nav(from, { replace: true });
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : 'Có lỗi xảy ra' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[44%_1fr]">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-[#ff7a38] to-[#c2350a] p-12 text-white lg:flex xl:px-16">
        <Logo inverted size={40} />
        <div className="space-y-6">
          <div className="grid max-w-[480px] grid-cols-4 gap-3">
            {TILES.map((c) => (
              <Link key={c.slug} to={`/tim-kiem?category=${c.slug}`} aria-label={c.name} title={c.name} className="flex aspect-square items-center justify-center rounded-xl text-[#141925]/70 transition hover:-translate-y-1" style={{ background: `linear-gradient(135deg, ${c.tint[0]}, ${c.tint[1]})` }}>
                <CategoryIcon name={c.icon} className="size-10" strokeWidth={1.25} />
              </Link>
            ))}
          </div>
          <h2 className="text-display-l">Mua bán đồ cũ<br />dễ như nhắn tin</h2>
          <ul className="space-y-5 text-body-l">
            {PERKS.map((p) => <li key={p.text} className="flex items-center gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-white/20"><p.icon className="size-5" /></span>{p.text}</li>)}
          </ul>
        </div>
        <Link to="/" className="w-fit text-label-m text-white/90 hover:text-white">← Về trang chủ</Link>
      </div>

      <div className="flex items-center justify-center bg-surface px-5 py-8">
        <div className="w-full max-w-[420px] space-y-5">
          <div className="lg:hidden"><Logo size={38} /></div>
          <div>
            <h1 className="text-h1">{mode === 'login' ? 'Đăng nhập' : 'Đăng ký'}</h1>
            <p className="mt-1 text-body-l text-fg-2">{mode === 'login' ? 'Chào mừng bạn quay lại Sang Tay' : 'Tạo tài khoản để đăng tin, chat và lưu tin'}</p>
          </div>
          <div className="grid grid-cols-2 rounded-lg bg-muted/60 p-1">
            {(['login', 'register'] as const).map((m) => (
              <button key={m} type="button" onClick={() => { setMode(m); setErrors({}); }} className={cn('h-10 rounded-md text-label-m', mode === m ? 'bg-surface shadow-sm' : 'text-fg-2')}>
                {m === 'login' ? 'Đăng nhập' : 'Đăng ký'}
              </button>
            ))}
          </div>
          {errors.form && <p className="rounded-md bg-danger-subtle p-3 text-body-s text-danger-fg">{errors.form}</p>}
          <form className="space-y-4" onSubmit={submit} noValidate>
            {mode === 'register' && (
              <>
                <Field label="Họ và tên" error={errors.name}><Input value={form.name} onChange={up('name')} placeholder="Nguyễn Văn A" autoComplete="name" /></Field>
                <Field label="Số điện thoại" error={errors.phone}><Input value={form.phone} onChange={up('phone')} placeholder="09xx xxx xxx" inputMode="tel" autoComplete="tel" /></Field>
                <Field label="Email (không bắt buộc)" error={errors.email}><Input value={form.email} onChange={up('email')} placeholder="ban@email.com" type="email" /></Field>
              </>
            )}
            {mode === 'login' && (
              <Field label="Số điện thoại hoặc email" error={errors.identifier}><Input value={form.identifier} onChange={up('identifier')} placeholder="0909 000 001" autoComplete="username" /></Field>
            )}
            <Field label="Mật khẩu" error={errors.password}>
              <Input type={show ? 'text' : 'password'} value={form.password} onChange={up('password')} placeholder="Tối thiểu 6 ký tự" autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                trailing={<button type="button" onClick={() => setShow((s) => !s)} aria-label="Hiện mật khẩu" className="p-1 text-fg-3">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>} />
            </Field>
            {mode === 'login' && (
              <div className="flex items-center justify-between">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" className="peer sr-only" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                  <span className={cn('flex size-5 items-center justify-center rounded-xs border-[1.5px] peer-focus-visible:ring-4 peer-focus-visible:ring-brand/20', remember ? 'border-brand bg-brand text-white' : 'border-line-strong')}>{remember && <Check className="size-3.5" strokeWidth={3} />}</span>
                  Ghi nhớ đăng nhập
                </label>
                <Link to="/quen-mat-khau" className="text-label-m text-fg-brand">Quên mật khẩu?</Link>
              </div>
            )}
            <Button type="submit" size="lg" block loading={busy}>{mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</Button>
          </form>
          <GoogleButton onDone={() => nav(from, { replace: true })} />
          <p className="text-center text-sm text-fg-2">{mode === 'login' ? 'Chưa có tài khoản?' : 'Đã có tài khoản?'} <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErrors({}); }} className="font-semibold text-fg-brand">{mode === 'login' ? 'Đăng ký ngay' : 'Đăng nhập'}</button></p>
          {mode === 'login' && (
            <div className="rounded-md flex items-center gap-3 bg-subtle p-3.5 text-body-s">
              <p className="flex-1 text-fg-2">Muốn xem thử? Tài khoản demo có sẵn tin đăng, chat và đơn hàng.</p>
              <Button size="sm" variant="outline" onClick={(e) => void submit(e as unknown as FormEvent, { identifier: '0909000001', password: 'sangtay123' })}>Dùng tài khoản demo</Button>
            </div>
          )}
          <p className="text-center text-caption text-fg-3">Bằng việc tiếp tục, bạn đồng ý với <Link to="/quy-che" className="text-link">Quy chế hoạt động</Link> và <Link to="/bao-mat" className="text-link">Chính sách bảo mật</Link> của Sang Tay.</p>
        </div>
      </div>
    </div>
  );
}
