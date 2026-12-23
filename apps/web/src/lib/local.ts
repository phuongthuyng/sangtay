import { useSyncExternalStore } from 'react';

/** Danh sách nhỏ lưu trên trình duyệt (tin vừa xem, từ khoá gần đây), mới nhất trước */
function localList(key: string, max: number) {
  const read = (): string[] => {
    try {
      const v: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    } catch { return []; }
  };
  let value = read();
  const subs = new Set<() => void>();
  const save = (next: string[]) => {
    value = next;
    localStorage.setItem(key, JSON.stringify(next));
    subs.forEach((f) => f());
  };
  return {
    add: (item: string) => { if (value[0] !== item) save([item, ...value.filter((x) => x !== item)].slice(0, max)); },
    clear: () => save([]),
    use: () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => value),
  };
}

export const recentListings = localList('sangtay.recent', 12);
export const recentSearches = localList('sangtay.searches', 6);
