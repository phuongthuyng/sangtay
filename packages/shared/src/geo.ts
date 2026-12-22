/**
 * Toạ độ trung tâm (xấp xỉ) của các quận/huyện trong danh sách — dùng khi chưa cấu hình Goong
 * hoặc người bán không ghim vị trí. Vị trí tin đăng chỉ hiển thị gần đúng để bảo vệ người bán.
 */
export interface LatLng { lat: number; lng: number }

export const DISTRICT_COORDS: Record<string, Record<string, LatLng>> = {
  'TP.HCM': {
    'Quận 1': { lat: 10.7757, lng: 106.7004 }, 'Quận 3': { lat: 10.7843, lng: 106.6844 }, 'Quận 5': { lat: 10.754, lng: 106.6634 },
    'Quận 7': { lat: 10.734, lng: 106.7218 }, 'Quận 10': { lat: 10.7746, lng: 106.6679 }, 'Bình Thạnh': { lat: 10.8106, lng: 106.7091 },
    'Phú Nhuận': { lat: 10.7992, lng: 106.6802 }, 'Gò Vấp': { lat: 10.8387, lng: 106.6653 }, 'Tân Bình': { lat: 10.8015, lng: 106.6527 },
    'TP. Thủ Đức': { lat: 10.8494, lng: 106.7537 },
  },
  'Hà Nội': {
    'Ba Đình': { lat: 21.0341, lng: 105.8143 }, 'Hoàn Kiếm': { lat: 21.0288, lng: 105.8525 }, 'Đống Đa': { lat: 21.0181, lng: 105.8296 },
    'Cầu Giấy': { lat: 21.0362, lng: 105.7906 }, 'Hai Bà Trưng': { lat: 21.0058, lng: 105.8576 }, 'Thanh Xuân': { lat: 20.9935, lng: 105.8113 },
    'Tây Hồ': { lat: 21.0702, lng: 105.8188 }, 'Nam Từ Liêm': { lat: 21.0124, lng: 105.7651 }, 'Long Biên': { lat: 21.0393, lng: 105.8933 },
  },
  'Đà Nẵng': {
    'Hải Châu': { lat: 16.0471, lng: 108.2195 }, 'Thanh Khê': { lat: 16.064, lng: 108.1871 }, 'Sơn Trà': { lat: 16.0868, lng: 108.2416 },
    'Ngũ Hành Sơn': { lat: 16.0006, lng: 108.2527 }, 'Liên Chiểu': { lat: 16.0717, lng: 108.15 },
  },
  'Cần Thơ': { 'Ninh Kiều': { lat: 10.0341, lng: 105.7718 }, 'Cái Răng': { lat: 9.9996, lng: 105.781 }, 'Bình Thủy': { lat: 10.07, lng: 105.74 } },
  'Hải Phòng': { 'Lê Chân': { lat: 20.8467, lng: 106.679 }, 'Ngô Quyền': { lat: 20.8597, lng: 106.705 }, 'Hồng Bàng': { lat: 20.865, lng: 106.67 } },
  'Bình Dương': { 'Thủ Dầu Một': { lat: 10.9804, lng: 106.6519 }, 'Dĩ An': { lat: 10.907, lng: 106.769 }, 'Thuận An': { lat: 10.922, lng: 106.714 } },
  'Đồng Nai': { 'Biên Hòa': { lat: 10.9574, lng: 106.8427 }, 'Long Khánh': { lat: 10.931, lng: 107.244 } },
  'Khánh Hòa': { 'Nha Trang': { lat: 12.2388, lng: 109.1967 }, 'Cam Ranh': { lat: 11.9214, lng: 109.1591 } },
};

export function districtCoords(province: string, district: string): LatLng | null {
  const p = DISTRICT_COORDS[province];
  if (!p) return null;
  return p[district] ?? Object.values(p)[0] ?? null;
}

/** Khoảng cách theo đường chim bay (km) */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** "850 m", "2,3 km", "15 km" */
export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(100, Math.round((km * 1000) / 50) * 50)} m`;
  if (km < 10) return `${km.toFixed(1).replace('.', ',')} km`;
  return `${Math.round(km)} km`;
}

/** Tỉnh/thành gần nhất với một toạ độ (để gợi ý khi người dùng bật định vị) */
export function nearestDistrict(pos: LatLng): { province: string; district: string; km: number } | null {
  let best: { province: string; district: string; km: number } | null = null;
  for (const [province, ds] of Object.entries(DISTRICT_COORDS)) {
    for (const [district, c] of Object.entries(ds)) {
      const km = distanceKm(pos, c);
      if (!best || km < best.km) best = { province, district, km };
    }
  }
  return best;
}
