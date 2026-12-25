import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { useSyncExternalStore } from 'react';

type Toast = { id: number; text: string; tone: 'success' | 'error' | 'info' };
let items: Toast[] = [];
let nextId = 1;
const subs = new Set<() => void>();
const update = (next: Toast[]) => { items = next; subs.forEach((f) => f()); };

export function toast(text: string, tone: Toast['tone'] = 'success') {
  if (items.some((t) => t.text === text)) return;
  const id = nextId++;
  update([...items.slice(-2), { id, text, tone }]);
  setTimeout(() => update(items.filter((t) => t.id !== id)), 3200);
}
export const toastError = (e: unknown) => toast(e instanceof Error ? e.message : 'Có lỗi xảy ra', 'error');

const ICON = { success: CheckCircle2, error: XCircle, info: Info };
const COLOR = { success: 'text-success', error: 'text-danger', info: 'text-focus' };

export function Toaster() {
  const list = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => items);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-8" role="status" aria-live="polite">
      {list.map((t) => {
        const Icon = ICON[t.tone];
        return <p key={t.id} className="flex items-center gap-2.5 rounded-md bg-[#141925] px-4 py-3 text-body-s text-white shadow-lg"><Icon className={`size-5 shrink-0 ${COLOR[t.tone]}`} />{t.text}</p>;
      })}
    </div>
  );
}
