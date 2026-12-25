import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useTitle } from '@/lib/title';
import { LoadError } from './LoadError';
import { Spinner } from './ui';

export function Breadcrumb({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-1.5 text-body-s text-fg-3">
      {items.map((it, i) => (
        <Fragment key={i}>
          {i > 0 && <ChevronRight className="size-3.5" />}
          {it.to ? <Link to={it.to} className="hover:text-fg-brand">{it.label}</Link> : <span className="line-clamp-1 text-fg">{it.label}</span>}
        </Fragment>
      ))}
    </nav>
  );
}

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  const pages: (number | '…')[] = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) pages.push(p);
    else if (pages.at(-1) !== '…') pages.push('…');
  }
  const btn = 'flex size-10 items-center justify-center rounded-md border text-label-m';
  return (
    <div className="flex items-center justify-center gap-1.5">
      <button disabled={page <= 1} onClick={() => onChange(page - 1)} className={cn(btn, 'border-line bg-surface disabled:opacity-40')} aria-label="Trang trước"><ChevronLeft className="size-4" /></button>
      {pages.map((p, i) => p === '…'
        ? <span key={`e${i}`} className="px-1 text-fg-3">…</span>
        : <button key={p} onClick={() => onChange(p)} className={cn(btn, p === page ? 'border-brand bg-brand text-white' : 'border-line bg-surface hover:bg-subtle')}>{p}</button>)}
      <button disabled={page >= totalPages} onClick={() => onChange(page + 1)} className={cn(btn, 'border-line bg-surface disabled:opacity-40')} aria-label="Trang sau"><ChevronRight className="size-4" /></button>
    </div>
  );
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading, token, error, retry } = useAuth();
  const loc = useLocation();
  if (token && loading) return <div className="flex justify-center py-24"><Spinner /></div>;
  if (token && error) return <LoadError error={error} onRetry={retry} />;
  if (!user) return <Navigate to="/dang-nhap" replace state={{ from: loc.pathname + loc.search }} />;
  return <>{children}</>;
}

export function PageTitle({ children, sub, action }: { children: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  useTitle(Array.isArray(children) ? children.join('') : typeof children === 'string' && children);
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-h1">{children}</h1>
        {sub && <p className="mt-1 text-fg-2">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
