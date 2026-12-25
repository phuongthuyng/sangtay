import { ChevronDown, Loader2, Star, X } from 'lucide-react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { forwardRef, useEffect, useRef } from 'react';
import { img } from '@/lib/api';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'dark' | 'white';
type Size = 'lg' | 'md' | 'sm';

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-hover shadow-xs',
  secondary: 'bg-brand-subtle text-fg-brand hover:bg-brand/15',
  outline: 'border border-line-strong bg-surface text-fg hover:bg-subtle',
  ghost: 'text-fg-2 hover:bg-subtle hover:text-fg',
  danger: 'bg-danger text-white hover:brightness-95',
  dark: 'bg-inverse text-[var(--bg-surface)] hover:opacity-90',
  white: 'bg-white text-[#141925] hover:bg-white/90 shadow-sm',
};
const sizes: Record<Size, string> = {
  lg: 'h-12 px-5 text-label-l rounded-md gap-2',
  md: 'h-10 px-4 text-label-m rounded-md gap-2',
  sm: 'h-8 px-3 text-label-s rounded-sm gap-1.5',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, block, className, children, disabled, ...rest }, ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center whitespace-nowrap font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant], sizes[size], block && 'w-full', className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
});

const badgeTones = {
  brand: 'bg-brand text-white',
  'brand-subtle': 'bg-brand-subtle text-fg-brand',
  success: 'bg-success-subtle text-success-fg',
  warning: 'bg-warning-subtle text-warning-fg',
  danger: 'bg-danger-subtle text-danger-fg',
  'danger-solid': 'bg-[#d92d20] text-white',
  info: 'bg-info-subtle text-link',
  neutral: 'bg-subtle text-fg-2',
  dark: 'bg-inverse/80 text-white',
} as const;

export function Badge({ tone = 'neutral', children, className, icon }: { tone?: keyof typeof badgeTones; children: ReactNode; className?: string; icon?: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 text-label-s', badgeTones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

export function Chip({ selected, children, onClick, icon, className }: { selected?: boolean; children: ReactNode; onClick?: () => void; icon?: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-body-s font-medium transition-colors',
        selected ? 'border-brand bg-brand-subtle text-fg-brand' : 'border-line bg-surface text-fg hover:border-line-strong',
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

const avatarSizes = { xs: 'size-6 text-[10px]', sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-14 text-lg', xl: 'size-20 text-2xl' };
export function Avatar({ name, src, size = 'md', className }: { name: string; src?: string | null; size?: keyof typeof avatarSizes; className?: string }) {
  const initials = name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase();
  const url = img(src);
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-subtle font-semibold text-fg-brand', avatarSizes[size], className)}>
      {url ? <img src={url} alt={name} className="size-full object-cover" /> : initials}
    </span>
  );
}

interface FieldProps { label?: string; error?: string; hint?: string; children: ReactNode; className?: string; required?: boolean }
export function Field({ label, error, hint, children, className, required }: FieldProps) {
  return (
    <label className={cn('flex flex-col gap-1.5', className)}>
      {label && <span className="text-label-m text-fg">{label}{required && <span className="text-danger"> *</span>}</span>}
      {children}
      {error ? <span className="text-caption text-danger-fg">{error}</span> : hint ? <span className="text-caption text-fg-3">{hint}</span> : null}
    </label>
  );
}

const inputBase = 'w-full rounded-md border bg-surface px-3.5 text-body-l text-fg placeholder:text-fg-3 transition-colors focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15 disabled:bg-subtle disabled:text-fg-3';
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean; leading?: ReactNode; trailing?: ReactNode }>(
  function Input({ className, invalid, leading, trailing, ...rest }, ref) {
    return (
      <div className="relative flex items-center">
        {leading && <span className="pointer-events-none absolute left-3.5 text-fg-3">{leading}</span>}
        <input ref={ref} className={cn(inputBase, 'h-12', invalid ? 'border-danger' : 'border-line', leading && 'pl-10', trailing && 'pr-12', className)} {...rest} />
        {trailing && <span className="absolute right-3">{trailing}</span>}
      </div>
    );
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function Textarea({ className, invalid, ...rest }, ref) {
    return <textarea ref={ref} className={cn(inputBase, 'min-h-32 py-3', invalid ? 'border-danger' : 'border-line', className)} {...rest} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean; leading?: ReactNode }>(
  function Select({ className, invalid, leading, children, ...rest }, ref) {
    return (
      <span className="relative flex items-center">
        {leading && <span className="pointer-events-none absolute left-3 text-fg-2">{leading}</span>}
        <select ref={ref} className={cn(inputBase, 'h-12 cursor-pointer appearance-none truncate pr-10', invalid ? 'border-danger' : 'border-line', leading && 'pl-9', className)} {...rest}>
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 size-4 text-fg-2" />
      </span>
    );
  },
);

/** `leading`: công tắc nằm bên trái nhãn (cột bộ lọc, form đăng tin) */
export function Toggle({ checked, onChange, label, hint, leading }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; leading?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={cn('flex w-full text-left', leading ? 'flex-row-reverse items-center justify-end gap-2.5' : 'items-start justify-between gap-4')}>
      <span>
        <span className={cn('block', leading ? 'text-body-s' : 'text-label-m')}>{label}</span>
        {hint && <span className="block text-caption text-fg-3">{hint}</span>}
      </span>
      <span className={cn('relative h-6 w-10 shrink-0 rounded-full transition-colors', !leading && 'mt-0.5', checked ? 'bg-brand' : 'bg-muted')}>
        <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-all', checked ? 'left-[18px]' : 'left-0.5')} />
      </span>
    </button>
  );
}

export function Radio({ checked }: { checked: boolean }) {
  return (
    <span className={cn('flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px]', checked ? 'border-brand bg-brand' : 'border-line-strong bg-surface')}>
      {checked && <span className="size-2 rounded-full bg-white" />}
    </span>
  );
}

export function Modal({ title, onClose, children, className }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', h);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = ''; };
  }, [onClose]);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    if (!panel.current?.contains(opener)) panel.current?.focus();
    return () => opener?.focus?.();
  }, []);
  const keepFocus = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select, textarea')].filter((x) => x.offsetParent);
    const edge = e.shiftKey ? items[0] : items.at(-1);
    if (document.activeElement !== edge && !(e.shiftKey && document.activeElement === panel.current)) return;
    e.preventDefault();
    (e.shiftKey ? items.at(-1) : items[0])?.focus();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title} onKeyDown={keepFocus}>
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div ref={panel} tabIndex={-1} className={cn('relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-xl bg-surface p-6 shadow-lg outline-none sm:rounded-xl', className)}>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-h3">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Đóng" className="flex size-9 items-center justify-center rounded-full hover:bg-subtle"><X className="size-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Card({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return <div id={id} className={cn('rounded-lg border border-line bg-surface', className)}>{children}</div>;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-6 animate-spin text-brand', className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-subtle', className)} />;
}

export function EmptyState({ icon, title, desc, action }: { icon: ReactNode; title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-brand-subtle text-brand">{icon}</span>
      <div>
        <p className="text-h4">{title}</p>
        {desc && <p className="mt-1 max-w-sm text-fg-2">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} sao`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} style={{ width: size, height: size }} className={i <= Math.round(value) ? 'fill-accent text-accent' : 'fill-muted text-muted'} />
      ))}
    </span>
  );
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 className="text-h2">{title}</h2>
      {action}
    </div>
  );
}
