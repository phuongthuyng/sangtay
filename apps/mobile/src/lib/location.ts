import * as Location from 'expo-location';
import { useCallback, useSyncExternalStore } from 'react';

/** Vị trí người dùng (độ chính xác thấp, chỉ khi người dùng bấm) cho "Tin gần bạn" */
type State = { pos: { lat: number; lng: number } | null; status: 'idle' | 'loading' | 'denied' | 'ok' };
let state: State = { pos: null, status: 'idle' };
const subs = new Set<() => void>();
const set = (s: State) => { state = s; subs.forEach((f) => f()); };

export function usePosition() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
  const request = useCallback(async () => {
    set({ ...state, status: 'loading' });
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return set({ pos: null, status: 'denied' });
      const p = (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 })) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      set({ pos: { lat: Math.round(p.coords.latitude * 1e4) / 1e4, lng: Math.round(p.coords.longitude * 1e4) / 1e4 }, status: 'ok' });
    } catch {
      set({ pos: null, status: 'denied' });
    }
  }, []);
  return { ...s, request };
}
