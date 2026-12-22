import { districtCoords, nearestDistrict, type LatLng } from '@sangtay/shared';
import { env } from '../env';

/**
 * Goong (https://goong.io) — bản đồ & địa chỉ Việt Nam, API tương tự Google Maps nhưng dữ liệu phường/xã VN tốt hơn.
 * Key REST chỉ nằm ở server; client dùng key "maptiles" riêng để hiển thị bản đồ.
 * Không có GOONG_API_KEY → dùng toạ độ tâm quận/huyện có sẵn trong packages/shared.
 */
const BASE = 'https://rsapi.goong.io';

async function goong<T>(path: string, params: Record<string, string>): Promise<T | null> {
  if (!env.goongApiKey || env.isTest) return null;
  const qs = new URLSearchParams({ ...params, api_key: env.goongApiKey });
  try {
    const r = await fetch(`${BASE}${path}?${qs}`, { signal: AbortSignal.timeout(5000) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Làm tròn ~200m để không lộ địa chỉ chính xác của người bán */
export const fuzz = (p: LatLng): LatLng => ({ lat: Math.round(p.lat * 500) / 500, lng: Math.round(p.lng * 500) / 500 });

/** Toạ độ cho tin đăng: ưu tiên GPS/ghim của người bán → Goong geocode địa chỉ → tâm quận */
export async function resolveListingLocation(input: { lat?: number | null; lng?: number | null; address?: string; district: string; province: string }) {
  if (input.lat != null && input.lng != null) return fuzz({ lat: input.lat, lng: input.lng });
  const q = [input.address, input.district, input.province].filter(Boolean).join(', ');
  const g = await goong<{ results?: { geometry: { location: LatLng } }[] }>('/geocode', { address: q });
  const loc = g?.results?.[0]?.geometry.location;
  if (loc) return fuzz(loc);
  return districtCoords(input.province, input.district);
}

export async function autocomplete(input: string, near?: LatLng) {
  const g = await goong<{ predictions?: { description: string; place_id: string; structured_formatting?: { main_text: string; secondary_text: string } }[] }>(
    '/Place/AutoComplete', { input, limit: '6', ...(near ? { location: `${near.lat},${near.lng}` } : {}) },
  );
  return (g?.predictions ?? []).map((p) => ({
    placeId: p.place_id, description: p.description,
    main: p.structured_formatting?.main_text ?? p.description, secondary: p.structured_formatting?.secondary_text ?? '',
  }));
}

export async function placeDetail(placeId: string) {
  const g = await goong<{ result?: { geometry: { location: LatLng }; formatted_address: string } }>('/Place/Detail', { place_id: placeId });
  return g?.result ? { ...g.result.geometry.location, address: g.result.formatted_address } : null;
}

/** Toạ độ → tỉnh/quận gần nhất trong danh sách của Sang Tay (+ địa chỉ đầy đủ nếu có Goong) */
export async function reverse(pos: LatLng) {
  const g = await goong<{ results?: { formatted_address: string }[] }>('/Geocode', { latlng: `${pos.lat},${pos.lng}` });
  const near = nearestDistrict(pos);
  return { address: g?.results?.[0]?.formatted_address ?? null, province: near?.province ?? null, district: near?.district ?? null };
}
