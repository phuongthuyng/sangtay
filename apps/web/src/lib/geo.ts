import type { LatLng } from '@sangtay/shared';
import { useCallback, useSyncExternalStore } from 'react';

/**
 * Vị trí người dùng cho "Tin gần bạn". Chỉ hỏi quyền khi người dùng bấm, lưu lại ~1 giờ để không hỏi lại mỗi trang.
 */
const KEY = 'sangtay.pos';
type State = { pos: LatLng | null; status: 'idle' | 'loading' | 'denied' | 'ok' };
const read = (): State => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { lat: number; lng: number; at: number } | null;
    if (v && Date.now() - v.at < 3600_000) return { pos: { lat: v.lat, lng: v.lng }, status: 'ok' };
  } catch { /* bỏ qua */ }
  return { pos: null, status: 'idle' };
};
let state: State = read();
const subs = new Set<() => void>();
const set = (s: State) => { state = s; subs.forEach((f) => f()); };

export function usePosition() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
  const request = useCallback(() => {
    if (!('geolocation' in navigator)) return set({ pos: null, status: 'denied' });
    set({ ...state, status: 'loading' });
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const pos = { lat: Math.round(p.coords.latitude * 1e4) / 1e4, lng: Math.round(p.coords.longitude * 1e4) / 1e4 };
        localStorage.setItem(KEY, JSON.stringify({ ...pos, at: Date.now() }));
        set({ pos, status: 'ok' });
      },
      () => set({ pos: null, status: 'denied' }),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    );
  }, []);
  return { ...s, request };
}
